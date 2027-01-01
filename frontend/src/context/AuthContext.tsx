import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { apiRequest, getAuthToken, setAuthToken } from '../lib/api';
import { useToast } from './ToastContext';
import type { User } from '../types/commerce';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, phone: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasCapability: (cap: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const bootstrapUser = (window.__AYUNTRA_BOOTSTRAP__ as { user?: User | null } | undefined)?.user || null;
  const isWordPressHost = Boolean(window.__AYUNTRA_BOOTSTRAP__?.restUrl);
  const [user, setUser] = useState<User | null>(bootstrapUser);
  const [loading, setLoading] = useState<boolean>(!bootstrapUser && Boolean(getAuthToken() || isWordPressHost));

  const clearPrivateCaches = useCallback(() => {
    qc.removeQueries({ queryKey: ['account-orders'] });
    qc.removeQueries({ queryKey: ['wishlist'] });
    qc.removeQueries({
      predicate: (q) => String(q.queryKey[0] || '').startsWith('admin-'),
    });
  }, [qc]);

  const refreshUser = useCallback(async () => {
    if (!getAuthToken() && !isWordPressHost) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await apiRequest<User>('/auth/me');
      setUser(data);
    } catch {
      setAuthToken(null);
      setUser(null);
      clearPrivateCaches();
    } finally {
      setLoading(false);
    }
  }, [clearPrivateCaches, isWordPressHost]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const onExpired = () => {
      setAuthToken(null);
      setUser(null);
      clearPrivateCaches();
      window.dispatchEvent(new CustomEvent('ayuntra-auth-changed'));
      pushToast('Your session expired. Please sign in again.', 'error');
    };
    window.addEventListener('ayuntra-auth-expired', onExpired);
    return () => window.removeEventListener('ayuntra-auth-expired', onExpired);
  }, [clearPrivateCaches, pushToast]);

  const login = useCallback(
    async (email: string, password: string): Promise<User> => {
      const { data } = await apiRequest<{ token?: string; nonce?: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      clearPrivateCaches();
      if (data.token) setAuthToken(data.token);
      if (data.nonce && window.__AYUNTRA_BOOTSTRAP__) {
        window.__AYUNTRA_BOOTSTRAP__.nonce = data.nonce;
      }
      setUser(data.user);
      window.dispatchEvent(new CustomEvent('ayuntra-auth-changed'));
      return data.user;
    },
    [clearPrivateCaches],
  );

  const register = useCallback(
    async (name: string, email: string, phone: string, password: string): Promise<User> => {
      const { data } = await apiRequest<{ token?: string; nonce?: string; user?: User } & Partial<User>>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, password }),
      });
      clearPrivateCaches();
      if (data.token) setAuthToken(data.token);
      if (data.nonce && window.__AYUNTRA_BOOTSTRAP__) {
        window.__AYUNTRA_BOOTSTRAP__.nonce = data.nonce;
      }
      const resolvedUser = (data.user || data) as User;
      setUser(resolvedUser);
      window.dispatchEvent(new CustomEvent('ayuntra-auth-changed'));
      return resolvedUser;
    },
    [clearPrivateCaches],
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore network failures on logout
    }
    setAuthToken(null);
    setUser(null);
    clearPrivateCaches();
    window.dispatchEvent(new CustomEvent('ayuntra-auth-changed'));
  }, [clearPrivateCaches]);

  const hasCapability = useCallback(
    (cap: string) => Boolean(user?.capabilities?.includes(cap)),
    [user],
  );

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refreshUser, hasCapability }),
    [user, loading, login, register, logout, refreshUser, hasCapability],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
