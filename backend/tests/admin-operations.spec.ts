import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { RadiusApp } from '../src/app.ts';
import { db } from '../src/db/in-memory-db.ts';
import { seedDemoData } from '../src/db/demo-seed.ts';
import { CityService } from '../src/modules/cities/city.service.ts';
import { PromotionsService } from '../src/modules/promotions/promotions.service.ts';
import { BusinessService } from '../src/modules/business/business.service.ts';
import { InsuranceService } from '../src/modules/insurance/insurance.service.ts';
import { LeadCreditsService } from '../src/modules/credits/lead-credits.service.ts';

describe('Admin Operations — Full Marketplace Administration APIs', () => {
  let app: RadiusApp;
  let baseUrl: string;
  let adminToken: string;
  let customerToken: string;

  const req = async (path: string, options: RequestInit = {}, token?: string) => {
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  };

  beforeEach(async () => {
    db.reset();
    CityService.reset();
    PromotionsService.reset();
    BusinessService.reset();
    InsuranceService.claims.clear();
    LeadCreditsService.setFeatureFlag(true);
    LeadCreditsService.transactions = [];
    seedDemoData();

    app = new RadiusApp();
    await new Promise<void>((resolve) => {
      app.listen(0, () => {
        const addr = app.server.address() as any;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    await req('/api/v1/auth/otp/send', { method: 'POST', body: JSON.stringify({ destination: 'admin@radius.local' }) });
    const adminAuth = await req('/api/v1/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ destination: 'admin@radius.local', code: '123456', role: 'ADMIN' }),
    });
    adminToken = adminAuth.data.accessToken;

    await req('/api/v1/auth/otp/send', { method: 'POST', body: JSON.stringify({ destination: 'customer@radius.local' }) });
    const custAuth = await req('/api/v1/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ destination: 'customer@radius.local', code: '123456', role: 'REQUESTER' }),
    });
    customerToken = custAuth.data.accessToken;
  });

  afterEach(async () => {
    await app.close();
  });

  it('enforces ADMIN role guard on all new administrative endpoints', async () => {
    const endpoints = [
      '/api/v1/admin/users',
      '/api/v1/admin/providers',
      '/api/v1/admin/bookings',
      '/api/v1/admin/payments',
      '/api/v1/admin/categories',
      '/api/v1/admin/reviews',
      '/api/v1/admin/adverts',
      '/api/v1/admin/credits',
      '/api/v1/admin/settings',
      '/api/v1/admin/broadcasts',
      '/api/v1/admin/audit-logs',
    ];
    for (const ep of endpoints) {
      const res = await req(ep, {}, customerToken);
      assert.equal(res.status, 403, `Expected 403 on ${ep} for non-admin`);
    }
  });

  it('supports user creation, role change, suspension, and blocks suspended user login', async () => {
    const createRes = await req(
      '/api/v1/admin/users',
      {
        method: 'POST',
        body: JSON.stringify({
          name: 'Ops Manager',
          email: 'ops@radius.local',
          role: 'ADMIN',
        }),
      },
      adminToken
    );
    assert.equal(createRes.status, 201);
    const createdId = createRes.data.user.id;

    const suspendRes = await req(
      `/api/v1/admin/users/${createdId}`,
      {
        method: 'PUT',
        body: JSON.stringify({ status: 'SUSPENDED', suspendedReason: 'Security audit' }),
      },
      adminToken
    );
    assert.equal(suspendRes.status, 200);
    assert.equal(suspendRes.data.user.status, 'SUSPENDED');

    // Suspended user should be rejected on login
    const loginAttempt = await req('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'ops@radius.local', password: 'Radius2026!' }),
    });
    assert.equal(loginAttempt.status, 400);
    assert.match(loginAttempt.data.error, /suspended/i);
  });

  it('supports full service categories CRUD and multi-city edit/delete', async () => {
    const createCat = await req(
      '/api/v1/admin/categories',
      {
        method: 'POST',
        body: JSON.stringify({
          slug: 'hvac-cooling',
          name: 'HVAC & Cooling',
          description: 'AC and furnace service',
          requiresLicense: true,
          isUrgentEligible: true,
        }),
      },
      adminToken
    );
    assert.equal(createCat.status, 201);

    const updateCat = await req(
      '/api/v1/admin/categories/hvac-cooling',
      { method: 'PUT', body: JSON.stringify({ isUrgentEligible: false }) },
      adminToken
    );
    assert.equal(updateCat.status, 200);
    assert.equal(updateCat.data.category.isUrgentEligible, false);

    const delCat = await req('/api/v1/admin/categories/hvac-cooling', { method: 'DELETE' }, adminToken);
    assert.equal(delCat.status, 200);

    const updateCity = await req(
      '/api/v1/admin/cities/austin',
      { method: 'PUT', body: JSON.stringify({ taxRatePercent: 0.0825, serviceRadiusKm: 45 }) },
      adminToken
    );
    assert.equal(updateCity.status, 200);
    assert.equal(updateCity.data.city.serviceRadiusKm, 45);
  });

  it('supports provider suspension, review moderation, advert toggle, and promotion pause/reset', async () => {
    const suspendProv = await req(
      '/api/v1/admin/providers/prov-01',
      { method: 'PUT', body: JSON.stringify({ isSuspended: true, suspensionReason: 'License expired' }) },
      adminToken
    );
    assert.equal(suspendProv.status, 200);
    assert.equal(suspendProv.data.provider.isSuspended, true);

    // Suspended provider must not appear in public search
    const searchRes = await req('/api/v1/providers/search?lat=37.7749&lng=-122.4194&radiusKm=25&category=electrical');
    assert.equal(searchRes.status, 200);
    assert.equal(
      searchRes.data.results.some((r: any) => r.provider.id === 'prov-01'),
      false
    );

    const revMod = await req(
      '/api/v1/admin/reviews/rev-04/moderate',
      { method: 'PUT', body: JSON.stringify({ isFlaggedSpam: false }) },
      adminToken
    );
    assert.equal(revMod.status, 200);
    assert.equal(revMod.data.review.isFlaggedSpam, false);

    const adToggle = await req(
      '/api/v1/admin/adverts/ad-01',
      { method: 'PUT', body: JSON.stringify({ active: false }) },
      adminToken
    );
    assert.equal(adToggle.status, 200);
    assert.equal(adToggle.data.advert.active, false);

    const promos = await req('/api/v1/admin/promotions', {}, adminToken);
    const campId = promos.data.campaigns[0].id;
    const pauseCamp = await req(
      `/api/v1/admin/promotions/${campId}`,
      { method: 'PUT', body: JSON.stringify({ status: 'PAUSED', resetDailySpend: true }) },
      adminToken
    );
    assert.equal(pauseCamp.status, 200);
    assert.equal(pauseCamp.data.campaign.status, 'PAUSED');
    assert.equal(pauseCamp.data.campaign.spentTodayCents, 0);
  });

  it('supports live pricing & feature flags, lead credit adjustments, broadcasts, and audit trail', async () => {
    const settingsUpdate = await req(
      '/api/v1/admin/settings',
      {
        method: 'PUT',
        body: JSON.stringify({
          pricing: { requesterFeePercent: 0.06, providerCommissionPercent: 0.10 },
          settings: { featureFlags: { enableLeadCredits: false, maintenanceMode: true } },
        }),
      },
      adminToken
    );
    assert.equal(settingsUpdate.status, 200);
    assert.equal(settingsUpdate.data.pricing.requesterFeePercent, 0.06);
    assert.equal(settingsUpdate.data.settings.featureFlags.maintenanceMode, true);
    assert.equal(LeadCreditsService.isEnabled(), false);

    const creditAdj = await req(
      '/api/v1/admin/credits/adjust',
      { method: 'POST', body: JSON.stringify({ providerId: 'prov-02', deltaCredits: 15, reason: 'Promo grant' }) },
      adminToken
    );
    assert.equal(creditAdj.status, 200);
    assert.equal(creditAdj.data.transaction.balanceAfter, 25);

    const bcast = await req(
      '/api/v1/admin/broadcasts',
      {
        method: 'POST',
        body: JSON.stringify({
          title: 'Scheduled Maintenance',
          message: 'Brief 5-minute upgrade tonight at 2 AM PST.',
          audience: 'ALL',
          priority: 'high',
        }),
      },
      adminToken
    );
    assert.equal(bcast.status, 201);
    assert.ok(bcast.data.broadcast.recipientCount > 0);

    const logs = await req('/api/v1/admin/audit-logs?entityType=BROADCAST', {}, adminToken);
    assert.equal(logs.status, 200);
    assert.ok(logs.data.logs.length >= 1);
  });
});
