import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { exportToCsv, fmtDate, fmtMoney } from './helpers';

export function OverviewView({
  reconciliation,
  funnel,
  liquidity,
  stats,
  citiesCount,
  openDisputesCount,
  breachedDisputesCount,
  pendingVerificationsCount,
  pendingClaimsCount,
  flaggedReviewsCount,
  onNavigate,
}: {
  reconciliation: any;
  funnel: any;
  liquidity: any[];
  stats: any;
  citiesCount: number;
  openDisputesCount: number;
  breachedDisputesCount: number;
  pendingVerificationsCount: number;
  pendingClaimsCount: number;
  flaggedReviewsCount: number;
  onNavigate: (tab: string) => void;
}) {
  return (
    <>
      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Gross Market Volume</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>
            {fmtMoney(reconciliation?.grossVolumeCents)}
          </div>
          <div className="stat-sub">
            {reconciliation?.isReconciled ? '✓ Reconciled to the cent' : '⚠ Check reconciliation'}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Net Platform Take ({reconciliation?.takeRatePercent ?? 0}%)</div>
          <div className="stat-value" style={{ color: 'var(--primary)' }}>
            {fmtMoney(reconciliation?.netPlatformRevenueCents)}
          </div>
          <div className="stat-sub">Fees + Commissions + Ads + Shield</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Users &amp; Providers</div>
          <div className="stat-value">
            {stats?.totalUsersCount ?? 0} / {stats?.totalProvidersCount ?? 0}
          </div>
          <div className="stat-sub">
            {stats?.suspendedUsersCount ?? 0} suspended • {citiesCount} active metros
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Bookings</div>
          <div className="stat-value">{stats?.totalBookingsCount ?? 0}</div>
          <div className="stat-sub">{stats?.totalCategoriesCount ?? 0} service categories live</div>
        </div>
      </section>

      <div className="section-card">
        <div className="section-header">
          <h3 className="section-title">Action Center — Queues Requiring Attention</h3>
          <span className="badge badge-info">Live Operations</span>
        </div>
        <div className="section-body">
          <div className="alert-grid">
            <div className="alert-tile" onClick={() => onNavigate('verifications')}>
              <div>
                <div style={{ fontWeight: 600 }}>Pro Verifications</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Licenses awaiting approval</div>
              </div>
              <span className={`badge ${pendingVerificationsCount > 0 ? 'badge-warning' : 'badge-success'}`}>
                {pendingVerificationsCount} Pending
              </span>
            </div>

            <div className="alert-tile" onClick={() => onNavigate('disputes')}>
              <div>
                <div style={{ fontWeight: 600 }}>Disputes &amp; 48h SLA</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {breachedDisputesCount > 0 ? `${breachedDisputesCount} SLA breached!` : 'Escrow arbitration queue'}
                </div>
              </div>
              <span className={`badge ${breachedDisputesCount > 0 ? 'badge-danger' : openDisputesCount > 0 ? 'badge-warning' : 'badge-success'}`}>
                {openDisputesCount} Open
              </span>
            </div>

            <div className="alert-tile" onClick={() => onNavigate('insurance')}>
              <div>
                <div style={{ fontWeight: 600 }}>Radius Shield Claims</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Damage protection reviews</div>
              </div>
              <span className={`badge ${pendingClaimsCount > 0 ? 'badge-warning' : 'badge-success'}`}>
                {pendingClaimsCount} Open
              </span>
            </div>

            <div className="alert-tile" onClick={() => onNavigate('reviews')}>
              <div>
                <div style={{ fontWeight: 600 }}>Flagged Spam Reviews</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Anti-collusion moderation</div>
              </div>
              <span className={`badge ${flaggedReviewsCount > 0 ? 'badge-danger' : 'badge-success'}`}>
                {flaggedReviewsCount} Flagged
              </span>
            </div>
          </div>
        </div>
      </div>

      {funnel && (
        <div className="section-card">
          <div className="section-header">
            <h3 className="section-title">Marketplace Conversion Funnel</h3>
          </div>
          <div className="section-body">
            <div className="funnel-row">
              <div className="funnel-step">
                <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{funnel.requests}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Requests</div>
              </div>
              <span style={{ color: 'var(--text-muted)' }}>➔</span>
              <div className="funnel-step">
                <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                  {funnel.matches} <span style={{ fontSize: '0.8rem', color: 'var(--primary)' }}>({funnel.matchRatePercent}%)</span>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Matches</div>
              </div>
              <span style={{ color: 'var(--text-muted)' }}>➔</span>
              <div className="funnel-step">
                <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                  {funnel.bookings} <span style={{ fontSize: '0.8rem', color: 'var(--primary)' }}>({funnel.bookingConversionPercent}%)</span>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Bookings</div>
              </div>
              <span style={{ color: 'var(--text-muted)' }}>➔</span>
              <div className="funnel-step">
                <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--success)' }}>
                  {funnel.completions} <span style={{ fontSize: '0.8rem' }}>({funnel.completionRatePercent}%)</span>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Completions</div>
              </div>
              <span style={{ color: 'var(--text-muted)' }}>➔</span>
              <div className="funnel-step">
                <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--warning)' }}>{funnel.repeatBookings}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Repeat Bookings</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {liquidity && liquidity.length > 0 && (
        <div className="section-card">
          <div className="section-header">
            <h3 className="section-title">Geographic Supply Liquidity by Metro</h3>
          </div>
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Metro</th>
                  <th>Zone</th>
                  <th>Requests</th>
                  <th>Match Rate</th>
                  <th>Avg Response</th>
                  <th>Active Verified Pros</th>
                </tr>
              </thead>
              <tbody>
                {liquidity.map((z, idx) => (
                  <tr key={`${z.citySlug}-${idx}`}>
                    <td><strong>{z.citySlug}</strong></td>
                    <td>{z.zoneLabel}</td>
                    <td>{z.requestCount}</td>
                    <td>
                      <span className={`badge ${z.matchRatePercent >= 80 ? 'badge-success' : 'badge-warning'}`}>
                        {z.matchRatePercent}%
                      </span>
                    </td>
                    <td>{z.avgResponseTimeMinutes} min</td>
                    <td>{z.activeProsCount} pros</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

export function FinancialsView({
  reconciliation,
  payments,
}: {
  reconciliation: any;
  payments: any[];
}) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const filtered = payments.filter((p) => statusFilter === 'ALL' || p.status === statusFilter);

  return (
    <>
      {reconciliation && (
        <div className="section-card">
          <div className="section-header">
            <h3 className="section-title">Cent-to-Cent Financial Reconciliation</h3>
            <span className={`badge ${reconciliation.isReconciled ? 'badge-success' : 'badge-danger'}`}>
              {reconciliation.isReconciled ? '✓ 100% RECONCILED TO THE CENT' : '⚠ DISCREPANCY DETECTED'}
            </span>
          </div>
          <div className="section-body">
            <div className="stats-grid" style={{ marginBottom: 0 }}>
              <div className="stat-card">
                <div className="stat-label">Agreed Services (GMV)</div>
                <div className="stat-value">{fmtMoney(reconciliation.agreedServicesCents)}</div>
                <div className="stat-sub">{reconciliation.agreedServicesCents} cents</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Provider Payouts</div>
                <div className="stat-value">{fmtMoney(reconciliation.providerPayoutsCents)}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Requester Fees</div>
                <div className="stat-value" style={{ color: 'var(--primary)' }}>+{fmtMoney(reconciliation.requesterFeesCents)}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Provider Commissions</div>
                <div className="stat-value" style={{ color: 'var(--primary)' }}>+{fmtMoney(reconciliation.providerCommissionsCents)}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">City Tax Collected</div>
                <div className="stat-value">+{fmtMoney(reconciliation.taxCollectedCents)}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Shield + Promoted Ads</div>
                <div className="stat-value" style={{ color: 'var(--primary)' }}>
                  +{fmtMoney((reconciliation.insuranceFeesCents || 0) + (reconciliation.promotedAdSpendCents || 0))}
                </div>
                <div className="stat-sub">
                  Shield: {fmtMoney(reconciliation.insuranceFeesCents)} • Ads: {fmtMoney(reconciliation.promotedAdSpendCents)}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="section-card">
        <div className="section-header">
          <h3 className="section-title">Payments &amp; Escrow Ledger ({filtered.length})</h3>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => exportToCsv('radius-payments-ledger.csv', filtered)}
            disabled={filtered.length === 0}
          >
            <Download size={14} /> Export CSV
          </button>
        </div>
        <div className="toolbar">
          <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Payment Statuses</option>
            <option value="HELD">HELD (Escrow)</option>
            <option value="RELEASED">RELEASED</option>
            <option value="DISPUTED">DISPUTED (Frozen)</option>
            <option value="REFUNDED">REFUNDED</option>
            <option value="PENDING">PENDING</option>
          </select>
        </div>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Payment / Booking</th>
                <th>Customer ➔ Pro</th>
                <th>Gross Charged</th>
                <th>Platform Take</th>
                <th>Tax / Shield</th>
                <th>Pro Payout</th>
                <th>Status</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td>
                    <code>{p.id}</code>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Booking: {p.bookingId}</div>
                  </td>
                  <td>
                    <div>{p.requesterName}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>➔ {p.providerName}</div>
                  </td>
                  <td><strong>{fmtMoney(p.grossAmount, p.currency)}</strong></td>
                  <td style={{ color: 'var(--primary)' }}>
                    {fmtMoney((p.requesterFee || 0) + (p.providerCommission || 0), p.currency)}
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Tax: {fmtMoney(p.taxAmount, p.currency)}<br />
                    Shield: {fmtMoney(p.insuranceFee, p.currency)}
                  </td>
                  <td style={{ color: 'var(--success)', fontWeight: 600 }}>
                    {fmtMoney(p.providerPayoutAmount, p.currency)}
                  </td>
                  <td>
                    <span className={`badge ${p.status === 'RELEASED' ? 'badge-success' : p.status === 'DISPUTED' ? 'badge-danger' : p.status === 'REFUNDED' ? 'badge-neutral' : 'badge-warning'}`}>
                      {p.status}
                    </span>
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{fmtDate(p.createdAt)}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="empty-state">No payments match the selected filter.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
