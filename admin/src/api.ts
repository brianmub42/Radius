const API_BASE = import.meta.env.VITE_API_URL || '';

export function getAdminToken(): string | null {
  return localStorage.getItem('radius_admin_token');
}

export function setAdminToken(token: string | null): void {
  if (token) {
    localStorage.setItem('radius_admin_token', token);
  } else {
    localStorage.removeItem('radius_admin_token');
  }
}

export async function fetchWithAuth(endpoint: string, options: RequestInit = {}) {
  const token = getAdminToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP error ${response.status}`);
  }

  return response.json();
}

export const AdminApi = {
  // Auth
  sendOtp: (destination: string) =>
    fetchWithAuth('/api/v1/auth/otp/send', {
      method: 'POST',
      body: JSON.stringify({ destination }),
    }),
  verifyOtp: (destination: string, code: string) =>
    fetchWithAuth('/api/v1/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ destination, code, role: 'ADMIN' }),
    }),
  loginWithPassword: (email: string, password: string) =>
    fetchWithAuth('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  // Overview & Analytics
  getHealth: () => fetchWithAuth('/health'),
  getStats: () => fetchWithAuth('/api/v1/admin/stats'),
  getReconciliation: () => fetchWithAuth('/api/v1/admin/analytics/reconciliation'),
  getFunnel: () => fetchWithAuth('/api/v1/admin/analytics/funnel'),
  getLiquidity: () => fetchWithAuth('/api/v1/admin/analytics/liquidity'),

  // Users
  getUsers: () => fetchWithAuth('/api/v1/admin/users'),
  createUser: (payload: { name: string; email: string; phone?: string; role: string; password?: string; citySlug?: string }) =>
    fetchWithAuth('/api/v1/admin/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateUser: (userId: string, patch: Record<string, any>) =>
    fetchWithAuth(`/api/v1/admin/users/${userId}`, { method: 'PUT', body: JSON.stringify(patch) }),

  // Providers & Verifications
  getProviders: () => fetchWithAuth('/api/v1/admin/providers'),
  updateProvider: (providerId: string, patch: Record<string, any>) =>
    fetchWithAuth(`/api/v1/admin/providers/${providerId}`, { method: 'PUT', body: JSON.stringify(patch) }),
  getVerificationQueue: () => fetchWithAuth('/api/v1/admin/verifications'),
  approveProvider: (providerId: string) =>
    fetchWithAuth(`/api/v1/admin/verifications/${providerId}/approve`, { method: 'POST' }),
  rejectProvider: (providerId: string, reason: string) =>
    fetchWithAuth(`/api/v1/admin/verifications/${providerId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  // Bookings & Payments
  getBookings: () => fetchWithAuth('/api/v1/admin/bookings'),
  transitionBooking: (bookingId: string, targetStatus: string, reason?: string) =>
    fetchWithAuth(`/api/v1/admin/bookings/${bookingId}/transition`, {
      method: 'POST',
      body: JSON.stringify({ targetStatus, reason }),
    }),
  getPayments: () => fetchWithAuth('/api/v1/admin/payments'),

  // Service Categories
  getCategories: () => fetchWithAuth('/api/v1/admin/categories'),
  createCategory: (payload: Record<string, any>) =>
    fetchWithAuth('/api/v1/admin/categories', { method: 'POST', body: JSON.stringify(payload) }),
  updateCategory: (slug: string, patch: Record<string, any>) =>
    fetchWithAuth(`/api/v1/admin/categories/${encodeURIComponent(slug)}`, { method: 'PUT', body: JSON.stringify(patch) }),
  deleteCategory: (slug: string) =>
    fetchWithAuth(`/api/v1/admin/categories/${encodeURIComponent(slug)}`, { method: 'DELETE' }),

  // Cities
  getCities: () => fetchWithAuth('/api/v1/cities'),
  registerCity: (city: any) =>
    fetchWithAuth('/api/v1/admin/cities', { method: 'POST', body: JSON.stringify(city) }),
  updateCity: (slug: string, patch: Record<string, any>) =>
    fetchWithAuth(`/api/v1/admin/cities/${encodeURIComponent(slug)}`, { method: 'PUT', body: JSON.stringify(patch) }),
  deleteCity: (slug: string) =>
    fetchWithAuth(`/api/v1/admin/cities/${encodeURIComponent(slug)}`, { method: 'DELETE' }),

  // Disputes
  getDisputes: () => fetchWithAuth('/api/v1/admin/disputes'),
  resolveDispute: (disputeId: string, resolution: 'RESOLVED_RELEASED' | 'RESOLVED_REFUNDED', notes: string) =>
    fetchWithAuth(`/api/v1/admin/disputes/${disputeId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ resolution, notes }),
    }),

  // Insurance Claims
  getInsuranceClaims: () => fetchWithAuth('/api/v1/admin/insurance/claims'),
  resolveInsuranceClaim: (
    claimId: string,
    status: 'APPROVED' | 'REJECTED',
    amountApprovedCents?: number,
    resolutionNotes?: string
  ) =>
    fetchWithAuth(`/api/v1/admin/insurance/claims/${claimId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ status, amountApprovedCents, resolutionNotes }),
    }),

  // Reviews Moderation
  getReviews: () => fetchWithAuth('/api/v1/admin/reviews'),
  moderateReview: (reviewId: string, isFlaggedSpam: boolean, spamReason?: string) =>
    fetchWithAuth(`/api/v1/admin/reviews/${reviewId}/moderate`, {
      method: 'PUT',
      body: JSON.stringify({ isFlaggedSpam, spamReason }),
    }),
  deleteReview: (reviewId: string) =>
    fetchWithAuth(`/api/v1/admin/reviews/${reviewId}`, { method: 'DELETE' }),
  runRatingAggregation: () =>
    fetchWithAuth('/api/v1/admin/ratings/aggregate', { method: 'POST' }),

  // Promoted Listings & Local Adverts
  getPromotions: () => fetchWithAuth('/api/v1/admin/promotions'),
  updatePromotion: (campaignId: string, patch: Record<string, any>) =>
    fetchWithAuth(`/api/v1/admin/promotions/${campaignId}`, { method: 'PUT', body: JSON.stringify(patch) }),
  getAdverts: () => fetchWithAuth('/api/v1/admin/adverts'),
  createAdvert: (payload: Record<string, any>) =>
    fetchWithAuth('/api/v1/adverts', { method: 'POST', body: JSON.stringify(payload) }),
  toggleAdvert: (advertId: string, active: boolean) =>
    fetchWithAuth(`/api/v1/admin/adverts/${advertId}`, { method: 'PUT', body: JSON.stringify({ active }) }),
  deleteAdvert: (advertId: string) =>
    fetchWithAuth(`/api/v1/admin/adverts/${advertId}`, { method: 'DELETE' }),

  // Business Accounts
  getBusinessAccounts: () => fetchWithAuth('/api/v1/admin/business'),
  generateBusinessInvoice: (businessAccountId: string) =>
    fetchWithAuth(`/api/v1/business/${businessAccountId}/invoices/generate`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  updateBusinessInvoiceStatus: (invoiceId: string, status: 'DRAFT' | 'ISSUED' | 'PAID' | 'VOID') =>
    fetchWithAuth(`/api/v1/admin/business/invoices/${invoiceId}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }),

  // Subscriptions
  getSubscriptions: () => fetchWithAuth('/api/v1/admin/subscriptions'),
  assignSubscription: (userId: string, plan: string, status: string) =>
    fetchWithAuth('/api/v1/admin/subscriptions/assign', {
      method: 'POST',
      body: JSON.stringify({ userId, plan, status }),
    }),

  // Lead Credits
  getCredits: () => fetchWithAuth('/api/v1/admin/credits'),
  adjustCredits: (providerId: string, deltaCredits: number, reason: string) =>
    fetchWithAuth('/api/v1/admin/credits/adjust', {
      method: 'POST',
      body: JSON.stringify({ providerId, deltaCredits, reason }),
    }),

  // Settings & Pricing
  getSettings: () => fetchWithAuth('/api/v1/admin/settings'),
  updateSettings: (payload: { settings?: Record<string, any>; pricing?: Record<string, any> }) =>
    fetchWithAuth('/api/v1/admin/settings', { method: 'PUT', body: JSON.stringify(payload) }),

  // Broadcasts
  getBroadcasts: () => fetchWithAuth('/api/v1/admin/broadcasts'),
  sendBroadcast: (payload: {
    title: string;
    message: string;
    audience: 'ALL' | 'REQUESTERS' | 'PROVIDERS' | 'CITY';
    citySlug?: string;
    priority?: 'normal' | 'high';
  }) => fetchWithAuth('/api/v1/admin/broadcasts', { method: 'POST', body: JSON.stringify(payload) }),

  // Audit Logs & System
  getAuditLogs: (entityType?: string, search?: string) => {
    const params = new URLSearchParams();
    if (entityType && entityType !== 'ALL') params.set('entityType', entityType);
    if (search) params.set('search', search);
    const qs = params.toString();
    return fetchWithAuth(`/api/v1/admin/audit-logs${qs ? `?${qs}` : ''}`);
  },
  clearGeoCache: () => fetchWithAuth('/api/v1/admin/cache/clear', { method: 'POST' }),
};
