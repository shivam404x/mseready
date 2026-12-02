import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../api/client.js';
import { useAuth } from './AuthContext.jsx';

const BusinessContext = createContext(null);

export function BusinessProvider({ children }) {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [businesses, setBusinesses] = useState([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const fetchBusinesses = useCallback(async () => {
    if (authLoading) return;
    if (!isAuthenticated) {
      setBusinesses([]);
      setSelectedBusinessId('ALL');
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get('/businesses');
      const list = res.data.data.businesses || [];
      setBusinesses(list);
    } catch {
      setBusinesses([]);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchBusinesses();
  }, [fetchBusinesses]);

  const activeBusiness =
    selectedBusinessId === 'ALL'
      ? businesses[0] || null
      : businesses.find((b) => b._id === selectedBusinessId) || businesses[0] || null;

  return (
    <BusinessContext.Provider
      value={{
        businesses,
        selectedBusinessId,
        setSelectedBusinessId,
        activeBusiness,
        loading,
        refreshBusinesses: fetchBusinesses,
      }}
    >
      {children}
    </BusinessContext.Provider>
  );
}

export function useBusiness() {
  const ctx = useContext(BusinessContext);
  if (!ctx) throw new Error('useBusiness must be used inside BusinessProvider');
  return ctx;
}
