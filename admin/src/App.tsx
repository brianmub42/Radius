import React, { useState, useEffect, useCallback } from 'react';
import { AdminApi, getAdminToken, setAdminToken } from './api';

const fmt = (cents: number = 0) => `$${(cents / 100).toFixed(2)}`;

export function App() {
  const [token, setToken] = useState<string | null>(getAdminToken());
  const [loginEmail, setLoginEmail] = useState('admin@radius.local');
  const [otpCode, setOtpCode] = useState('123456');
  const [otpSent, setOtpSent] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<
    'analytics' | 'cities' | 'promotions' | 'business' | 'insurance' | 'verifications' | 'disputes' | 'subscriptions'
  >('analytics');

  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string>('');
  const [storageMode, setStorageMode] = useState<string>('loading...');

  const [reconciliation, setReconciliation] = useState<any>(null);
  const [funnel, setFunnel] = useState<any>(null);
  const [cities, setCities] = useState<any[]>([]);
  const [verifications, setVerifications] = useState<any[]>([]);
  const [disputes, setDisputes] = useState<any[]>([]);
  const [insuranceClaims, setInsuranceClaims] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [businessAccounts, setBusinessAccounts] = useState<any[]>([]);
  const [subscriptionsData, setSubscriptionsData] = useState<any>({ subscriptions: [], summary: { activeRadiusPlus: 0, activeProPlus: 0, mrrCents: 0 } });

  // Add city form state
  const [newCitySlug, setNewCitySlug] = useState('');
  const [newCityName, setNewCityName] = useState('');
  const [newCityCurrency, setNewCityCurrency] = useState('USD');
  const [newCityTax, setNewCityTax] = useState('0.07');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const loadAllData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [
        healthRes,
        recRes,
        funnelRes,
        citiesRes,
        verRes,
        dispRes,
        claimsRes,
        promoRes,
        bizRes,
        subRes,
      ] = await Promise.all([
        AdminApi.getHealth(),
        AdminApi.getReconciliation(),
        AdminApi.getFunnel(),
        AdminApi.getCities(),
        AdminApi.getVerificationQueue(),
        AdminApi.getDisputes(),
        AdminApi.getInsuranceClaims(),
        AdminApi.getPromotions(),
        AdminApi.getBusinessAccounts(),
        AdminApi.getSubscriptions(),
      ]);

      setStorageMode(healthRes.storage || 'memory');
      setReconciliation(recRes.reconciliation);
      setFunnel(funnelRes.funnel);
      setCities(citiesRes.cities || []);
      setVerifications(verRes.queue || []);
      setDisputes(dispRes.disputes || []);
      setInsuranceClaims(claimsRes.claims || []);
      setCampaigns(promoRes.campaigns || []);
      setBusinessAccounts(bizRes.accounts || []);
      setSubscriptionsData(subRes);
    } catch (err: any) {
      if (err.message?.includes('401') || err.message?.includes('403') || err.message?.includes('Admin only')) {
        setAdminToken(null);
        setToken(null);
        setAuthError('Session expired. Please sign in again.');
      } else {
        showToast(`Error loading live data: ${err.message}`);
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const handleSendOtp = async () => {
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await AdminApi.sendOtp(loginEmail);
      setOtpSent(true);
      if (res.mockCode) setOtpCode(res.mockCode);
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      if (!otpSent) {
        await AdminApi.sendOtp(loginEmail);
      }
      const res = await AdminApi.verifyOtp(loginEmail, otpCode);
      setAdminToken(res.accessToken);
      setToken(res.accessToken);
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = () => {
    setAdminToken(null);
    setToken(null);
    setOtpSent(false);
  };

  const handleApproveProvider = async (providerId: string) => {
    try {
      await AdminApi.approveProvider(providerId);
      showToast(`Provider ${providerId} approved and verified.`);
      await loadAllData();
    } catch (err: any) {
      showToast(`Approve failed: ${err.message}`);
    }
  };

  const handleRejectProvider = async (providerId: string) => {
    try {
      await AdminApi.rejectProvider(providerId, 'License documentation could not be verified');
      showToast(`Provider ${providerId} rejected.`);
      await loadAllData();
    } catch (err: any) {
      showToast(`Reject failed: ${err.message}`);
    }
  };

  const handleResolveDispute = async (disputeId: string, resolution: 'RESOLVED_RELEASED' | 'RESOLVED_REFUNDED') => {
    try {
      await AdminApi.resolveDispute(disputeId, resolution, `Resolved via Admin Portal (${resolution})`);
      showToast(`Dispute ${disputeId} resolved: ${resolution}`);
      await loadAllData();
    } catch (err: any) {
      showToast(`Dispute resolution failed: ${err.message}`);
    }
  };

  const handleResolveClaim = async (claimId: string, status: 'APPROVED' | 'REJECTED', requestedCents: number) => {
    try {
      await AdminApi.resolveInsuranceClaim(
        claimId,
        status,
        status === 'APPROVED' ? requestedCents : undefined,
        status === 'APPROVED' ? 'Approved via Admin Portal' : 'Rejected after adjuster review'
      );
      showToast(`Claim ${claimId} marked ${status}.`);
      await loadAllData();
    } catch (err: any) {
      showToast(`Claim update failed: ${err.message}`);
    }
  };

  const handleAddCity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCitySlug.trim() || !newCityName.trim()) return;
    try {
      await AdminApi.registerCity({
        id: `city-${newCitySlug.trim().toLowerCase()}`,
        slug: newCitySlug.trim().toLowerCase(),
        name: newCityName.trim(),
        country: 'US',
        currency: newCityCurrency.toUpperCase(),
        timezone: 'America/New_York',
        defaultLocale: 'en-US',
        center: { latitude: 25.7617, longitude: -80.1918 },
        serviceRadiusKm: 35,
        taxRatePercent: parseFloat(newCityTax) || 0.07,
        enabledCategories: ['plumbing', 'electrical', 'carpentry', 'locksmith', 'landscaping'],
      });
      setNewCitySlug('');
      setNewCityName('');
      showToast(`City "${newCityName}" launched live with zero code deployment!`);
      await loadAllData();
    } catch (err: any) {
      showToast(`Add city failed: ${err.message}`);
    }
  };

  if (!token) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f1f5f9', padding: '1rem' }}>
        <form onSubmit={handleVerifyOtp} style={{ background: '#fff', padding: '2rem', borderRadius: '12px', width: '100%', maxWidth: '400px', boxShadow: '0 10px 25px rgba(0,0,0,0.08)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
            <div className="logo-icon">R</div>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.25rem' }}>Radius Admin Login</h1>
              <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>Live Trust &amp; Operations Portal</p>
            </div>
          </div>

          {authError && (
            <div style={{ background: '#fee2e2', color: '#991b1b', padding: '0.75rem', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.85rem' }}>
              {authError}
            </div>
          )}

          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.25rem' }}>Admin Email</label>
          <input
            type="email"
            value={loginEmail}
            onChange={(e) => setLoginEmail(e.target.value)}
            required
            style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', marginBottom: '1rem', boxSizing: 'border-box' }}
          />

          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.25rem' }}>OTP Code (Staging: 123456)</label>
          <input
            type="text"
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value)}
            required
            style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', marginBottom: '1rem', boxSizing: 'border-box' }}
          />

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="button" onClick={handleSendOtp} disabled={authLoading} className="btn" style={{ flex: 1, background: '#e2e8f0', color: '#0f172a' }}>
              {otpSent ? 'OTP Sent ✓' : 'Send OTP'}
            </button>
            <button type="submit" disabled={authLoading} className="btn btn-approve" style={{ flex: 1 }}>
              {authLoading ? 'Signing in...' : 'Sign In'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  const openDisputesCount = disputes.filter((d) => d.dispute?.status === 'OPEN').length;

  return (
    <div className="admin-container">
      <header className="header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div className="header-brand">
          <div className="logo-icon">R</div>
          <div className="brand-text">
            <h1>Radius Admin &amp; Financial Operations</h1>
            <p className="subtitle">Live API Connected • Storage: <strong>{storageMode.toUpperCase()}</strong> • Escrow Audit</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn" style={{ background: '#e2e8f0', color: '#0f172a' }} onClick={loadAllData} disabled={loading}>
            {loading ? 'Syncing...' : '↻ Refresh'}
          </button>
          <button className="btn btn-reject" onClick={handleSignOut}>
            Sign Out
          </button>
        </div>
      </header>

      {toast && (
        <div style={{ background: '#0f172a', color: '#fff', padding: '0.75rem 1rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.9rem' }}>
          {toast}
        </div>
      )}

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Gross Market Volume</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>
            {fmt(reconciliation?.grossVolumeCents)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Net Platform Take ({reconciliation?.takeRatePercent ?? 0}%)</div>
          <div className="stat-value" style={{ color: 'var(--primary)' }}>
            {fmt(reconciliation?.netPlatformRevenueCents)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Metros</div>
          <div className="stat-value">{cities.length} Cities</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Open Disputes / Queue</div>
          <div className="stat-value" style={{ color: 'var(--warning)' }}>
            {openDisputesCount} Open • {verifications.length} Pending Pros
          </div>
        </div>
      </section>

      <nav className="tabs-nav" style={{ overflowX: 'auto', display: 'flex', gap: '0.5rem' }}>
        <button className={`tab-button ${activeTab === 'analytics' ? 'active' : ''}`} onClick={() => setActiveTab('analytics')}>
          📊 Financial Reconciliation &amp; Funnel
        </button>
        <button className={`tab-button ${activeTab === 'cities' ? 'active' : ''}`} onClick={() => setActiveTab('cities')}>
          🌍 Multi-City Pools ({cities.length})
        </button>
        <button className={`tab-button ${activeTab === 'promotions' ? 'active' : ''}`} onClick={() => setActiveTab('promotions')}>
          📢 Promoted Listings ({campaigns.length})
        </button>
        <button className={`tab-button ${activeTab === 'business' ? 'active' : ''}`} onClick={() => setActiveTab('business')}>
          🏢 Business Accounts ({businessAccounts.length})
        </button>
        <button className={`tab-button ${activeTab === 'insurance' ? 'active' : ''}`} onClick={() => setActiveTab('insurance')}>
          🛡️ Insurance Claims ({insuranceClaims.length})
        </button>
        <button className={`tab-button ${activeTab === 'verifications' ? 'active' : ''}`} onClick={() => setActiveTab('verifications')}>
          ✅ Pro Verifications ({verifications.length})
        </button>
        <button className={`tab-button ${activeTab === 'disputes' ? 'active' : ''}`} onClick={() => setActiveTab('disputes')}>
          ⚖️ Disputes &amp; SLA ({openDisputesCount})
        </button>
        <button className={`tab-button ${activeTab === 'subscriptions' ? 'active' : ''}`} onClick={() => setActiveTab('subscriptions')}>
          💳 Stripe Subscriptions
        </button>
      </nav>

      <main>
        {activeTab === 'analytics' && reconciliation && (
          <div className="section-card">
            <div className="section-header">
              <h2 className="section-title">Live Cent-to-Cent Financial Reconciliation</h2>
              <span className={`badge ${reconciliation.isReconciled ? 'badge-success' : 'badge-danger'}`} style={{ fontSize: '0.9rem', padding: '0.4rem 0.8rem' }}>
                {reconciliation.isReconciled ? '✓ 100% RECONCILED TO THE CENT' : '⚠ DISCREPANCY DETECTED'}
              </span>
            </div>
            <div style={{ padding: '1.5rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
                <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Agreed Services (GMV)</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{fmt(reconciliation.agreedServicesCents)}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{reconciliation.agreedServicesCents} cents</div>
                </div>
                <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Requester Booking Fees</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--primary)' }}>+{fmt(reconciliation.requesterFeesCents)}</div>
                </div>
                <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Provider Commissions</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--primary)' }}>+{fmt(reconciliation.providerCommissionsCents)}</div>
                </div>
                <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>City Tax Collected</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700 }}>+{fmt(reconciliation.taxCollectedCents)}</div>
                </div>
                <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Damage Protection Fees</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--primary)' }}>+{fmt(reconciliation.insuranceFeesCents)}</div>
                </div>
                <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Promoted Ads CPC Spend</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--primary)' }}>+{fmt(reconciliation.promotedAdSpendCents)}</div>
                </div>
              </div>

              {funnel && (
                <>
                  <h3 style={{ marginBottom: '1rem' }}>Live Conversion Funnel</h3>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ background: '#e0e7ff', padding: '0.75rem 1.25rem', borderRadius: '6px', textAlign: 'center' }}>
                      <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>{funnel.requests}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Requests</div>
                    </div>
                    <div>➔</div>
                    <div style={{ background: '#e0e7ff', padding: '0.75rem 1.25rem', borderRadius: '6px', textAlign: 'center' }}>
                      <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>{funnel.matches} ({funnel.matchRatePercent}%)</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Matches</div>
                    </div>
                    <div>➔</div>
                    <div style={{ background: '#e0e7ff', padding: '0.75rem 1.25rem', borderRadius: '6px', textAlign: 'center' }}>
                      <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>{funnel.bookings} ({funnel.bookingConversionPercent}%)</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Bookings</div>
                    </div>
                    <div>➔</div>
                    <div style={{ background: '#dcfce7', padding: '0.75rem 1.25rem', borderRadius: '6px', textAlign: 'center' }}>
                      <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>{funnel.completions} ({funnel.completionRatePercent}%)</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Completions</div>
                    </div>
                    <div>➔</div>
                    <div style={{ background: '#fef3c7', padding: '0.75rem 1.25rem', borderRadius: '6px', textAlign: 'center' }}>
                      <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>{funnel.repeatBookings}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Repeats</div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {activeTab === 'cities' && (
          <div className="section-card">
            <div className="section-header">
              <h2 className="section-title">Multi-City Regional Configuration (Zero Code Deploy)</h2>
            </div>
            <form onSubmit={handleAddCity} style={{ padding: '1rem 1.5rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap', borderBottom: '1px solid var(--border)', background: '#f8fafc' }}>
              <input placeholder="Slug (e.g. miami)" value={newCitySlug} onChange={(e) => setNewCitySlug(e.target.value)} required style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              <input placeholder="City Name (e.g. Miami, FL)" value={newCityName} onChange={(e) => setNewCityName(e.target.value)} required style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              <input placeholder="Currency (USD)" value={newCityCurrency} onChange={(e) => setNewCityCurrency(e.target.value)} style={{ width: '90px', padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              <input placeholder="Tax (0.07)" value={newCityTax} onChange={(e) => setNewCityTax(e.target.value)} style={{ width: '90px', padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              <button type="submit" className="btn btn-approve">+ Launch City</button>
            </form>
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Metro Area</th>
                    <th>Slug</th>
                    <th>Currency</th>
                    <th>Tax Rate</th>
                    <th>Radius</th>
                    <th>Enabled Categories</th>
                  </tr>
                </thead>
                <tbody>
                  {cities.map((c) => (
                    <tr key={c.slug}>
                      <td><strong>{c.name}</strong></td>
                      <td><code>{c.slug}</code></td>
                      <td>{c.currency}</td>
                      <td>{((c.taxRatePercent || 0) * 100).toFixed(2)}%</td>
                      <td>{c.serviceRadiusKm} km</td>
                      <td>{c.enabledCategories?.length || 0} categories</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'promotions' && (
          <div className="section-card">
            <div className="section-header">
              <h2 className="section-title">Sponsored Search Ad Campaigns (Promoted Listings)</h2>
            </div>
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Campaign ID</th>
                    <th>Provider</th>
                    <th>Category</th>
                    <th>CPC Bid</th>
                    <th>Daily Budget</th>
                    <th>Spent Today</th>
                    <th>Clicks</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.map((camp) => (
                    <tr key={camp.id}>
                      <td><code>{camp.id}</code></td>
                      <td><strong>{camp.providerName}</strong></td>
                      <td>{camp.categorySlug}</td>
                      <td>{fmt(camp.bidCpcCents)}</td>
                      <td>{fmt(camp.dailyBudgetCents)}</td>
                      <td>{fmt(camp.spentTodayCents)}</td>
                      <td>{camp.clicksCount}</td>
                      <td>
                        <span className={`badge ${camp.status === 'ACTIVE' ? 'badge-success' : 'badge-pending'}`}>
                          {camp.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'business' && (
          <div className="section-card">
            <div className="section-header">
              <h2 className="section-title">Corporate Accounts &amp; Consolidated Invoicing</h2>
            </div>
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Company Name</th>
                    <th>Billing Email</th>
                    <th>Team Members</th>
                    <th>Recurring Templates</th>
                    <th>Invoices</th>
                  </tr>
                </thead>
                <tbody>
                  {businessAccounts.map((b) => (
                    <tr key={b.id}>
                      <td><strong>{b.companyName}</strong></td>
                      <td>{b.billingEmail}</td>
                      <td>{b.members?.length || 0} members</td>
                      <td>{b.recurringTemplatesCount || 0} routines</td>
                      <td>
                        {b.invoices?.length > 0
                          ? b.invoices.map((inv: any) => `${fmt(inv.totalAmountCents)} (${inv.status})`).join(', ')
                          : 'No invoices yet'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'insurance' && (
          <div className="section-card">
            <div className="section-header">
              <h2 className="section-title">Radius Shield Damage Protection Claims Queue</h2>
            </div>
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Claim ID</th>
                    <th>Booking</th>
                    <th>Requested</th>
                    <th>Approved</th>
                    <th>Description</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {insuranceClaims.map((claim) => (
                    <tr key={claim.id}>
                      <td><code>{claim.id}</code></td>
                      <td><code>{claim.bookingId}</code></td>
                      <td>{fmt(claim.amountRequestedCents)}</td>
                      <td>{claim.amountApprovedCents ? fmt(claim.amountApprovedCents) : '—'}</td>
                      <td>{claim.description}</td>
                      <td>
                        <span className={`badge ${claim.status === 'APPROVED' ? 'badge-success' : claim.status === 'REJECTED' ? 'badge-danger' : 'badge-pending'}`}>
                          {claim.status}
                        </span>
                      </td>
                      <td>
                        {claim.status === 'SUBMITTED' || claim.status === 'UNDER_REVIEW' ? (
                          <div className="btn-group">
                            <button className="btn btn-approve" onClick={() => handleResolveClaim(claim.id, 'APPROVED', claim.amountRequestedCents)}>
                              Approve
                            </button>
                            <button className="btn btn-reject" onClick={() => handleResolveClaim(claim.id, 'REJECTED', 0)}>
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Resolved</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'verifications' && (
          <div className="section-card">
            <div className="section-header">
              <h2 className="section-title">Professional Verification Queue</h2>
            </div>
            {verifications.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                All pending providers have been reviewed.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Professional</th>
                      <th>Category &amp; Bio</th>
                      <th>Licenses</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {verifications.map((v) => (
                      <tr key={v.provider.id}>
                        <td>
                          <strong>{v.provider.user?.name || v.provider.userId}</strong>
                          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{v.provider.user?.email}</div>
                        </td>
                        <td>
                          <span className="badge badge-info">{v.provider.categories?.[0]}</span>
                          <div style={{ fontSize: '0.85rem', marginTop: '4px' }}>{v.provider.bio}</div>
                        </td>
                        <td>
                          {(v.licenseUrls || []).map((lic: any) => (
                            <div key={lic.licenseNumber}>
                              <a href={lic.signedDownloadUrl} target="_blank" rel="noreferrer" className="link-doc">
                                📄 {lic.licenseNumber}
                              </a>
                            </div>
                          ))}
                        </td>
                        <td>
                          <div className="btn-group">
                            <button className="btn btn-approve" onClick={() => handleApproveProvider(v.provider.id)}>
                              Approve
                            </button>
                            <button className="btn btn-reject" onClick={() => handleRejectProvider(v.provider.id)}>
                              Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'disputes' && (
          <div className="section-card">
            <div className="section-header">
              <h2 className="section-title">Disputes Resolution (48h SLA)</h2>
            </div>
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Dispute &amp; SLA</th>
                    <th>Reason</th>
                    <th>Financials</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {disputes.map((item) => (
                    <tr key={item.dispute.id}>
                      <td>
                        <code>{item.dispute.id}</code>
                        <div>
                          {item.dispute.isSlaBreached ? (
                            <span className="badge badge-danger">SLA BREACHED</span>
                          ) : (
                            <span className="badge badge-pending">{item.dispute.hoursRemaining}h left</span>
                          )}
                        </div>
                      </td>
                      <td><span className="badge badge-info">{item.dispute.reason}</span></td>
                      <td>
                        <div>Gross: {fmt(item.payment?.grossAmount)}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          Pro Payout: {fmt(item.payment?.providerPayoutAmount)}
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${item.dispute.status === 'OPEN' ? 'badge-pending' : 'badge-success'}`}>
                          {item.dispute.status}
                        </span>
                      </td>
                      <td>
                        {item.dispute.status === 'OPEN' ? (
                          <div className="btn-group">
                            <button className="btn btn-approve" onClick={() => handleResolveDispute(item.dispute.id, 'RESOLVED_RELEASED')}>
                              Release Payout
                            </button>
                            <button className="btn btn-reject" onClick={() => handleResolveDispute(item.dispute.id, 'RESOLVED_REFUNDED')}>
                              Refund Customer
                            </button>
                          </div>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{item.dispute.resolution || 'Resolved'}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'subscriptions' && (
          <div className="section-card">
            <div className="section-header">
              <h2 className="section-title">Live Stripe Subscriptions &amp; MRR</h2>
            </div>
            <div style={{ padding: '1.5rem', lineHeight: '1.8' }}>
              <p><strong>Radius Plus Memberships:</strong> {subscriptionsData.summary?.activeRadiusPlus || 0} active ({fmt((subscriptionsData.summary?.activeRadiusPlus || 0) * 1999)} MRR)</p>
              <p><strong>Pro Plus Subscriptions:</strong> {subscriptionsData.summary?.activeProPlus || 0} active ({fmt((subscriptionsData.summary?.activeProPlus || 0) * 4900)} MRR)</p>
              <p><strong>Total Monthly Recurring Revenue:</strong> <strong>{fmt(subscriptionsData.summary?.mrrCents || 0)}</strong></p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
