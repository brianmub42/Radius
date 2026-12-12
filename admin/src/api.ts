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
  getHealth: () => fetchWithAuth('/health'),
  getStats: () => fetchWithAuth('/api/v1/admin/stats'),
  getReconciliation: () => fetchWithAuth('/api/v1/admin/analytics/reconciliation'),
  getFunnel: () => fetchWithAuth('/api/v1/admin/analytics/funnel'),
  getCities: () => fetchWithAuth('/api/v1/cities'),
  registerCity: (city: any) =>
    fetchWithAuth('/api/v1/admin/cities', {
      method: 'POST',
      body: JSON.stringify(city),
    }),
  getVerificationQueue: () => fetchWithAuth('/api/v1/admin/verifications'),
  approveProvider: (providerId: string) =>
    fetchWithAuth(`/api/v1/admin/verifications/${providerId}/approve`, { method: 'POST' }),
  rejectProvider: (providerId: string, reason: string) =>
    fetchWithAuth(`/api/v1/admin/verifications/${providerId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  getDisputes: () => fetchWithAuth('/api/v1/admin/disputes'),
  resolveDispute: (disputeId: string, resolution: 'RESOLVED_RELEASED' | 'RESOLVED_REFUNDED', notes: string) =>
    fetchWithAuth(`/api/v1/admin/disputes/${disputeId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ resolution, notes }),
    }),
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
  getPromotions: () => fetchWithAuth('/api/v1/admin/promotions'),
  getBusinessAccounts: () => fetchWithAuth('/api/v1/admin/business'),
  getSubscriptions: () => fetchWithAuth('/api/v1/admin/subscriptions'),
};
