import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, getStoredTokens, setStoredTokens } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    const tokens = getStoredTokens();
    if (!tokens?.accessToken) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.data.user);
      setSmtpConfigured(Boolean(res.data.data.smtpConfigured));
    } catch {
      setStoredTokens(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
    const handleExpired = () => {
      setUser(null);
    };
    window.addEventListener('mseready:session-expired', handleExpired);
    return () => window.removeEventListener('mseready:session-expired', handleExpired);
  }, [loadUser]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { user: u, accessToken, refreshToken } = res.data.data;
    setStoredTokens({ accessToken, refreshToken });
    setUser(u);
    return u;
  };

  const demoLogin = async (role) => {
    const res = await api.post('/auth/demo-login', { role });
    const { user: u, accessToken, refreshToken } = res.data.data;
    setStoredTokens({ accessToken, refreshToken });
    setUser(u);
    return u;
  };

  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    const { user: u, accessToken, refreshToken, devVerificationToken } = res.data.data;
    setStoredTokens({ accessToken, refreshToken });
    setUser(u);
    return { user: u, devVerificationToken };
  };

  const logout = async () => {
    const tokens = getStoredTokens();
    try {
      if (tokens?.refreshToken) {
        await api.post('/auth/logout', { refreshToken: tokens.refreshToken });
      }
    } catch {
      // Ignore network errors during sign out
    }
    setStoredTokens(null);
    setUser(null);
  };

  const refreshUser = async () => {
    const res = await api.get('/auth/me');
    setUser(res.data.data.user);
    setSmtpConfigured(Boolean(res.data.data.smtpConfigured));
    return res.data.data.user;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        smtpConfigured,
        loading,
        isAuthenticated: Boolean(user),
        login,
        demoLogin,
        register,
        logout,
        refreshUser,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
