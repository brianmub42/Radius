import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  Bell,
  Briefcase,
  Building2,
  Coins,
  CreditCard,
  DollarSign,
  Globe,
  Grid,
  LayoutDashboard,
  LogOut,
  Megaphone,
  MessageSquareWarning,
  RefreshCw,
  Scale,
  Settings,
  Shield,
  Sparkles,
  Tag,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { AdminApi, getAdminToken, setAdminToken } from './api';
import { FinancialsView, OverviewView } from './views/OverviewView';
import { BookingsView, CategoriesView, ProvidersView, UsersView } from './views/MarketplaceViews';
import { DisputesView, InsuranceView, ReviewsView, VerificationsView } from './views/TrustSafetyViews';
import {
  AdvertsView,
  BusinessAccountsView,
  LeadCreditsView,
  PromotionsView,
  SubscriptionsView,
} from './views/GrowthViews';
import { AuditSystemView, BroadcastsView, CitiesView, SettingsView } from './views/PlatformViews';

type AdminSection =
  | 'overview'
  | 'financials'
  | 'users'
  | 'providers'
  | 'bookings'
  | 'categories'
  | 'verifications'
  | 'disputes'
  | 'insurance'
  | 'reviews'
  | 'promotions'
  | 'adverts'
  | 'subscriptions'
  | 'business'
  | 'credits'
  | 'cities'
  | 'settings'
  | 'broadcasts'
  | 'audit';

const SECTION_TITLES: Record<AdminSection, { title: string; subtitle: string }> = {
  overview: { title: 'Executive Overview', subtitle: 'Live marketplace health, action queues, funnel & supply liquidity' },
  financials: { title: 'Financials & Escrow Ledger', subtitle: 'Cent-to-cent reconciliation, escrow holds, payouts & CSV export' },
  users: { title: 'Users & Customers', subtitle: 'Manage accounts, roles, suspensions & admin onboarding' },
  providers: { title: 'Service Providers Directory', subtitle: 'Manage verified, pending, featured & suspended professionals' },
  bookings: { title: 'Jobs & Bookings Desk', subtitle: 'Live job dispatch monitoring & administrative status overrides' },
  categories: { title: 'Service Categories Catalog', subtitle: 'Configure trades, licensing requirements & urgent dispatch eligibility' },
  verifications: { title: 'Pro Verifications Queue', subtitle: 'Review submitted trade licenses & approve or reject onboarding' },
  disputes: { title: 'Disputes & 48h SLA', subtitle: 'Arbitrate escrow freezes, review evidence & monitor SLA breaches' },
  insurance: { title: 'Radius Shield Claims', subtitle: 'Review property damage protection claims & authorize payouts' },
  reviews: { title: 'Reviews & Anti-Spam Moderation', subtitle: 'Moderate ratings, flag collusion spam & re-run aggregation' },
  promotions: { title: 'Promoted Listings (CPC)', subtitle: 'Control sponsored search placements, daily budgets & spend resets' },
  adverts: { title: 'Local Small Adverts', subtitle: 'Publish, pause & moderate local promo banners' },
  subscriptions: { title: 'Subscriptions & MRR', subtitle: 'Manage Radius Plus & Pro Plus memberships and manual grants' },
  business: { title: 'Business Fleet Accounts', subtitle: 'Corporate teams, recurring routines & consolidated invoicing' },
  credits: { title: 'Lead Credits Marketplace', subtitle: 'Monitor provider balances, grant credits & inspect ledger' },
  cities: { title: 'Multi-City Markets', subtitle: 'Zero-code metro expansion, tax rates & service radii' },
  settings: { title: 'Pricing & Feature Flags', subtitle: 'Live fee engine rules, commission rates & platform guardrails' },
  broadcasts: { title: 'Notifications & Broadcasts', subtitle: 'Send targeted push & real-time announcements to users' },
  audit: { title: 'Audit Logs & System Health', subtitle: 'Immutable admin activity trail, cache controls & diagnostics' },
};

