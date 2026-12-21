import React, { useState } from 'react';
import { AdminApi } from '../api';
import { ActionModal } from '../components/ActionModal';
import { fmtDate, fmtMoney } from './helpers';

export function VerificationsView({
  verifications,
  onRefresh,
  showToast,
}: {
  verifications: any[];
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  const [rejectTarget, setRejectTarget] = useState<string | null>(null);

  const handleApprove = async (providerId: string) => {
    try {
      await AdminApi.approveProvider(providerId);
      showToast(`Provider ${providerId} approved and verified.`);
      await onRefresh();
    } catch (err: any) {
      showToast(`Approve failed: ${err.message}`);
    }
  };

  const handleRejectConfirm = async (values: Record<string, string>) => {
    if (!rejectTarget) return;
    try {
      await AdminApi.rejectProvider(rejectTarget, values.reason || 'License documentation could not be verified');
      showToast(`Provider ${rejectTarget} rejected.`);
      setRejectTarget(null);
      await onRefresh();
    } catch (err: any) {
      showToast(`Reject failed: ${err.message}`);
    }
  };

  return (
    <div className="section-card">
      <div className="section-header">
        <h3 className="section-title">Professional Verification Queue ({verifications.length})</h3>
      </div>
      {verifications.length === 0 ? (
        <div className="empty-state">All pending service professionals have been reviewed.</div>
      ) : (
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Professional</th>
                <th>Category &amp; Bio</th>
                <th>Submitted Licenses</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {verifications.map((v) => (
                <tr key={v.provider.id}>
                  <td>
                    <strong>{v.provider.user?.name || v.provider.userId}</strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{v.provider.user?.email}</div>
                    <code>{v.provider.id}</code>
                  </td>
                  <td style={{ maxWidth: 340 }}>
                    <span className="badge badge-info">{v.provider.categories?.join(', ') || 'general'}</span>
                    <div style={{ fontSize: '0.82rem', marginTop: 4, color: 'var(--text-secondary)' }}>{v.provider.bio}</div>
                  </td>
                  <td>
                    {(v.licenseUrls || []).length === 0 ? (
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>No documents uploaded</span>
                    ) : (
                      (v.licenseUrls || []).map((lic: any) => (
                        <div key={lic.licenseNumber} style={{ marginBottom: 4 }}>
                          <a href={lic.signedDownloadUrl} target="_blank" rel="noreferrer" className="link-doc">
                            📄 {lic.licenseNumber} ({lic.categorySlug})
                          </a>
                        </div>
                      ))
                    )}
                  </td>
                  <td>
                    <div className="btn-group">
                      <button className="btn btn-approve btn-sm" onClick={() => handleApprove(v.provider.id)}>
                        Approve
                      </button>
                      <button className="btn btn-reject btn-sm" onClick={() => setRejectTarget(v.provider.id)}>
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
      <ActionModal
        open={Boolean(rejectTarget)}
        title="Reject Provider Verification"
        description={`Provide a compliance rejection reason for provider ${rejectTarget}.`}
        confirmLabel="Reject Provider"
        confirmVariant="reject"
        fields={[
          {
            key: 'reason',
            label: 'Rejection Reason',
            type: 'textarea',
            defaultValue: 'License documentation expired or unreadable',
          },
        ]}
        onCancel={() => setRejectTarget(null)}
        onConfirm={handleRejectConfirm}
      />
    </div>
  );
}

export function DisputesView({
  disputes,
  onRefresh,
  showToast,
}: {
  disputes: any[];
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  const [filter, setFilter] = useState('ALL');
  const filtered = disputes.filter((d) => filter === 'ALL' || d.dispute?.status === filter);

  const handleResolve = async (disputeId: string, resolution: 'RESOLVED_RELEASED' | 'RESOLVED_REFUNDED') => {
    const notes = window.prompt(
      `Enter resolution notes for ${resolution}:`,
      resolution === 'RESOLVED_RELEASED'
        ? 'Evidence verified work was completed per agreement; releasing escrow payout.'
        : 'Evidence supports customer claim; issuing full escrow refund.'
    );
    if (!notes) return;
    try {
      await AdminApi.resolveDispute(disputeId, resolution, notes);
      showToast(`Dispute ${disputeId} resolved: ${resolution}`);
      await onRefresh();
    } catch (err: any) {
      showToast(`Dispute resolution failed: ${err.message}`);
    }
  };

  return (
    <div className="section-card">
      <div className="section-header">
        <h3 className="section-title">Disputes &amp; 48-Hour SLA Arbitration ({filtered.length})</h3>
      </div>
      <div className="toolbar">
        <select className="select" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="ALL">All Disputes</option>
          <option value="OPEN">Open Only</option>
          <option value="RESOLVED_RELEASED">Resolved (Released)</option>
          <option value="RESOLVED_REFUNDED">Resolved (Refunded)</option>
        </select>
      </div>
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Dispute &amp; SLA</th>
              <th>Reason &amp; Evidence</th>
              <th>Financials</th>
              <th>Status</th>
              <th>Resolution</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => (
              <tr key={item.dispute.id}>
                <td>
                  <code>{item.dispute.id}</code>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '3px 0' }}>
                    Booking: {item.dispute.bookingId}
                  </div>
                  {item.dispute.status === 'OPEN' && (
                    item.dispute.isSlaBreached ? (
                      <span className="badge badge-danger">SLA BREACHED</span>
                    ) : (
                      <span className="badge badge-warning">{item.dispute.hoursRemaining}h remaining</span>
                    )
                  )}
                </td>
                <td style={{ maxWidth: 280 }}>
                  <span className="badge badge-info">{item.dispute.reason}</span>
                  {(item.dispute.evidence || []).map((ev: any) => (
                    <div key={ev.id} style={{ fontSize: '0.78rem', marginTop: 4 }}>
                      <a href={ev.fileUrl} target="_blank" rel="noreferrer" className="link-doc">
                        📎 {ev.description || ev.fileKey}
                      </a>
                    </div>
                  ))}
                </td>
                <td>
                  <div>Gross: <strong>{fmtMoney(item.payment?.grossAmount)}</strong></div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Pro Payout: {fmtMoney(item.payment?.providerPayoutAmount)}
                  </div>
                </td>
                <td>
                  <span className={`badge ${item.dispute.status === 'OPEN' ? 'badge-warning' : 'badge-success'}`}>
                    {item.dispute.status}
                  </span>
                </td>
                <td>
                  {item.dispute.status === 'OPEN' ? (
                    <div className="btn-group">
                      <button className="btn btn-approve btn-sm" onClick={() => handleResolve(item.dispute.id, 'RESOLVED_RELEASED')}>
                        Release Payout
                      </button>
                      <button className="btn btn-reject btn-sm" onClick={() => handleResolve(item.dispute.id, 'RESOLVED_REFUNDED')}>
                        Refund Customer
                      </button>
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', maxWidth: 220 }}>
                      {item.dispute.resolution || 'Resolved'}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function InsuranceView({
  claims,
  onRefresh,
  showToast,
}: {
  claims: any[];
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  const handleResolve = async (claim: any, status: 'APPROVED' | 'REJECTED') => {
    let approvedCents: number | undefined;
    if (status === 'APPROVED') {
      const defaultDollars = (claim.amountRequestedCents / 100).toFixed(2);
      const entered = window.prompt('Approved payout amount in USD (supports partial approval):', defaultDollars);
      if (entered === null) return;
      const parsed = Math.round(parseFloat(entered) * 100);
      if (Number.isNaN(parsed) || parsed <= 0) {
        showToast('Invalid payout amount');
        return;
      }
      approvedCents = parsed;
    }
    const notes = window.prompt(
      'Adjuster resolution notes:',
      status === 'APPROVED' ? 'Verified photo evidence and repair estimate.' : 'Claim outside policy coverage.'
    );
    if (notes === null) return;
    try {
      await AdminApi.resolveInsuranceClaim(claim.id, status, approvedCents, notes);
      showToast(`Claim ${claim.id} marked ${status}.`);
      await onRefresh();
    } catch (err: any) {
      showToast(`Claim update failed: ${err.message}`);
    }
  };

  return (
    <div className="section-card">
      <div className="section-header">
        <h3 className="section-title">Radius Shield Damage Protection Claims ({claims.length})</h3>
        <span className="badge badge-info">Up to $10,000 Coverage</span>
      </div>
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Claim / Booking</th>
              <th>Requested</th>
              <th>Approved</th>
              <th>Description &amp; Photos</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {claims.map((claim) => (
              <tr key={claim.id}>
                <td>
                  <code>{claim.id}</code>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Booking: {claim.bookingId}</div>
                </td>
                <td><strong>{fmtMoney(claim.amountRequestedCents)}</strong></td>
                <td style={{ color: 'var(--success)', fontWeight: 600 }}>
                  {claim.amountApprovedCents ? fmtMoney(claim.amountApprovedCents) : '—'}
                </td>
                <td style={{ maxWidth: 300 }}>
                  <div>{claim.description}</div>
                  {claim.resolutionNotes && (
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 3 }}>
                      Note: {claim.resolutionNotes}
                    </div>
                  )}
                </td>
                <td>
                  <span className={`badge ${claim.status === 'APPROVED' ? 'badge-success' : claim.status === 'REJECTED' ? 'badge-danger' : 'badge-warning'}`}>
                    {claim.status}
                  </span>
                </td>
                <td>
                  {claim.status === 'SUBMITTED' || claim.status === 'UNDER_REVIEW' ? (
                    <div className="btn-group">
                      <button className="btn btn-approve btn-sm" onClick={() => handleResolve(claim, 'APPROVED')}>
                        Approve / Adjust
                      </button>
                      <button className="btn btn-reject btn-sm" onClick={() => handleResolve(claim, 'REJECTED')}>
                        Reject
                      </button>
                    </div>
                  ) : (
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Resolved {fmtDate(claim.resolvedAt)}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ReviewsView({
  reviews,
  onRefresh,
  showToast,
}: {
  reviews: any[];
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const filtered = onlyFlagged ? reviews.filter((r) => r.isFlaggedSpam) : reviews;

  const handleModerate = async (review: any) => {
    const nextFlag = !review.isFlaggedSpam;
    const reason = nextFlag
      ? window.prompt('Spam / abuse reason:', 'Off-platform solicitation or fake review') || 'Flagged by moderator'
      : undefined;
    try {
      await AdminApi.moderateReview(review.id, nextFlag, reason);
      showToast(nextFlag ? 'Review flagged as spam & excluded from ratings.' : 'Review restored to legitimate ratings.');
      await onRefresh();
    } catch (err: any) {
      showToast(`Moderation failed: ${err.message}`);
    }
  };

  const handleDelete = async (reviewId: string) => {
    if (!window.confirm('Permanently delete this review and recalculate ratings?')) return;
    try {
      await AdminApi.deleteReview(reviewId);
      showToast('Review deleted and ratings recalculated.');
      await onRefresh();
    } catch (err: any) {
      showToast(`Delete failed: ${err.message}`);
    }
  };

  const handleReaggregate = async () => {
    try {
      await AdminApi.runRatingAggregation();
      showToast('Anti-collusion rating aggregation job completed.');
      await onRefresh();
    } catch (err: any) {
      showToast(`Aggregation failed: ${err.message}`);
    }
  };

  return (
    <div className="section-card">
      <div className="section-header">
        <h3 className="section-title">Reviews &amp; Anti-Collusion Moderation ({filtered.length})</h3>
        <div className="btn-group">
          <button className="btn btn-secondary btn-sm" onClick={() => setOnlyFlagged(!onlyFlagged)}>
            {onlyFlagged ? 'Show All Reviews' : 'Filter Flagged Spam Only'}
          </button>
          <button className="btn btn-primary btn-sm" onClick={handleReaggregate}>
            Re-run Anti-Spam Aggregation
          </button>
        </div>
      </div>
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Reviewer ➔ Target</th>
              <th>Rating</th>
              <th>Comment</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.id}>
                <td>
                  <strong>{r.reviewerName}</strong>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>➔ {r.targetName}</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{fmtDate(r.createdAt)}</div>
                </td>
                <td><strong>{'★'.repeat(r.rating)}</strong> ({r.rating}/5)</td>
                <td style={{ maxWidth: 360 }}>
                  <div>{r.comment}</div>
                  {r.spamReason && (
                    <div className="text-danger-note">Reason: {r.spamReason}</div>
                  )}
                </td>
                <td>
                  <span className={`badge ${r.isFlaggedSpam ? 'badge-danger' : 'badge-success'}`}>
                    {r.isFlaggedSpam ? 'FLAGGED SPAM' : 'PUBLISHED'}
                  </span>
                </td>
                <td>
                  <div className="btn-group">
                    <button className="btn btn-secondary btn-sm" onClick={() => handleModerate(r)}>
                      {r.isFlaggedSpam ? 'Unflag' : 'Flag Spam'}
                    </button>
                    <button className="btn btn-reject btn-sm" onClick={() => handleDelete(r.id)}>
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={5} className="empty-state">No reviews found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
