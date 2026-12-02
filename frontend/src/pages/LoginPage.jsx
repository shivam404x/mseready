import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Lock, Mail, ArrowRight, Building2, Briefcase, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getApiErrorMessage } from '../api/client.js';
import { BrandLogo } from '../components/common/BrandLogo.jsx';

const DEMO_PROFILES = [
  {
    role: 'business_owner',
    label: 'Business Owner',
    name: 'Rajesh Sharma',
    sub: 'Shree Precision MSME',
    icon: Building2,
  },
  {
    role: 'accountant',
    label: 'Accountant / CA',
    name: 'CA Priya Deshmukh',
    sub: 'Client Workspace View',
    icon: Briefcase,
  },
  {
    role: 'admin',
    label: 'Platform Admin',
    name: 'System Admin',
    sub: 'Telemetry & Users',
    icon: ShieldCheck,
  },
];

export function LoginPage() {
  const { login, demoLogin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoLoadingRole, setDemoLoadingRole] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const signedInUser = await login(email, password);
      toast.success('Welcome back to MSEReady.');
      const target =
        signedInUser?.role === 'admin' && from === '/dashboard' ? '/admin' : from;
      navigate(target, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to sign in.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoSignIn = async (role) => {
    setError('');
    setDemoLoadingRole(role);
    try {
      const signedInUser = await demoLogin(role);
      toast.success(`Signed in as ${signedInUser.name} (${signedInUser.role.replace('_', ' ')})`);
      navigate(signedInUser.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to complete demo sign-in.'));
    } finally {
      setDemoLoadingRole('');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100/80 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link to="/" className="inline-block">
          <BrandLogo size="lg" />
        </Link>
        <h1 className="mt-5 text-2xl font-bold text-navy-900 tracking-tight">
          Sign in to your workspace
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Prepare the proof. Move the claim forward.
        </p>
      </div>

      <div className="mt-7 sm:mx-auto sm:w-full sm:max-w-md space-y-5">
        <div className="bg-white py-7 px-6 sm:px-8 shadow-[0_8px_30px_rgb(15,41,66,0.06)] border border-slate-200/90 rounded-2xl">
          {error && (
            <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
              {error}
            </div>
          )}

          {/* One-Click Automatic Demo Sign-In */}
          <div className="mb-6 pb-6 border-b border-slate-100">
            <div className="flex items-center justify-between mb-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-tealbrand-700">
                <Sparkles className="w-3.5 h-3.5" />
                Instant Demo Sign-In
              </span>
              <span className="text-[11px] text-slate-400">1-click per role</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {DEMO_PROFILES.map((p) => {
                const Icon = p.icon;
                const busy = demoLoadingRole === p.role;
                return (
                  <button
                    key={p.role}
                    type="button"
                    disabled={Boolean(demoLoadingRole) || submitting}
                    onClick={() => handleDemoSignIn(p.role)}
                    className="group p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-tealbrand-50 hover:border-tealbrand-300 text-left transition-all disabled:opacity-60"
                  >
                    <Icon className="w-4 h-4 text-tealbrand-700 mb-1" />
                    <div className="text-xs font-bold text-navy-900 leading-tight">
                      {busy ? 'Signing in...' : p.label}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5 truncate">{p.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand-500 focus:border-transparent"
                  placeholder="you@company.in"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">Password</label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-tealbrand-700 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand-500 focus:border-transparent"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || Boolean(demoLoadingRole)}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-navy-900 hover:bg-navy-800 text-white font-semibold text-sm shadow-sm transition-colors disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : 'Sign In with Email'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            New to MSEReady?{' '}
            <Link to="/register" className="font-semibold text-tealbrand-700 hover:underline">
              Create a free account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
