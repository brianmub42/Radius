import { db } from './in-memory-db.ts';
import { PromotionsService } from '../modules/promotions/promotions.service.ts';
import { BusinessService } from '../modules/business/business.service.ts';
import { InsuranceService } from '../modules/insurance/insurance.service.ts';
import { CityService } from '../modules/cities/city.service.ts';

interface SerializedState {
  users: Array<[string, any]>;
  providerProfiles: Array<[string, any]>;
  jobRequests: Array<[string, any]>;
  quotes: Array<[string, any]>;
  bookings: Array<[string, any]>;
  payments: Array<[string, any]>;
  reviews: Array<[string, any]>;
  disputes: Array<[string, any]>;
  messages: Array<[string, any]>;
  subscriptions: Array<[string, any]>;
  auditLogs: any[];
  promotions: Array<[string, any]>;
  promotionBilling: any[];
  businessAccounts: Array<[string, any]>;
  recurringTemplates: Array<[string, any]>;
  consolidatedInvoices: Array<[string, any]>;
  insuranceClaims: Array<[string, any]>;
  smallAdverts?: Array<[string, any]>;
  broadcasts?: any[];
  platformSettings?: any;
  categories?: Array<[string, any]>;
  cities: any[];
}

/**
 * PostgreSQL persistence layer using `pg` when DATABASE_URL is configured.
 * Hydrates in-memory repositories on boot and persists snapshots + audit events durably.
 * Gracefully operates as a no-op when DATABASE_URL is unset (offline tests).
 */
export class PostgresPersistence {
  private static pool: any = null;
  private static saveTimer: NodeJS.Timeout | null = null;
  private static isReady = false;

  public static async init(): Promise<boolean> {
    const connStr = process.env.DATABASE_URL;
    if (!connStr || process.env.NODE_ENV === 'test') {
      return false;
    }

    try {
      const pgModule: any = await import('pg');
      const Pool = pgModule.Pool || pgModule.default?.Pool;
      this.pool = new Pool({ connectionString: connStr });

      await this.pool.query(`
        CREATE TABLE IF NOT EXISTS radius_state_snapshots (
          id TEXT PRIMARY KEY,
          state_json JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await this.pool.query(`
        CREATE TABLE IF NOT EXISTS radius_audit_events (
          id TEXT PRIMARY KEY,
          event_type TEXT NOT NULL,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          actor_id TEXT NOT NULL,
          payload JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      this.isReady = true;
      const hydrated = await this.hydrate();
      console.log(
        `🐘 PostgreSQL connected (${hydrated ? 'hydrated existing state' : 'empty database ready for seed'})`
      );
      return true;
    } catch (err: any) {
      console.warn(`⚠️ PostgreSQL unavailable (${err.message}); falling back to in-memory mode.`);
      this.pool = null;
      this.isReady = false;
      return false;
    }
  }

  public static isConnected(): boolean {
    return this.isReady && this.pool !== null;
  }

  private static serialize(): SerializedState {
    return {
      users: Array.from(db.users.entries()),
      providerProfiles: Array.from(db.providerProfiles.entries()),
      jobRequests: Array.from(db.jobRequests.entries()),
      quotes: Array.from(db.quotes.entries()),
      bookings: Array.from(db.bookings.entries()),
      payments: Array.from(db.payments.entries()),
      reviews: Array.from(db.reviews.entries()),
      disputes: Array.from(db.disputes.entries()),
      messages: Array.from(db.messages.entries()),
      subscriptions: Array.from(db.subscriptions.entries()),
      auditLogs: db.auditLogs,
      promotions: Array.from(PromotionsService.campaigns.entries()),
      promotionBilling: PromotionsService.billingRecords,
      businessAccounts: Array.from(BusinessService.businessAccounts.entries()),
      recurringTemplates: Array.from(BusinessService.recurringTemplates.entries()),
      consolidatedInvoices: Array.from(BusinessService.consolidatedInvoices.entries()),
      insuranceClaims: Array.from(InsuranceService.claims.entries()),
      smallAdverts: Array.from(db.smallAdverts.entries()),
      broadcasts: db.broadcasts,
      platformSettings: db.platformSettings,
      categories: Array.from(db.categories.entries()),
      cities: CityService.getAllCities(),
    };
  }

  public static async hydrate(): Promise<boolean> {
    if (!this.pool) return false;

    const res = await this.pool.query(
      `SELECT state_json FROM radius_state_snapshots WHERE id = 'primary' LIMIT 1`
    );
    if (!res.rows || res.rows.length === 0) {
      return false;
    }

    const s: SerializedState = res.rows[0].state_json;
    if (!s || !Array.isArray(s.users) || s.users.length === 0) {
      return false;
    }

    db.users = new Map(s.users);
    db.providerProfiles = new Map(s.providerProfiles || []);
    db.jobRequests = new Map(s.jobRequests || []);
    db.quotes = new Map(s.quotes || []);
    db.bookings = new Map(s.bookings || []);
    db.payments = new Map(s.payments || []);
    db.reviews = new Map(s.reviews || []);
    db.disputes = new Map(s.disputes || []);
    db.messages = new Map(s.messages || []);
    db.subscriptions = new Map(s.subscriptions || []);
    db.auditLogs = s.auditLogs || [];

    PromotionsService.campaigns = new Map(s.promotions || []);
    PromotionsService.billingRecords = s.promotionBilling || [];
    BusinessService.businessAccounts = new Map(s.businessAccounts || []);
    BusinessService.recurringTemplates = new Map(s.recurringTemplates || []);
    BusinessService.consolidatedInvoices = new Map(s.consolidatedInvoices || []);
    InsuranceService.claims = new Map(s.insuranceClaims || []);
    db.smallAdverts = new Map(s.smallAdverts || []);
    db.broadcasts = s.broadcasts || [];
    if (s.platformSettings) {
      db.platformSettings = s.platformSettings;
    }
    if (Array.isArray(s.categories) && s.categories.length > 0) {
      db.categories = new Map(s.categories);
    }

    if (Array.isArray(s.cities)) {
      for (const city of s.cities) {
        CityService.registerCity(city);
      }
    }

    return true;
  }

  public static scheduleSave(): void {
    if (!this.isConnected()) return;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveNow().catch((err) => console.error('PostgreSQL snapshot save failed:', err.message));
    }, 250);
  }

  public static async saveNow(): Promise<void> {
    if (!this.pool) return;
    const payload = this.serialize();
    await this.pool.query(
      `INSERT INTO radius_state_snapshots (id, state_json, updated_at)
       VALUES ('primary', $1::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET state_json = EXCLUDED.state_json, updated_at = NOW()`,
      [JSON.stringify(payload)]
    );
  }
}
