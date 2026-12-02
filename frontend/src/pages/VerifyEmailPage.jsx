import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const { refreshUser, isAuthenticated } = useAuth();
  const token = params.get('token');
  const [state, setState] = useState({ loading: Boolean(token), ok: false, message: '' });

  useEffect(() => {
    if (!token) {
      setState({ loading: false, ok: false, message: 'No verification token provided.' });
      return;
    }
    api
      .post('/auth/verify-email', { token })
      .then(async (res) => {
        if (isAuthenticated) await refreshUser().catch(() => {});
        setState({ loading: false, ok: true, message: res.data.message });
      })
      .catch((err) => {
        setState({ loading: false, ok: false, message: getApiErrorMessage(err) });
      });
  }, [token, isAuthenticated, refreshUser]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
        {state.loading ? (
          <Loader2 className="w-8 h-8 animate-spin text-tealbrand-600 mx-auto" />
        ) : state.ok ? (
          <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
        ) : (
          <AlertTriangle className="w-10 h-10 text-rose-600 mx-auto" />
        )}
        <h1 className="mt-4 text-lg font-bold text-navy-900">Email Verification</h1>
        <p className="mt-2 text-sm text-slate-600">{state.message || 'Verifying token...'}</p>
        <Link
          to={isAuthenticated ? '/dashboard' : '/login'}
          className="mt-6 inline-block px-5 py-2.5 rounded-xl bg-navy-900 text-white text-sm font-semibold"
        >
          {isAuthenticated ? 'Go to Dashboard' : 'Sign In'}
        </Link>
      </div>
    </div>
  );
}
