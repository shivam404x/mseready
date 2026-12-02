import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client.js';
import { BrandLogo } from '../components/common/BrandLogo.jsx';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [devToken, setDevToken] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setStatusMsg(res.data.message);
      setDevToken(res.data?.data?.devResetToken || '');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4">
      <div className="sm:mx-auto sm:w-full sm:max-w-md bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
        <div className="mb-4">
          <BrandLogo size="md" />
          <div className="text-sm font-semibold text-navy-900 mt-3">Password Recovery</div>
        </div>
        <p className="text-sm text-slate-600 mb-5">
          Enter your registered email to receive password reset instructions.
        </p>

        {error && (
          <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-800">
            {error}
          </div>
        )}
        {statusMsg && (
          <div className="mb-4 rounded-xl bg-tealbrand-50 border border-tealbrand-200 p-3 text-sm text-tealbrand-900 space-y-2">
            <p>{statusMsg}</p>
            {devToken && (
              <p className="text-xs">
                SMTP is unconfigured in this environment.{' '}
                <Link
                  to={`/reset-password?token=${devToken}`}
                  className="font-semibold underline"
                >
                  Open Reset Password Page
                </Link>
              </p>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.in"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-navy-900 text-white font-semibold text-sm hover:bg-navy-800 disabled:opacity-60"
          >
            {submitting ? 'Sending...' : 'Request Password Reset'}
          </button>
        </form>

        <Link
          to="/login"
          className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
        </Link>
      </div>
    </div>
  );
}
