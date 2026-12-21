import React, { useState } from 'react';
import { AdminApi } from '../api';
import { fmtDate, fmtMoney } from './helpers';

export function UsersView({
  users,
  onRefresh,
  showToast,
}: {
  users: any[];
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRole, setNewRole] = useState('REQUESTER');

  const filtered = users.filter((u) => {
    if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
    if (statusFilter !== 'ALL' && (u.status || 'ACTIVE') !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!`${u.name} ${u.email} ${u.phone} ${u.id}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await AdminApi.createUser({ name: newName, email: newEmail, phone: newPhone, role: newRole });
      setNewName('');
      setNewEmail('');
      setNewPhone('');
      setShowCreate(false);
      showToast(`Created ${newRole} account for ${newEmail}`);
      await onRefresh();
    } catch (err: any) {
      showToast(`Create user failed: ${err.message}`);
    }
  };

  const handleRoleChange = async (userId: string, role: string) => {
    try {
      await AdminApi.updateUser(userId, { role });
      showToast(`Updated user role to ${role}`);
      await onRefresh();
    } catch (err: any) {
      showToast(`Role update failed: ${err.message}`);
    }
  };

  const handleToggleSuspend = async (user: any) => {
    const isSuspended = user.status === 'SUSPENDED';
    const reason = isSuspended ? undefined : window.prompt('Reason for suspending this account:', 'Policy violation') || 'Suspended by admin';
    try {
      await AdminApi.updateUser(user.id, {
        status: isSuspended ? 'ACTIVE' : 'SUSPENDED',
        suspendedReason: reason,
      });
      showToast(isSuspended ? `Reactivated ${user.name}` : `Suspended ${user.name}`);
      await onRefresh();
    } catch (err: any) {
      showToast(`Action failed: ${err.message}`);
    }
  };

  return (
    <div className="section-card">
      <div className="section-header">
        <h3 className="section-title">Users &amp; Accounts Directory ({filtered.length})</h3>
        <button className="btn btn-primary btn-sm" onClick={() => setShowCreate(!showCreate)}>
          {showCreate ? 'Close Form' : '+ Create User / Admin'}
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="toolbar" style={{ borderBottom: '1px solid var(--border)' }}>
          <input className="input" placeholder="Full Name" value={newName} onChange={(e) => setNewName(e.target.value)} required />
          <input className="input" type="email" placeholder="Email Address" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required />
          <input className="input" placeholder="Phone (+1...)" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} />
          <select className="select" value={newRole} onChange={(e) => setNewRole(e.target.value)}>
            <option value="REQUESTER">REQUESTER</option>
            <option value="PROVIDER">PROVIDER</option>
            <option value="ADMIN">ADMIN</option>
          </select>
          <button type="submit" className="btn btn-approve btn-sm">Create Account</button>
        </form>
      )}

      <div className="toolbar">
        <input
          className="input"
          style={{ minWidth: 240 }}
          placeholder="Search name, email, phone, ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="select" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
          <option value="ALL">All Roles</option>
          <option value="REQUESTER">Requesters</option>
          <option value="PROVIDER">Providers</option>
          <option value="ADMIN">Admins</option>
        </select>
        <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>

      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Contact</th>
              <th>Role</th>
              <th>Plan / Activity</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr key={u.id}>
                <td>
                  <strong>{u.name}</strong>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}><code>{u.id}</code></div>
                </td>
                <td>
                  <div>{u.email}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{u.phone || '—'}</div>
                </td>
                <td>
                  <select
                    className="select"
                    style={{ padding: '0.25rem 0.45rem', fontSize: '0.78rem' }}
                    value={u.role}
                    onChange={(e) => handleRoleChange(u.id, e.target.value)}
                  >
                    <option value="REQUESTER">REQUESTER</option>
                    <option value="PROVIDER">PROVIDER</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </td>
                <td>
                  {u.subscriptionPlanActive ? (
                    <span className="badge badge-purple">{u.subscriptionPlanActive}</span>
                  ) : (
                    <span className="badge badge-neutral">Standard</span>
                  )}
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 3 }}>
                    {u.bookingsCount} bookings • Joined {fmtDate(u.createdAt)}
                  </div>
                </td>
                <td>
                  <span className={`badge ${u.status === 'SUSPENDED' ? 'badge-danger' : 'badge-success'}`}>
                    {u.status || 'ACTIVE'}
                  </span>
                  {u.suspendedReason && (
                    <div style={{ fontSize: '0.74rem', color: '#fca5a5', marginTop: 2 }}>{u.suspendedReason}</div>
                  )}
                </td>
                <td>
                  <button
                    className={`btn btn-sm ${u.status === 'SUSPENDED' ? 'btn-approve' : 'btn-reject'}`}
                    onClick={() => handleToggleSuspend(u)}
                  >
                    {u.status === 'SUSPENDED' ? 'Reactivate' : 'Suspend'}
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

export function ProvidersView({
  providers,
  onRefresh,
  showToast,
}: {
  providers: any[];
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const filtered = providers.filter((p) => {
    if (statusFilter === 'SUSPENDED' && !p.isSuspended) return false;
    if (statusFilter !== 'ALL' && statusFilter !== 'SUSPENDED' && p.verificationStatus !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!`${p.user?.name || ''} ${p.user?.email || ''} ${p.categories?.join(' ')} ${p.id}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const handleAction = async (fn: () => Promise<any>, msg: string) => {
    try {
      await fn();
      showToast(msg);
      await onRefresh();
    } catch (err: any) {
      showToast(`Action failed: ${err.message}`);
    }
  };

  return (
    <div className="section-card">
      <div className="section-header">
        <h3 className="section-title">Service Providers Directory ({filtered.length})</h3>
      </div>
      <div className="toolbar">
        <input
          className="input"
          style={{ minWidth: 240 }}
          placeholder="Search provider name, trade, ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">All Providers</option>
          <option value="VERIFIED">Verified</option>
          <option value="PENDING">Pending</option>
          <option value="REJECTED">Rejected</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Provider</th>
              <th>Trades &amp; Radius</th>
              <th>Performance</th>
              <th>Credits &amp; Tier</th>
              <th>Status</th>
              <th>Controls</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>{p.user?.name || p.userId}</strong>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{p.user?.email}</div>
                  <code>{p.id}</code>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 4 }}>
                    {(p.categories || []).map((c: string) => (
                      <span key={c} className="badge badge-info">{c}</span>
                    ))}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Radius: {p.serviceRadiusKm} km • {p.availabilityStatus || 'AVAILABLE_NOW'}
                  </div>
                </td>
                <td>
                  <div>⭐ {(p.ratingAvg || 0).toFixed(1)} ({p.ratingCount || 0} reviews)</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {p.completedCount}/{p.bookingsCount} jobs completed
                  </div>
                </td>
                <td>
                  <div><strong>{p.leadCreditsBalance || 0}</strong> credits</div>
                  <div style={{ display: 'flex', gap: 4, marginTop: 3 }}>
                    <span className="badge badge-purple">{p.subscriptionPlan || 'PRO_BASIC'}</span>
                    {p.isFeatured && <span className="badge badge-warning">FEATURED</span>}
                  </div>
                </td>
                <td>
                  <span className={`badge ${p.isSuspended ? 'badge-danger' : p.verificationStatus === 'VERIFIED' ? 'badge-success' : p.verificationStatus === 'PENDING' ? 'badge-warning' : 'badge-danger'}`}>
                    {p.isSuspended ? 'SUSPENDED' : p.verificationStatus}
                  </span>
                </td>
                <td>
                  <div className="btn-group">
                    {p.verificationStatus !== 'VERIFIED' && (
                      <button
                        className="btn btn-approve btn-sm"
                        onClick={() => handleAction(() => AdminApi.approveProvider(p.id), `Verified ${p.user?.name || p.id}`)}
                      >
                        Verify
                      </button>
                    )}
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        handleAction(
                          () => AdminApi.updateProvider(p.id, { isFeatured: !p.isFeatured }),
                          `${p.isFeatured ? 'Removed featured badge from' : 'Featured'} ${p.user?.name || p.id}`
                        )
                      }
                    >
                      {p.isFeatured ? 'Unfeature' : 'Feature'}
                    </button>
                    <button
                      className={`btn btn-sm ${p.isSuspended ? 'btn-approve' : 'btn-reject'}`}
                      onClick={() =>
                        handleAction(
                          () =>
                            AdminApi.updateProvider(p.id, {
                              isSuspended: !p.isSuspended,
                              suspensionReason: !p.isSuspended ? 'Suspended from search by admin' : undefined,
                            }),
                          p.isSuspended ? `Reinstated ${p.user?.name}` : `Suspended ${p.user?.name}`
                        )
                      }
                    >
                      {p.isSuspended ? 'Reinstate' : 'Suspend'}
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

export function BookingsView({
  bookings,
  onRefresh,
  showToast,
}: {
  bookings: any[];
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const filtered = bookings.filter((b) => statusFilter === 'ALL' || b.status === statusFilter);

  const handleTransition = async (bookingId: string, targetStatus: string) => {
    const reason = window.prompt(`Admin note for transitioning ${bookingId} to ${targetStatus}:`, 'Admin operational intervention');
    if (reason === null) return;
    try {
      await AdminApi.transitionBooking(bookingId, targetStatus, reason);
      showToast(`Booking ${bookingId} transitioned to ${targetStatus}`);
      await onRefresh();
    } catch (err: any) {
      showToast(`Transition failed: ${err.message}`);
    }
  };

  return (
    <div className="section-card">
      <div className="section-header">
        <h3 className="section-title">Live Jobs &amp; Bookings Operations Desk ({filtered.length})</h3>
      </div>
      <div className="toolbar">
        <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">All Booking Statuses</option>
          <option value="BOOKED">BOOKED</option>
          <option value="IN_PROGRESS">IN_PROGRESS</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="PAID_OUT">PAID_OUT</option>
          <option value="DISPUTED">DISPUTED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
      </div>
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Booking &amp; Job</th>
              <th>Customer ➔ Pro</th>
              <th>City / Category</th>
              <th>Amount &amp; Escrow</th>
              <th>Status</th>
              <th>Admin Overrides</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((b) => (
              <tr key={b.id}>
                <td>
                  <code>{b.id}</code>
                  <div style={{ fontSize: '0.8rem', marginTop: 3, maxWidth: 240 }}>{b.description || 'Direct booking'}</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{fmtDate(b.createdAt)}</div>
                </td>
                <td>
                  <div>{b.requesterName}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>➔ {b.providerName}</div>
                </td>
                <td>
                  <span className="badge badge-info">{b.categoryId}</span>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 3 }}>{b.citySlug}</div>
                </td>
                <td>
                  <strong>{fmtMoney(b.agreedAmount, b.currency)}</strong>
                  {b.payment && (
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      Escrow: {b.payment.status} ({fmtMoney(b.payment.grossAmount, b.currency)})
                    </div>
                  )}
                </td>
                <td>
                  <span className={`badge ${b.status === 'PAID_OUT' ? 'badge-success' : b.status === 'DISPUTED' ? 'badge-danger' : b.status === 'CANCELLED' ? 'badge-neutral' : 'badge-warning'}`}>
                    {b.status}
                  </span>
                </td>
                <td>
                  <div className="btn-group">
                    {b.status === 'COMPLETED' && (
                      <button className="btn btn-approve btn-sm" onClick={() => handleTransition(b.id, 'PAID_OUT')}>
                        Release Payout
                      </button>
                    )}
                    {(b.status === 'BOOKED' || b.status === 'IN_PROGRESS') && (
                      <button className="btn btn-reject btn-sm" onClick={() => handleTransition(b.id, 'CANCELLED')}>
                        Force Cancel
                      </button>
                    )}
                    {(b.status === 'PAID_OUT' || b.status === 'CANCELLED' || b.status === 'DISPUTED') && (
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {b.status === 'DISPUTED' ? 'Resolve in Disputes tab' : 'Terminal state'}
                      </span>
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

export function CategoriesView({
  categories,
  onRefresh,
  showToast,
}: {
  categories: any[];
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}) {
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [requiresLicense, setRequiresLicense] = useState(false);
  const [isUrgentEligible, setIsUrgentEligible] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await AdminApi.createCategory({ slug, name, description, requiresLicense, isUrgentEligible });
      setSlug('');
      setName('');
      setDescription('');
      setRequiresLicense(false);
      setIsUrgentEligible(false);
      showToast(`Service category "${name}" created.`);
      await onRefresh();
    } catch (err: any) {
      showToast(`Create category failed: ${err.message}`);
    }
  };

  const handleToggle = async (cat: any, field: 'requiresLicense' | 'isUrgentEligible') => {
    try {
      await AdminApi.updateCategory(cat.slug, { [field]: !cat[field] });
      showToast(`Updated ${cat.name}`);
      await onRefresh();
    } catch (err: any) {
      showToast(`Update failed: ${err.message}`);
    }
  };

  const handleDelete = async (cat: any) => {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    try {
      await AdminApi.deleteCategory(cat.slug);
      showToast(`Deleted category "${cat.name}"`);
      await onRefresh();
    } catch (err: any) {
      showToast(`Delete failed: ${err.message}`);
    }
  };

  return (
    <div className="section-card">
      <div className="section-header">
        <h3 className="section-title">Service Categories Catalog ({categories.length})</h3>
      </div>
      <form onSubmit={handleCreate} className="toolbar">
        <input className="input" placeholder="Slug (e.g. hvac)" value={slug} onChange={(e) => setSlug(e.target.value)} required style={{ width: 140 }} />
        <input className="input" placeholder="Category Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <input className="input" placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} style={{ flex: 1, minWidth: 180 }} />
        <label style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 5 }}>
          <input type="checkbox" checked={requiresLicense} onChange={(e) => setRequiresLicense(e.target.checked)} /> Licensed
        </label>
        <label style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 5 }}>
          <input type="checkbox" checked={isUrgentEligible} onChange={(e) => setIsUrgentEligible(e.target.checked)} /> Urgent Eligible
        </label>
        <button type="submit" className="btn btn-approve btn-sm">+ Add Category</button>
      </form>
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Category</th>
              <th>Description</th>
              <th>License Required</th>
              <th>Urgent Dispatch</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((cat) => (
              <tr key={cat.slug}>
                <td>
                  <strong>{cat.name}</strong>
                  <div><code>{cat.slug}</code></div>
                </td>
                <td style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', maxWidth: 340 }}>
                  {cat.description || '—'}
                </td>
                <td>
                  <button
                    className={`btn btn-sm ${cat.requiresLicense ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => handleToggle(cat, 'requiresLicense')}
                  >
                    {cat.requiresLicense ? '✓ Required' : 'Optional'}
                  </button>
                </td>
                <td>
                  <button
                    className={`btn btn-sm ${cat.isUrgentEligible ? 'btn-approve' : 'btn-ghost'}`}
                    onClick={() => handleToggle(cat, 'isUrgentEligible')}
                  >
                    {cat.isUrgentEligible ? '⚡ Eligible' : 'Standard'}
                  </button>
                </td>
                <td>
                  <button className="btn btn-reject btn-sm" onClick={() => handleDelete(cat)}>
                    Delete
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
