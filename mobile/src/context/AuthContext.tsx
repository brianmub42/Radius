import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiRequest, setApiAuthToken } from '../api/client';
import { realtimeClient, type LiveServiceAlert } from '../api/realtime';

export type UserRole = 'REQUESTER' | 'PROVIDER';

export interface AuthUser {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: UserRole;
}

interface AuthContextType {
  user: AuthUser | null;
  activeRole: UserRole;
  isAuthenticated: boolean;
  isAuthenticating: boolean;
  liveAlerts: LiveServiceAlert[];
  dismissAlert: (id: string) => void;
  switchRole: () => void;
  loginWithPassword: (email: string, password: string) => Promise<void>;
  registerWithPassword: (params: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    role: UserRole;
  }) => Promise<void>;
  requestPasswordReset: (destination: string) => Promise<{ mockCode?: string }>;
  resetPassword: (destination: string, code: string, newPassword: string) => Promise<void>;
  sendOtp: (destination: string) => Promise<{ mockCode?: string }>;
  loginWithOtp: (destination: string, code: string, role?: UserRole) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  activeRole: 'REQUESTER',
  isAuthenticated: false,
  isAuthenticating: false,
  liveAlerts: [],
  dismissAlert: () => {},
  switchRole: () => {},
  loginWithPassword: async () => {},
  registerWithPassword: async () => {},
  requestPasswordReset: async () => ({}),
  resetPassword: async () => {},
  sendOtp: async () => ({}),
  loginWithOtp: async () => {},
  logout: () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeRole, setActiveRole] = useState<UserRole>('REQUESTER');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [liveAlerts, setLiveAlerts] = useState<LiveServiceAlert[]>([]);
  const [user, setUser] = useState<AuthUser | null>(null);

  const applySession = (token: string, nextUser: AuthUser) => {
    const normalizedRole: UserRole = nextUser.role === 'PROVIDER' ? 'PROVIDER' : 'REQUESTER';
    setApiAuthToken(token);
    setAuthToken(token);
    setUser({ ...nextUser, role: normalizedRole });
    setActiveRole(normalizedRole);
    setIsAuthenticated(true);
  };

  useEffect(() => {
    const unsub = realtimeClient.subscribe((alert) => {
      setLiveAlerts((prev) => [alert, ...prev].slice(0, 10));
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (authToken && isAuthenticated) {
      realtimeClient.connect(authToken, activeRole);
    } else {
      realtimeClient.disconnect();
    }
    return () => {
      realtimeClient.disconnect(false);
    };
  }, [authToken, activeRole, isAuthenticated]);

  const dismissAlert = (id: string) => {
    setLiveAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  const loginWithPassword = async (email: string, password: string) => {
    setIsAuthenticating(true);
    try {
      const res = await apiRequest<{ accessToken: string; user: AuthUser }>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      applySession(res.accessToken, res.user);
    } finally {
      setIsAuthenticating(false);
    }
  };

  const registerWithPassword = async (params: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    role: UserRole;
  }) => {
    setIsAuthenticating(true);
    try {
      const res = await apiRequest<{ accessToken: string; user: AuthUser }>('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      applySession(res.accessToken, res.user);
    } finally {
      setIsAuthenticating(false);
    }
  };

  const requestPasswordReset = async (destination: string) => {
    return apiRequest<{ destination: string; mockCode?: string }>('/api/v1/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ destination }),
    });
  };

  const resetPassword = async (destination: string, code: string, newPassword: string) => {
    await apiRequest('/api/v1/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ destination, code, newPassword }),
    });
  };

  const sendOtp = async (destination: string) => {
    return apiRequest<{ destination: string; mockCode?: string }>('/api/v1/auth/otp/send', {
      method: 'POST',
      body: JSON.stringify({ destination }),
    });
  };

  const loginWithOtp = async (destination: string, code: string, role: UserRole = activeRole) => {
    setIsAuthenticating(true);
    try {
      const res = await apiRequest<{ accessToken: string; user: AuthUser }>('/api/v1/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ destination, code, role }),
      });
      applySession(res.accessToken, { ...res.user, role });
    } finally {
      setIsAuthenticating(false);
    }
  };

  const switchRole = () => {
    const nextRole: UserRole = activeRole === 'REQUESTER' ? 'PROVIDER' : 'REQUESTER';
    setActiveRole(nextRole);
    const dest = nextRole === 'PROVIDER' ? 'pro@radius.local' : 'customer@radius.local';
    sendOtp(dest)
      .then((otp) => loginWithOtp(dest, otp.mockCode || '123456', nextRole))
      .catch(() => {
        // Keep local role switch if offline
      });
  };

  const logout = () => {
    realtimeClient.disconnect();
    setUser(null);
    setAuthToken(null);
    setIsAuthenticated(false);
    setApiAuthToken(null);
    setLiveAlerts([]);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        activeRole,
        isAuthenticated,
        isAuthenticating,
        liveAlerts,
        dismissAlert,
        switchRole,
        loginWithPassword,
        registerWithPassword,
        requestPasswordReset,
        resetPassword,
        sendOtp,
        loginWithOtp,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
