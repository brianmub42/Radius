import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, Send } from 'lucide-react';
import { AdminApi } from '../api';
import { exportToCsv, fmtDate } from './helpers';

export function CitiesView({
  cities,
  categories,
  onRefresh,
  showToast,
}: {
  cities: any[];
  categories: any[];
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [country, setCountry] = useState('US');
  const [currency, setCurrency] = useState('USD');
  const [taxRate, setTaxRate] = useState('0.07');
  const [radiusKm, setRadiusKm] = useState('35');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await AdminApi.registerCity({
        id: `city-${slug.trim().toLowerCase()}`,
        slug: slug.trim().toLowerCase(),
        name: name.trim(),
        country: country.trim().toUpperCase() || 'US',
        currency: currency.trim().toUpperCase() || 'USD',
        timezone: 'America/New_York',
        defaultLocale: 'en-US',
        center: { latitude: 25.7617, longitude: -80.1918 },
        serviceRadiusKm: parseInt(radiusKm, 10) || 35,
        taxRatePercent: parseFloat(taxRate) || 0.07,
        enabledCategories: categories.map((c) => c.slug),
      });
      setSlug('');
      setName('');
      showToast(`Metro "${name}" launched live!`);
      await onRefresh();
    } catch (err: any) {
      showToast(`Launch city failed: ${err.message}`);
    }
  };

  const handleEditTax = async (city: any) => {
    const entered = window.prompt(`Update tax rate decimal for ${city.name} (e.g. 0.085 for 8.5%):`, String(city.taxRatePercent));
    if (entered === null) return;
    const parsed = parseFloat(entered);
    if (Number.isNaN(parsed) || parsed < 0 || parsed > 0.5) {
      showToast('Invalid tax rate');
      return;
    }
    try {
      await AdminApi.updateCity(city.slug, { taxRatePercent: parsed });
      showToast(`Updated ${city.name} tax rate to ${(parsed * 100).toFixed(2)}%`);
      await onRefresh();
    } catch (err: any) {
      showToast(`Update failed: ${err.message}`);
    }
  };

  const handleEditRadius = async (city: any) => {
    const entered = window.prompt(`Update service radius (km) for ${city.name}:`, String(city.serviceRadiusKm));
    if (entered === null) return;
    const parsed = parseInt(entered, 10);
    if (Number.isNaN(parsed) || parsed < 5) return;
    try {
      await AdminApi.updateCity(city.slug, { serviceRadiusKm: parsed });
      showToast(`Updated ${city.name} radius to ${parsed} km`);
      await onRefresh();
    } catch (err: any) {
      showToast(`Update failed: ${err.message}`);
    }
  };

  return (
    <div className="section-card">
      <div className="section-header">
        <h3 className="section-title">Multi-City Markets Configuration ({cities.length})</h3>
        <span className="badge badge-success">Zero-Code Expansion</span>
      </div>
      <form onSubmit={handleAdd} className="toolbar">
        <input className="input" placeholder="Slug (e.g. miami)" value={slug} onChange={(e) => setSlug(e.target.value)} required style={{ width: 140 }} />
        <input className="input" placeholder="Metro Name (e.g. Miami, FL)" value={name} onChange={(e) => setName(e.target.value)} required />
        <input className="input" placeholder="Country" value={country} onChange={(e) => setCountry(e.target.value)} style={{ width: 80 }} />
        <input className="input" placeholder="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} style={{ width: 90 }} />
        <input className="input" placeholder="Tax (0.07)" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} style={{ width: 90 }} />
        <input className="input" placeholder="Radius km" value={radiusKm} onChange={(e) => setRadiusKm(e.target.value)} style={{ width: 95 }} />
        <button type="submit" className="btn btn-approve btn-sm">+ Launch City</button>
      </form>
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Metro Area</th>
              <th>Country / Currency</th>
              <th>Tax Rate</th>
              <th>Service Radius</th>
              <th>Enabled Categories</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {cities.map((c) => (
              <tr key={c.slug}>
                <td>
                  <strong>{c.name}</strong>
                  <div><code>{c.slug}</code></div>
                </td>
                <td>{c.country} • <strong>{c.currency}</strong></td>
                <td>{((c.taxRatePercent || 0) * 100).toFixed(2)}%</td>
                <td>{c.serviceRadiusKm} km</td>
                <td>{c.enabledCategories?.length || 0} categories</td>
                <td>
                  <div className="btn-group">
                    <button className="btn btn-secondary btn-sm" onClick={() => handleEditTax(c)}>Edit Tax</button>
                    <button className="btn btn-secondary btn-sm" onClick={() => handleEditRadius(c)}>Edit Radius</button>
                    {c.slug !== 'san-francisco' && (
                      <button
                        className="btn btn-reject btn-sm"
                        onClick={async () => {
                          if (!window.confirm(`Remove city "${c.name}"?`)) return;
                          await AdminApi.deleteCity(c.slug);
                          showToast(`Removed city ${c.name}.`);
                          await onRefresh();
                        }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SettingsView({
  settingsData,
  onRefresh,
  showToast,
}: {
  settingsData: any;
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  const [pricing, setPricing] = useState<any>(settingsData?.pricing || {});
  const [flags, setFlags] = useState<any>(settingsData?.settings?.featureFlags || {});
  const [disputeSlaHours, setDisputeSlaHours] = useState<number>(settingsData?.settings?.disputeSlaHours || 48);
  const [autoConfirmHours, setAutoConfirmHours] = useState<number>(settingsData?.settings?.autoConfirmHours || 72);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settingsData?.pricing) setPricing(settingsData.pricing);
    if (settingsData?.settings?.featureFlags) setFlags(settingsData.settings.featureFlags);
    if (settingsData?.settings?.disputeSlaHours) setDisputeSlaHours(settingsData.settings.disputeSlaHours);
    if (settingsData?.settings?.autoConfirmHours) setAutoConfirmHours(settingsData.settings.autoConfirmHours);
  }, [settingsData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await AdminApi.updateSettings({
        pricing: {
          requesterFeePercent: parseFloat(pricing.requesterFeePercent),
          requesterFeeMinAmount: parseInt(pricing.requesterFeeMinAmount, 10),
          urgentSurchargeFlat: parseInt(pricing.urgentSurchargeFlat, 10),
          urgentSurchargePercent: parseFloat(pricing.urgentSurchargePercent),
          providerCommissionPercent: parseFloat(pricing.providerCommissionPercent),
          proPlusCommissionDiscountPercent: parseFloat(pricing.proPlusCommissionDiscountPercent),
          radiusPlusFreeBookingsPerMonth: parseInt(pricing.radiusPlusFreeBookingsPerMonth, 10),
        },
        settings: {
          featureFlags: flags,
          disputeSlaHours,
          autoConfirmHours,
        },
      });
      showToast('Platform pricing rules & feature flags saved live.');
      await onRefresh();
    } catch (err: any) {
      showToast(`Save failed: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const toggleFlag = (key: string) => setFlags((prev: any) => ({ ...prev, [key]: !prev[key] }));

  return (
    <form onSubmit={handleSave}>
      <div className="section-card">
        <div className="section-header">
          <h3 className="section-title">Monetization &amp; Fee Engine Configuration</h3>
          <button type="submit" className="btn btn-approve btn-sm" disabled={saving}>
            {saving ? 'Saving...' : 'Save All Changes'}
          </button>
        </div>
        <div className="section-body">
          <div className="form-grid">
            <div className="field">
              <label>Requester Booking Fee (decimal, 0.05 = 5%)</label>
              <input className="input" type="number" step="0.005" value={pricing.requesterFeePercent ?? 0.05} onChange={(e) => setPricing({ ...pricing, requesterFeePercent: e.target.value })} />
            </div>
            <div className="field">
              <label>Requester Min Fee (cents, 250 = $2.50)</label>
              <input className="input" type="number" value={pricing.requesterFeeMinAmount ?? 250} onChange={(e) => setPricing({ ...pricing, requesterFeeMinAmount: e.target.value })} />
            </div>
            <div className="field">
              <label>Provider Standard Commission (0.12 = 12%)</label>
              <input className="input" type="number" step="0.01" value={pricing.providerCommissionPercent ?? 0.12} onChange={(e) => setPricing({ ...pricing, providerCommissionPercent: e.target.value })} />
            </div>
            <div className="field">
              <label>Pro Plus Commission Discount (0.04 = -4%)</label>
              <input className="input" type="number" step="0.01" value={pricing.proPlusCommissionDiscountPercent ?? 0.04} onChange={(e) => setPricing({ ...pricing, proPlusCommissionDiscountPercent: e.target.value })} />
            </div>
            <div className="field">
              <label>Urgent Dispatch Flat Surcharge (cents)</label>
              <input className="input" type="number" value={pricing.urgentSurchargeFlat ?? 2000} onChange={(e) => setPricing({ ...pricing, urgentSurchargeFlat: e.target.value })} />
            </div>
            <div className="field">
              <label>Urgent Dispatch % Surcharge (0.10 = 10%)</label>
              <input className="input" type="number" step="0.01" value={pricing.urgentSurchargePercent ?? 0.10} onChange={(e) => setPricing({ ...pricing, urgentSurchargePercent: e.target.value })} />
            </div>
            <div className="field">
              <label>Radius Plus Free Bookings / Month</label>
              <input className="input" type="number" value={pricing.radiusPlusFreeBookingsPerMonth ?? 10} onChange={(e) => setPricing({ ...pricing, radiusPlusFreeBookingsPerMonth: e.target.value })} />
            </div>
            <div className="field">
              <label>Dispute SLA Window (Hours)</label>
              <input className="input" type="number" value={disputeSlaHours} onChange={(e) => setDisputeSlaHours(parseInt(e.target.value, 10) || 48)} />
            </div>
            <div className="field">
              <label>Escrow Auto-Confirm Window (Hours)</label>
              <input className="input" type="number" value={autoConfirmHours} onChange={(e) => setAutoConfirmHours(parseInt(e.target.value, 10) || 72)} />
            </div>
          </div>
        </div>
      </div>

      <div className="section-card">
        <div className="section-header">
          <h3 className="section-title">Live Feature Flags &amp; Guardrails</h3>
        </div>
        <div className="section-body">
          <div className="toggle-row">
            <div>
              <strong>Lead Credits Marketplace</strong>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Allow service providers to purchase credit packs and unlock job requests.</div>
            </div>
            <button type="button" className={`toggle-btn ${flags.enableLeadCredits ? 'on' : ''}`} onClick={() => toggleFlag('enableLeadCredits')} />
          </div>

          <div className="toggle-row">
            <div>
              <strong>Promoted Listings (Sponsored CPC)</strong>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Inject up to 1 verified sponsored pro at the top of search results.</div>
            </div>
            <button type="button" className={`toggle-btn ${flags.enablePromotedListings ? 'on' : ''}`} onClick={() => toggleFlag('enablePromotedListings')} />
          </div>

          <div className="toggle-row">
            <div>
              <strong>Radius Shield Damage Protection</strong>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Offer optional $9.99 accidental property damage coverage during checkout.</div>
            </div>
            <button type="button" className={`toggle-btn ${flags.enableDamageProtection ? 'on' : ''}`} onClick={() => toggleFlag('enableDamageProtection')} />
          </div>

          <div className="toggle-row">
            <div>
              <strong>Auto-Approve Unlicensed Categories</strong>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Skip manual verification queue for categories where Requires License is false.</div>
            </div>
            <button type="button" className={`toggle-btn ${flags.autoApproveUnlicensedPros ? 'on' : ''}`} onClick={() => toggleFlag('autoApproveUnlicensedPros')} />
          </div>

          <div className="toggle-row" style={{ borderColor: flags.maintenanceMode ? 'var(--danger)' : undefined }}>
            <div>
              <strong style={{ color: flags.maintenanceMode ? 'var(--danger-text)' : undefined }}>Platform Maintenance Mode</strong>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Display maintenance banner and pause new bookings across mobile apps.</div>
            </div>
            <button type="button" className={`toggle-btn ${flags.maintenanceMode ? 'danger-on' : ''}`} onClick={() => toggleFlag('maintenanceMode')} />
          </div>
        </div>
      </div>
    </form>
  );
}

export function BroadcastsView({
  broadcasts,
  cities,
  onRefresh,
  showToast,
}: {
  broadcasts: any[];
  cities: any[];
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [audience, setAudience] = useState<'ALL' | 'REQUESTERS' | 'PROVIDERS' | 'CITY'>('ALL');
  const [citySlug, setCitySlug] = useState('san-francisco');
  const [priority, setPriority] = useState<'normal' | 'high'>('normal');

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await AdminApi.sendBroadcast({
        title,
        message,
        audience,
        citySlug: audience === 'CITY' ? citySlug : undefined,
        priority,
      });
      setTitle('');
      setMessage('');
      showToast(`Broadcast sent to ${res.broadcast?.recipientCount || 0} active users.`);
      await onRefresh();
    } catch (err: any) {
      showToast(`Broadcast failed: ${err.message}`);
    }
  };

  return (
    <>
      <div className="section-card">
        <div className="section-header">
          <h3 className="section-title">Send Push / In-App Broadcast Announcement</h3>
        </div>
        <form onSubmit={handleSend} className="section-body">
          <div className="form-grid" style={{ marginBottom: '0.85rem' }}>
            <div className="field">
              <label>Announcement Title</label>
              <input className="input" placeholder="e.g. Severe Weather Surge Pricing Notice" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div className="field">
              <label>Target Audience</label>
              <select className="select" value={audience} onChange={(e) => setAudience(e.target.value as any)}>
                <option value="ALL">All Active Users</option>
                <option value="PROVIDERS">Service Providers Only</option>
                <option value="REQUESTERS">Customers (Requesters) Only</option>
                <option value="CITY">Specific Metro City</option>
              </select>
            </div>
            {audience === 'CITY' && (
              <div className="field">
                <label>Metro City</label>
                <select className="select" value={citySlug} onChange={(e) => setCitySlug(e.target.value)}>
                  {cities.map((c) => (
                    <option key={c.slug} value={c.slug}>{c.name}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="field">
              <label>Priority</label>
              <select className="select" value={priority} onChange={(e) => setPriority(e.target.value as any)}>
                <option value="normal">Normal</option>
                <option value="high">High (Urgent Alert)</option>
              </select>
            </div>
          </div>
          <div className="field" style={{ marginBottom: '0.85rem' }}>
            <label>Message Body</label>
            <textarea className="textarea" rows={3} placeholder="Write the announcement message..." value={message} onChange={(e) => setMessage(e.target.value)} required />
          </div>
          <button type="submit" className="btn btn-primary">
            <Send size={14} /> Send Broadcast Now
          </button>
        </form>
      </div>

      <div className="section-card">
        <div className="section-header">
          <h3 className="section-title">Broadcast History ({broadcasts.length})</h3>
        </div>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Title &amp; Message</th>
                <th>Audience</th>
                <th>Priority</th>
                <th>Recipients</th>
                <th>Sent At</th>
              </tr>
            </thead>
            <tbody>
              {broadcasts.map((b) => (
                <tr key={b.id}>
                  <td>
                    <strong>{b.title}</strong>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{b.message}</div>
                  </td>
                  <td><span className="badge badge-info">{b.audience}{b.citySlug ? ` (${b.citySlug})` : ''}</span></td>
                  <td><span className={`badge ${b.priority === 'high' ? 'badge-danger' : 'badge-neutral'}`}>{b.priority}</span></td>
                  <td>{b.recipientCount} users</td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{fmtDate(b.createdAt)}</td>
                </tr>
              ))}
              {broadcasts.length === 0 && (
                <tr><td colSpan={5} className="empty-state">No broadcasts sent yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export function AuditSystemView({
  auditLogs,
  health,
  onRefresh,
  showToast,
}: {
  auditLogs: any[];
  health: any;
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  const [entityType, setEntityType] = useState('ALL');
  const [search, setSearch] = useState('');

  const filtered = auditLogs.filter((l) => {
    if (entityType !== 'ALL' && l.entityType !== entityType) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!`${l.eventType} ${l.entityId} ${l.actorId} ${JSON.stringify(l.payload)}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const handleClearCache = async () => {
    try {
      await AdminApi.clearGeoCache();
      showToast('Geospatial search cache cleared across all grids.');
      await onRefresh();
    } catch (err: any) {
      showToast(`Clear cache failed: ${err.message}`);
    }
  };

  return (
    <>
      <div className="section-card">
        <div className="section-header">
          <h3 className="section-title">System Diagnostics &amp; Maintenance</h3>
          <button className="btn btn-secondary btn-sm" onClick={handleClearCache}>
            <RefreshCw size={14} /> Clear Geo Cache
          </button>
        </div>
        <div className="section-body">
          <div className="stats-grid" style={{ marginBottom: 0 }}>
            <div className="stat-card">
              <div className="stat-label">Backend Status</div>
              <div className="stat-value" style={{ color: 'var(--success)', fontSize: '1.25rem' }}>
                {(health?.status || 'ok').toUpperCase()}
              </div>
              <div className="stat-sub">{health?.service || 'radius-backend'}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Persistence Engine</div>
              <div className="stat-value" style={{ fontSize: '1.25rem' }}>
                {(health?.storage || 'memory').toUpperCase()}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Live WebSocket Clients</div>
              <div className="stat-value" style={{ fontSize: '1.25rem' }}>{health?.wsClients ?? 0}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Recorded Audit Events</div>
              <div className="stat-value" style={{ fontSize: '1.25rem' }}>{auditLogs.length}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="section-card">
        <div className="section-header">
          <h3 className="section-title">Immutable Audit Trail ({filtered.length})</h3>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => exportToCsv('radius-audit-logs.csv', filtered)}
            disabled={filtered.length === 0}
          >
            <Download size={14} /> Export CSV
          </button>
        </div>
        <div className="toolbar">
          <input
            className="input"
            style={{ minWidth: 240 }}
            placeholder="Search event, actor, entity, payload..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className="select" value={entityType} onChange={(e) => setEntityType(e.target.value)}>
            <option value="ALL">All Entity Types</option>
            <option value="USER">USER</option>
            <option value="PROVIDER">PROVIDER</option>
            <option value="BOOKING">BOOKING</option>
            <option value="PAYMENT">PAYMENT</option>
            <option value="DISPUTE">DISPUTE</option>
            <option value="INSURANCE">INSURANCE</option>
            <option value="REVIEW">REVIEW</option>
            <option value="CATEGORY">CATEGORY</option>
            <option value="CITY">CITY</option>
            <option value="PROMOTION">PROMOTION</option>
            <option value="ADVERT">ADVERT</option>
            <option value="SUBSCRIPTION">SUBSCRIPTION</option>
            <option value="BUSINESS">BUSINESS</option>
            <option value="LEAD_CREDIT">LEAD_CREDIT</option>
            <option value="BROADCAST">BROADCAST</option>
            <option value="SYSTEM">SYSTEM</option>
          </select>
        </div>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Entity</th>
                <th>Actor</th>
                <th>Payload</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((log) => (
                <tr key={log.id}>
                  <td><strong>{log.eventType}</strong></td>
                  <td>
                    <span className="badge badge-info">{log.entityType}</span>{' '}
                    <code>{log.entityId}</code>
                  </td>
                  <td><code>{log.actorId}</code></td>
                  <td style={{ maxWidth: 340, fontSize: '0.76rem', color: 'var(--text-muted)', wordBreak: 'break-word' }}>
                    {JSON.stringify(log.payload)}
                  </td>
                  <td style={{ fontSize: '0.78rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                    {fmtDate(log.createdAt)}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={5} className="empty-state">No audit logs match your filter.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
