import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiRequest, setApiAuthToken } from '../api/client';

export type UserRole = 'REQUESTER' | 'PROVIDER';

interface AuthUser {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: UserRole;
}

interface AuthContextType {
  user: AuthUser | null;
  activeRole: UserRole;
  isAuthenticating: boolean;
  switchRole: () => void;
  sendOtp: (destination: string) => Promise<{ mockCode?: string }>;
  loginWithOtp: (destination: string, code: string, role?: UserRole) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  activeRole: 'REQUESTER',
  isAuthenticating: false,
  switchRole: () => {},
  sendOtp: async () => ({}),
  loginWithOtp: async () => {},
  logout: () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeRole, setActiveRole] = useState<UserRole>('REQUESTER');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [user, setUser] = useState<AuthUser | null>({
    id: 'usr-cust-01',
    name: 'Alex Rivera',
    phone: '+14155550199',
    email: 'customer@radius.local',
    role: 'REQUESTER',
  });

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
      setApiAuthToken(res.accessToken);
      setUser({
        id: res.user.id,
        name: res.user.name,
        phone: res.user.phone || '+14155550199',
        email: res.user.email || destination,
        role: (res.user.role === 'PROVIDER' ? 'PROVIDER' : 'REQUESTER'),
      });
      setActiveRole(role);
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Auto-authenticate staging demo session against live backend so bookings & quotes work out-of-the-box
  useEffect(() => {
    const dest = activeRole === 'PROVIDER' ? 'pro@radius.local' : 'customer@radius.local';
    sendOtp(dest)
      .then((otp) => loginWithOtp(dest, otp.mockCode || '123456', activeRole))
      .catch(() => {
        // Offline fallback keeps demo user active
      });
  }, [activeRole]);

  const switchRole = () => {
    setActiveRole((prev) => (prev === 'REQUESTER' ? 'PROVIDER' : 'REQUESTER'));
  };

  const logout = () => {
    setUser(null);
    setApiAuthToken(null);
  };

  return (
    <AuthContext.Provider value={{ user, activeRole, isAuthenticating, switchRole, sendOtp, loginWithOtp, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
