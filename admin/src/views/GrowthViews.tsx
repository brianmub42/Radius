import React, { useState } from 'react';
import { AdminApi } from '../api';
import { fmtDate, fmtMoney } from './helpers';

export function PromotionsView({
  campaigns,
  onRefresh,
  showToast,
}: {
  campaigns: any[];
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  const handleUpdate = async (campaignId: string, patch: Record<string, any>, msg: string) => {
    try {
      await AdminApi.updatePromotion(campaignId, patch);
      showToast(msg);
      await onRefresh();
    } catch (err: any) {
      showToast(`Campaign update failed: ${err.message}`);
    }
  };

  return (
    <div className="section-card">
      <div className="section-header">
        <h3 className="section-title">Promoted Listings (Sponsored CPC Campaigns)</h3>
        <span className="badge badge-info">Max 1 Sponsored Slot Guardrail</span>
      </div>
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Campaign &amp; Provider</th>
              <th>Category / City</th>
              <th>CPC Bid</th>
              <th>Daily Spend / Budget</th>
              <th>Impressions / Clicks</th>
              <th>Status</th>
              <th>Controls</th>
            </tr>
          </thead>
          <tbody>
            {campaigns.map((camp) => (
              <tr key={camp.id}>
                <td>
                  <strong>{camp.providerName}</strong>
                  <div><code>{camp.id}</code></div>
                </td>
                <td>
                  <span className="badge badge-info">{camp.categorySlug}</span>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 3 }}>{camp.citySlug}</div>
                </td>
                <td>{fmtMoney(camp.bidCpcCents)}</td>
                <td>
                  <strong>{fmtMoney(camp.spentTodayCents)}</strong> / {fmtMoney(camp.dailyBudgetCents)}
                </td>
                <td>{camp.impressionsCount || 0} impr • {camp.clicksCount || 0} clicks</td>
                <td>
                  <span className={`badge ${camp.status === 'ACTIVE' ? 'badge-success' : camp.status === 'PAUSED' ? 'badge-neutral' : 'badge-warning'}`}>
                    {camp.status}
                  </span>
                </td>
                <td>
                  <div className="btn-group">
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        handleUpdate(
                          camp.id,
                          { status: camp.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE' },
                          `Campaign ${camp.status === 'ACTIVE' ? 'paused' : 'resumed'}.`
                        )
                      }
                    >
                      {camp.status === 'ACTIVE' ? 'Pause' : 'Resume'}
                    </button>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() =>
                        handleUpdate(camp.id, { resetDailySpend: true }, 'Daily spend reset to $0.00.')
                      }
                    >
                      Reset Spend
                    </button>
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

export function AdvertsView({
  adverts,
  categories,
  onRefresh,
  showToast,
}: {
  adverts: any[];
  categories: any[];
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  const [businessName, setBusinessName] = useState('');
  const [headline, setHeadline] = useState('');
  const [tagline, setTagline] = useState('');
  const [categorySlug, setCategorySlug] = useState('');
  const [badgeText, setBadgeText] = useState('PROMO');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await AdminApi.createAdvert({
        businessName,
        headline,
        tagline,
        categorySlug: categorySlug || undefined,
        badgeText,
      });
      setBusinessName('');
      setHeadline('');
      setTagline('');
      showToast('Local advert published.');
      await onRefresh();
    } catch (err: any) {
      showToast(`Create advert failed: ${err.message}`);
    }
  };

  return (
    <div className="section-card">
      <div className="section-header">
        <h3 className="section-title">Local Small Adverts Moderation ({adverts.length})</h3>
      </div>
      <form onSubmit={handleCreate} className="toolbar">
        <input className="input" placeholder="Business Name" value={businessName} onChange={(e) => setBusinessName(e.target.value)} required />
        <input className="input" placeholder="Headline" value={headline} onChange={(e) => setHeadline(e.target.value)} required />
        <input className="input" placeholder="Tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} style={{ flex: 1, minWidth: 160 }} />
        <select className="select" value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)}>
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>{c.name}</option>
          ))}
        </select>
        <input className="input" placeholder="Badge" value={badgeText} onChange={(e) => setBadgeText(e.target.value)} style={{ width: 100 }} />
        <button type="submit" className="btn btn-approve btn-sm">+ Publish Advert</button>
      </form>
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Business &amp; Badge</th>
              <th>Headline &amp; Tagline</th>
              <th>Category</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {adverts.map((ad) => (
              <tr key={ad.id}>
                <td>
                  <strong>{ad.businessName}</strong>
                  <div style={{ marginTop: 3 }}><span className="badge badge-purple">{ad.badgeText || 'LOCAL AD'}</span></div>
                </td>
                <td>
                  <div><strong>{ad.headline}</strong></div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{ad.tagline}</div>
                </td>
                <td><span className="badge badge-info">{ad.categorySlug || 'all'}</span></td>
                <td>
                  <span className={`badge ${ad.active ? 'badge-success' : 'badge-neutral'}`}>
                    {ad.active ? 'ACTIVE' : 'PAUSED'}
                  </span>
                </td>
                <td>
                  <div className="btn-group">
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={async () => {
                        await AdminApi.toggleAdvert(ad.id, !ad.active);
                        showToast(`Advert ${ad.active ? 'paused' : 'activated'}.`);
                        await onRefresh();
                      }}
                    >
                      {ad.active ? 'Pause' : 'Activate'}
                    </button>
                    <button
                      className="btn btn-reject btn-sm"
                      onClick={async () => {
                        if (!window.confirm(`Delete advert "${ad.businessName}"?`)) return;
                        await AdminApi.deleteAdvert(ad.id);
                        showToast('Advert deleted.');
                        await onRefresh();
                      }}
                    >
                      Delete
                    </button>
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

export function SubscriptionsView({
  subscriptionsData,
  users,
  onRefresh,
  showToast,
}: {
  subscriptionsData: any;
  users: any[];
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedPlan, setSelectedPlan] = useState('RADIUS_PLUS');

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;
    try {
      await AdminApi.assignSubscription(selectedUserId, selectedPlan, 'ACTIVE');
      showToast(`Assigned ${selectedPlan} subscription.`);
      setSelectedUserId('');
      await onRefresh();
    } catch (err: any) {
      showToast(`Assign failed: ${err.message}`);
    }
  };

  const subs = subscriptionsData.subscriptions || [];
  const summary = subscriptionsData.summary || { activeRadiusPlus: 0, activeProPlus: 0, mrrCents: 0 };

  return (
    <>
      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Active Radius Plus ($19.99/mo)</div>
          <div className="stat-value">{summary.activeRadiusPlus}</div>
          <div className="stat-sub">{fmtMoney(summary.activeRadiusPlus * 1999)} MRR</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Pro Plus ($49.00/mo)</div>
          <div className="stat-value">{summary.activeProPlus}</div>
          <div className="stat-sub">{fmtMoney(summary.activeProPlus * 4900)} MRR</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Subscription MRR</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>{fmtMoney(summary.mrrCents)}</div>
        </div>
      </section>

      <div className="section-card">
        <div className="section-header">
          <h3 className="section-title">Subscriber Roster &amp; Manual Grant ({subs.length})</h3>
        </div>
        <form onSubmit={handleAssign} className="toolbar">
          <select className="select" value={selectedUserId} onChange={(e) => setSelectedUserId(e.target.value)} required>
            <option value="">Select user to grant/change plan...</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.role}) — {u.email}
              </option>
            ))}
          </select>
          <select className="select" value={selectedPlan} onChange={(e) => setSelectedPlan(e.target.value)}>
            <option value="RADIUS_PLUS">RADIUS_PLUS (Customer)</option>
            <option value="PRO_PLUS">PRO_PLUS (Provider 8%)</option>
            <option value="PRO_BASIC">PRO_BASIC (Provider 12%)</option>
          </select>
          <button type="submit" className="btn btn-approve btn-sm">Grant / Update Plan</button>
        </form>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Subscriber</th>
                <th>Plan</th>
                <th>Status</th>
                <th>Usage / Renewal</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {subs.map((s: any) => (
                <tr key={s.id}>
                  <td>
                    <strong>{s.user?.name || s.userId}</strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{s.user?.email}</div>
                  </td>
                  <td><span className="badge badge-purple">{s.plan}</span></td>
                  <td>
                    <span className={`badge ${s.status === 'ACTIVE' ? 'badge-success' : 'badge-neutral'}`}>{s.status}</span>
                  </td>
                  <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    {s.monthlyBookingsUsed || 0} bookings used • Renews {fmtDate(s.renewsAt)}
                  </td>
                  <td>
                    {s.status === 'ACTIVE' ? (
                      <button
                        className="btn btn-reject btn-sm"
                        onClick={async () => {
                          await AdminApi.assignSubscription(s.userId, s.plan, 'CANCELLED');
                          showToast('Subscription cancelled.');
                          await onRefresh();
                        }}
                      >
                        Cancel
                      </button>
                    ) : (
                      <button
                        className="btn btn-approve btn-sm"
                        onClick={async () => {
                          await AdminApi.assignSubscription(s.userId, s.plan, 'ACTIVE');
                          showToast('Subscription reactivated.');
                          await onRefresh();
                        }}
                      >
                        Reactivate
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export function BusinessAccountsView({
  businessAccounts,
  onRefresh,
  showToast,
}: {
  businessAccounts: any[];
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  return (
    <div className="section-card">
      <div className="section-header">
        <h3 className="section-title">Corporate Accounts &amp; Consolidated Invoicing ({businessAccounts.length})</h3>
      </div>
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Company</th>
              <th>Team &amp; Routines</th>
              <th>Consolidated Invoices</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {businessAccounts.map((b) => (
              <tr key={b.id}>
                <td>
                  <strong>{b.companyName}</strong>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{b.billingEmail} • Tax ID: {b.taxId || '—'}</div>
                </td>
                <td>
                  <div>{b.members?.length || 0} team members</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{b.recurringTemplatesCount || 0} recurring templates</div>
                </td>
                <td>
                  {(b.invoices || []).length === 0 ? (
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>No invoices yet</span>
                  ) : (
                    (b.invoices || []).map((inv: any) => (
                      <div key={inv.id} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                        <code>{inv.id}</code>
                        <strong>{fmtMoney(inv.totalAmountCents, inv.currency)}</strong>
                        <span className={`badge ${inv.status === 'PAID' ? 'badge-success' : inv.status === 'VOID' ? 'badge-danger' : 'badge-warning'}`}>
                          {inv.status}
                        </span>
                        {inv.status === 'ISSUED' && (
                          <>
                            <button
                              className="btn btn-approve btn-sm"
                              onClick={async () => {
                                await AdminApi.updateBusinessInvoiceStatus(inv.id, 'PAID');
                                showToast(`Invoice ${inv.id} marked PAID.`);
                                await onRefresh();
                              }}
                            >
                              Mark Paid
                            </button>
                            <button
                              className="btn btn-ghost btn-sm"
                              onClick={async () => {
                                await AdminApi.updateBusinessInvoiceStatus(inv.id, 'VOID');
                                showToast(`Invoice ${inv.id} voided.`);
                                await onRefresh();
                              }}
                            >
                              Void
                            </button>
                          </>
                        )}
                      </div>
                    ))
                  )}
                </td>
                <td>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={async () => {
                      await AdminApi.generateBusinessInvoice(b.id);
                      showToast(`Generated consolidated invoice for ${b.companyName}.`);
                      await onRefresh();
                    }}
                  >
                    + Generate Invoice
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LeadCreditsView({
  creditsData,
  onRefresh,
  showToast,
}: {
  creditsData: any;
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  const balances = creditsData?.balances || [];
  const transactions = creditsData?.transactions || [];

  const handleAdjust = async (providerId: string, providerName: string, delta: number) => {
    const reason = window.prompt(`Reason for ${delta > 0 ? 'granting' : 'deducting'} ${Math.abs(delta)} credits for ${providerName}:`, 'Promotional bonus / goodwill adjustment');
    if (!reason) return;
    try {
      await AdminApi.adjustCredits(providerId, delta, reason);
      showToast(`Adjusted ${providerName} balance by ${delta > 0 ? '+' : ''}${delta} credits.`);
      await onRefresh();
    } catch (err: any) {
      showToast(`Adjustment failed: ${err.message}`);
    }
  };

  return (
    <>
      <div className="section-card">
        <div className="section-header">
          <h3 className="section-title">Lead Credits Marketplace &amp; Provider Balances</h3>
          <span className={`badge ${creditsData?.enabled ? 'badge-success' : 'badge-danger'}`}>
            Feature Flag: {creditsData?.enabled ? 'ENABLED' : 'DISABLED'}
          </span>
        </div>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Provider</th>
                <th>Verification</th>
                <th>Current Credit Balance</th>
                <th>Manual Adjustment</th>
              </tr>
            </thead>
            <tbody>
              {balances.map((b: any) => (
                <tr key={b.providerId}>
                  <td>
                    <strong>{b.providerName}</strong>
                    <div><code>{b.providerId}</code></div>
                  </td>
                  <td><span className="badge badge-info">{b.verificationStatus}</span></td>
                  <td><strong style={{ fontSize: '1.05rem' }}>{b.balance} credits</strong></td>
                  <td>
                    <div className="btn-group">
                      <button className="btn btn-approve btn-sm" onClick={() => handleAdjust(b.providerId, b.providerName, 10)}>
                        +10 Credits
                      </button>
                      <button className="btn btn-secondary btn-sm" onClick={() => handleAdjust(b.providerId, b.providerName, 25)}>
                        +25 Credits
                      </button>
                      <button className="btn btn-reject btn-sm" onClick={() => handleAdjust(b.providerId, b.providerName, -5)}>
                        -5 Credits
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="section-card">
        <div className="section-header">
          <h3 className="section-title">Recent Credit Transactions ({transactions.length})</h3>
        </div>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Transaction</th>
                <th>Provider</th>
                <th>Type</th>
                <th>Delta</th>
                <th>Balance After</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((tx: any) => (
                <tr key={tx.id}>
                  <td><code>{tx.id}</code></td>
                  <td><code>{tx.providerId}</code></td>
                  <td><span className="badge badge-info">{tx.type}</span></td>
                  <td style={{ color: tx.credits >= 0 ? 'var(--success)' : 'var(--danger)', fontWeight: 700 }}>
                    {tx.credits >= 0 ? `+${tx.credits}` : tx.credits}
                  </td>
                  <td>{tx.balanceAfter}</td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{fmtDate(tx.createdAt)}</td>
                </tr>
              ))}
              {transactions.length === 0 && (
                <tr><td colSpan={6} className="empty-state">No credit transactions recorded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