export function App() {
  const [token, setToken] = useState<string | null>(getAdminToken());
  const [authMode, setAuthMode] = useState<'otp' | 'password'>('otp');
  const [loginEmail, setLoginEmail] = useState('admin@radius.local');
  const [otpCode, setOtpCode] = useState('123456');
  const [password, setPassword] = useState('Radius2026!');
  const [otpSent, setOtpSent] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminSection>('overview');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');

  // Live data state
  const [health, setHealth] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [reconciliation, setReconciliation] = useState<any>(null);
  const [funnel, setFunnel] = useState<any>(null);
  const [liquidity, setLiquidity] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [providers, setProviders] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [cities, setCities] = useState<any[]>([]);
  const [verifications, setVerifications] = useState<any[]>([]);
  const [disputes, setDisputes] = useState<any[]>([]);
  const [insuranceClaims, setInsuranceClaims] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [adverts, setAdverts] = useState<any[]>([]);
  const [businessAccounts, setBusinessAccounts] = useState<any[]>([]);
  const [subscriptionsData, setSubscriptionsData] = useState<any>({
    subscriptions: [],
    summary: { activeRadiusPlus: 0, activeProPlus: 0, mrrCents: 0 },
  });
  const [creditsData, setCreditsData] = useState<any>(null);
  const [settingsData, setSettingsData] = useState<any>(null);
  const [broadcasts, setBroadcasts] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 4500);
  }, []);

  const loadAllData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [
        healthRes,
        statsRes,
        recRes,
        funnelRes,
        liqRes,
        usersRes,
        provRes,
        bookRes,
        payRes,
        catRes,
        citiesRes,
        verRes,
        dispRes,
        claimsRes,
        revRes,
        promoRes,
        advRes,
        bizRes,
        subRes,
        credRes,
        setRes,
        bcastRes,
        auditRes,
      ] = await Promise.all([
        AdminApi.getHealth(),
        AdminApi.getStats(),
        AdminApi.getReconciliation(),
        AdminApi.getFunnel(),
        AdminApi.getLiquidity(),
        AdminApi.getUsers(),
        AdminApi.getProviders(),
        AdminApi.getBookings(),
        AdminApi.getPayments(),
        AdminApi.getCategories(),
        AdminApi.getCities(),
        AdminApi.getVerificationQueue(),
        AdminApi.getDisputes(),
        AdminApi.getInsuranceClaims(),
        AdminApi.getReviews(),
        AdminApi.getPromotions(),
        AdminApi.getAdverts(),
        AdminApi.getBusinessAccounts(),
        AdminApi.getSubscriptions(),
        AdminApi.getCredits(),
        AdminApi.getSettings(),
        AdminApi.getBroadcasts(),
        AdminApi.getAuditLogs(),
      ]);

      setHealth(healthRes);
      setStats(statsRes.stats);
      setReconciliation(recRes.reconciliation);
      setFunnel(funnelRes.funnel);
      setLiquidity(liqRes.liquidity || []);
      setUsers(usersRes.users || []);
      setProviders(provRes.providers || []);
      setBookings(bookRes.bookings || []);
      setPayments(payRes.payments || []);
      setCategories(catRes.categories || []);
      setCities(citiesRes.cities || []);
      setVerifications(verRes.queue || []);
      setDisputes(dispRes.disputes || []);
      setInsuranceClaims(claimsRes.claims || []);
      setReviews(revRes.reviews || []);
      setCampaigns(promoRes.campaigns || []);
      setAdverts(advRes.adverts || []);
      setBusinessAccounts(bizRes.accounts || []);
      setSubscriptionsData(subRes);
      setCreditsData(credRes);
      setSettingsData(setRes);
      setBroadcasts(bcastRes.broadcasts || []);
      setAuditLogs(auditRes.logs || []);
    } catch (err: any) {
      if (err.message?.includes('401') || err.message?.includes('403') || err.message?.includes('Admin only')) {
        setAdminToken(null);
        setToken(null);
        setAuthError('Session expired or unauthorized. Please sign in as Admin.');
      } else {
        showToast(`Error syncing data: ${err.message}`);
      }
    } finally {
      setLoading(false);
    }
  }, [token, showToast]);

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

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      if (authMode === 'otp') {
        if (!otpSent) {
          await AdminApi.sendOtp(loginEmail);
        }
        const res = await AdminApi.verifyOtp(loginEmail, otpCode);
        setAdminToken(res.accessToken);
        setToken(res.accessToken);
      } else {
        const res = await AdminApi.loginWithPassword(loginEmail, password);
        if (res.user?.role !== 'ADMIN') {
          throw new Error('This account does not have ADMIN privileges.');
        }
        setAdminToken(res.accessToken);
        setToken(res.accessToken);
      }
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

  if (!token) {
    return (
      <div className="auth-screen">
        <form onSubmit={handleLoginSubmit} className="auth-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
            <div className="logo-icon">R</div>
            <div>
              <h1 style={{ fontSize: '1.2rem', fontWeight: 700 }}>Radius Admin Console</h1>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Trust, Safety &amp; Marketplace Control</p>
            </div>
          </div>

          <div className="btn-group" style={{ marginBottom: '1.25rem' }}>
            <button
              type="button"
              className={`btn btn-sm ${authMode === 'otp' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ flex: 1 }}
              onClick={() => setAuthMode('otp')}
            >
              OTP Sign-In
            </button>
            <button
              type="button"
              className={`btn btn-sm ${authMode === 'password' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ flex: 1 }}
              onClick={() => setAuthMode('password')}
            >
              Email &amp; Password
            </button>
          </div>

          {authError && (
            <div style={{ background: 'var(--danger-bg)', color: 'var(--danger-text)', padding: '0.75rem', borderRadius: 6, marginBottom: '1rem', fontSize: '0.84rem', fontWeight: 500 }}>
              {authError}
            </div>
          )}

          <div className="field" style={{ marginBottom: '0.9rem' }}>
            <label>Admin Email</label>
            <input className="input" type="email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} required />
          </div>

          {authMode === 'otp' ? (
            <>
              <div className="field" style={{ marginBottom: '1.1rem' }}>
                <label>OTP Code (Staging: 123456)</label>
                <input className="input" type="text" value={otpCode} onChange={(e) => setOtpCode(e.target.value)} required />
              </div>
              <div className="btn-group">
                <button type="button" onClick={handleSendOtp} disabled={authLoading} className="btn btn-secondary" style={{ flex: 1 }}>
                  {otpSent ? 'OTP Sent ✓' : 'Send OTP'}
                </button>
                <button type="submit" disabled={authLoading} className="btn btn-approve" style={{ flex: 1 }}>
                  {authLoading ? 'Signing in...' : 'Sign In'}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="field" style={{ marginBottom: '1.1rem' }}>
                <label>Password</label>
                <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              <button type="submit" disabled={authLoading} className="btn btn-approve" style={{ width: '100%' }}>
                {authLoading ? 'Signing in...' : 'Sign In'}
              </button>
            </>
          )}
        </form>
      </div>
    );
  }

  const openDisputesCount = disputes.filter((d) => d.dispute?.status === 'OPEN').length;
  const breachedDisputesCount = disputes.filter((d) => d.dispute?.status === 'OPEN' && d.dispute?.isSlaBreached).length;
  const pendingClaimsCount = insuranceClaims.filter((c) => c.status === 'SUBMITTED' || c.status === 'UNDER_REVIEW').length;
  const flaggedReviewsCount = reviews.filter((r) => r.isFlaggedSpam).length;
  const isMaintenance = Boolean(settingsData?.settings?.featureFlags?.maintenanceMode);

  const navGroups: Array<{
    label: string;
    items: Array<{
      id: AdminSection;
      label: string;
      icon: React.ReactNode;
      badge?: number;
      badgeTone?: 'alert' | 'warn';
    }>;
  }> = [
    {
      label: 'Overview & Finance',
      items: [
        { id: 'overview', label: 'Executive Dashboard', icon: <LayoutDashboard size={16} /> },
        { id: 'financials', label: 'Financials & Ledger', icon: <DollarSign size={16} /> },
      ],
    },
    {
      label: 'Marketplace Operations',
      items: [
        { id: 'users', label: 'Users & Customers', icon: <Users size={16} />, badge: users.length },
        { id: 'providers', label: 'Providers Directory', icon: <Wrench size={16} />, badge: providers.length },
        { id: 'bookings', label: 'Jobs & Bookings', icon: <Briefcase size={16} />, badge: bookings.length },
        { id: 'categories', label: 'Service Categories', icon: <Grid size={16} />, badge: categories.length },
      ],
    },
    {
      label: 'Trust, Safety & Compliance',
      items: [
        {
          id: 'verifications',
          label: 'Pro Verifications',
          icon: <UserCheck size={16} />,
          badge: verifications.length,
          badgeTone: verifications.length > 0 ? 'warn' : undefined,
        },
        {
          id: 'disputes',
          label: 'Disputes & 48h SLA',
          icon: <Scale size={16} />,
          badge: openDisputesCount,
          badgeTone: breachedDisputesCount > 0 ? 'alert' : openDisputesCount > 0 ? 'warn' : undefined,
        },
        {
          id: 'insurance',
          label: 'Insurance Claims',
          icon: <Shield size={16} />,
          badge: pendingClaimsCount,
          badgeTone: pendingClaimsCount > 0 ? 'warn' : undefined,
        },
        {
          id: 'reviews',
          label: 'Reviews Moderation',
          icon: <MessageSquareWarning size={16} />,
          badge: flaggedReviewsCount,
          badgeTone: flaggedReviewsCount > 0 ? 'alert' : undefined,
        },
      ],
    },
    {
      label: 'Growth & Monetization',
      items: [
        { id: 'promotions', label: 'Promoted Listings', icon: <Sparkles size={16} />, badge: campaigns.length },
        { id: 'adverts', label: 'Local Adverts', icon: <Tag size={16} />, badge: adverts.length },
        { id: 'subscriptions', label: 'Subscriptions & MRR', icon: <CreditCard size={16} /> },
        { id: 'business', label: 'Business Accounts', icon: <Building2 size={16} />, badge: businessAccounts.length },
        { id: 'credits', label: 'Lead Credits', icon: <Coins size={16} /> },
      ],
    },
    {
      label: 'Platform & System',
      items: [
        { id: 'cities', label: 'Multi-City Markets', icon: <Globe size={16} />, badge: cities.length },
        { id: 'settings', label: 'Pricing & Feature Flags', icon: <Settings size={16} /> },
        { id: 'broadcasts', label: 'Broadcasts & Alerts', icon: <Megaphone size={16} /> },
        { id: 'audit', label: 'Audit Logs & Health', icon: <Activity size={16} /> },
      ],
    },
  ];

  const currentMeta = SECTION_TITLES[activeTab];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="logo-icon">R</div>
          <div>
            <h1>Radius Control</h1>
            <span>Admin Operations Portal</span>
          </div>
        </div>
        <nav className="sidebar-nav">
          {navGroups.map((group) => (
            <div key={group.label} className="nav-group">
              <div className="nav-group-label">{group.label}</div>
              {group.items.map((item) => (
                <button
                  key={item.id}
                  className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(item.id)}
                >
                  <span className="nav-item-left">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && (
                    <span className={`nav-pill ${item.badgeTone || ''}`}>{item.badge}</span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-title">
            <h2>{currentMeta.title}</h2>
            <div className="topbar-meta">
              <span>{currentMeta.subtitle}</span>
            </div>
          </div>
          <div className="topbar-actions">
            {isMaintenance && <span className="badge badge-danger">MAINTENANCE MODE ON</span>}
            <span className="badge badge-info">Storage: {(health?.storage || 'memory').toUpperCase()}</span>
            <span className="badge badge-neutral">
              <Bell size={11} /> WS: {health?.wsClients ?? 0}
            </span>
            <button className="btn btn-secondary btn-sm" onClick={loadAllData} disabled={loading}>
              <RefreshCw size={14} /> {loading ? 'Syncing...' : 'Refresh'}
            </button>
            <button className="btn btn-reject btn-sm" onClick={handleSignOut}>
              <LogOut size={14} /> Sign Out
            </button>
          </div>
        </header>

        <main className="page-content">
          {activeTab === 'overview' && (
            <OverviewView
              reconciliation={reconciliation}
              funnel={funnel}
              liquidity={liquidity}
              stats={stats}
              citiesCount={cities.length}
              openDisputesCount={openDisputesCount}
              breachedDisputesCount={breachedDisputesCount}
              pendingVerificationsCount={verifications.length}
              pendingClaimsCount={pendingClaimsCount}
              flaggedReviewsCount={flaggedReviewsCount}
              onNavigate={(tab) => setActiveTab(tab as AdminSection)}
            />
          )}

          {activeTab === 'financials' && (
            <FinancialsView reconciliation={reconciliation} payments={payments} />
          )}

          {activeTab === 'users' && (
            <UsersView users={users} onRefresh={loadAllData} showToast={showToast} />
          )}

          {activeTab === 'providers' && (
            <ProvidersView providers={providers} onRefresh={loadAllData} showToast={showToast} />
          )}

          {activeTab === 'bookings' && (
            <BookingsView bookings={bookings} onRefresh={loadAllData} showToast={showToast} />
          )}

          {activeTab === 'categories' && (
            <CategoriesView categories={categories} onRefresh={loadAllData} showToast={showToast} />
          )}

          {activeTab === 'verifications' && (
            <VerificationsView verifications={verifications} onRefresh={loadAllData} showToast={showToast} />
          )}

          {activeTab === 'disputes' && (
            <DisputesView disputes={disputes} onRefresh={loadAllData} showToast={showToast} />
          )}

          {activeTab === 'insurance' && (
            <InsuranceView claims={insuranceClaims} onRefresh={loadAllData} showToast={showToast} />
          )}

          {activeTab === 'reviews' && (
            <ReviewsView reviews={reviews} onRefresh={loadAllData} showToast={showToast} />
          )}

          {activeTab === 'promotions' && (
            <PromotionsView campaigns={campaigns} onRefresh={loadAllData} showToast={showToast} />
          )}

          {activeTab === 'adverts' && (
            <AdvertsView adverts={adverts} categories={categories} onRefresh={loadAllData} showToast={showToast} />
          )}

          {activeTab === 'subscriptions' && (
            <SubscriptionsView subscriptionsData={subscriptionsData} users={users} onRefresh={loadAllData} showToast={showToast} />
          )}

          {activeTab === 'business' && (
            <BusinessAccountsView businessAccounts={businessAccounts} onRefresh={loadAllData} showToast={showToast} />
          )}

          {activeTab === 'credits' && (
            <LeadCreditsView creditsData={creditsData} onRefresh={loadAllData} showToast={showToast} />
          )}

          {activeTab === 'cities' && (
            <CitiesView cities={cities} categories={categories} onRefresh={loadAllData} showToast={showToast} />
          )}

          {activeTab === 'settings' && (
            <SettingsView settingsData={settingsData} onRefresh={loadAllData} showToast={showToast} />
          )}

          {activeTab === 'broadcasts' && (
            <BroadcastsView broadcasts={broadcasts} cities={cities} onRefresh={loadAllData} showToast={showToast} />
          )}

          {activeTab === 'audit' && (
            <AuditSystemView auditLogs={auditLogs} health={health} onRefresh={loadAllData} showToast={showToast} />
          )}
        </main>
      </div>

      {toast && <div className="toast-banner">{toast}</div>}
    </div>
  );
}
