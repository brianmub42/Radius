import { Platform } from 'react-native';

const API_BASE =
  process.env.EXPO_PUBLIC_API_URL || 'http://212.90.121.97:8088';

export const getApiBaseUrl = () => API_BASE;

let authToken: string | null = null;

export const setApiAuthToken = (token: string | null) => {
  authToken = token;
};

export async function apiRequest<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP ${response.status}`);
  }

  return response.json();
}
