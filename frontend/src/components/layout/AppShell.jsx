import React, { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Users,
  FileSpreadsheet,
  FolderLock,
  Clock,
  Bell,
  Briefcase,
  CreditCard,
  Settings,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  ChevronDown,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useBusiness } from '../../context/BusinessContext.jsx';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { BrandLogo } from '../common/BrandLogo.jsx';

export function AppShell({ title, subtitle, actions, children }) {
  const { user, logout } = useAuth();
  const { businesses, selectedBusinessId, setSelectedBusinessId } = useBusiness();
  const toast = useToast();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let mounted = true;
    api
      .get('/notifications?limit=1')
      .then((res) => {
        if (mounted) setUnreadCount(res.data?.data?.unreadCount || 0);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [title]);

  const handleLogout = async () => {
    navigate('/login', { replace: true, state: null });
    await logout();
    toast.info('Signed out of MSEReady.');
  };

  const navGroups = [
    {
      label: 'Receivables',
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/transactions', label: 'Transactions', icon: FileSpreadsheet },
        { to: '/documents', label: 'Document Vault', icon: FolderLock },
        { to: '/timeline', label: 'Timeline', icon: Clock },
      ],
    },
    {
      label: 'Directory',
      items: [
        { to: '/businesses', label: 'Businesses', icon: Building2 },
        { to: '/buyers', label: 'Buyers', icon: Users },
        { to: '/workspaces', label: 'Pro Workspace', icon: Briefcase },
      ],
    },
    {
      label: 'Account',
      items: [
        { to: '/notifications', label: 'Reminders', icon: Bell, badge: unreadCount },
        { to: '/billing', label: 'Plans & Usage', icon: CreditCard },
        { to: '/settings', label: 'Settings', icon: Settings },
      ],
    },
  ];

  if (user?.role === 'admin') {
    navGroups[2].items.push({ to: '/admin', label: 'Admin Console', icon: ShieldCheck });
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-navy-950 text-slate-100 border-r border-white/10">
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
        <Link to="/dashboard" className="focus:outline-none">
          <BrandLogo size="md" darkText={false} showTagline />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
        {navGroups.map((group) => (
          <div key={group.label}>
            <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400/80">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-medium transition-all ${
                        isActive
                          ? 'bg-tealbrand-600 text-white shadow-sm'
                          : 'text-slate-300 hover:text-white hover:bg-white/8'
                      }`
                    }
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0 opacity-90" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge > 0 && (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-500 text-white">
                        {item.badge > 99 ? '99+' : item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3.5 border-t border-white/10 space-y-2.5">
        <div className="px-3 py-2.5 rounded-xl bg-white/5 border border-white/10">
          <div className="text-xs font-semibold text-white truncate">{user?.name}</div>
          <div className="text-[11px] text-slate-400 truncate">{user?.email}</div>
          <span className="mt-1.5 inline-flex items-center px-2 py-0.5 rounded-md bg-tealbrand-500/20 text-tealbrand-200 text-[10px] font-medium uppercase tracking-wider">
            {user?.role?.replace('_', ' ')}
          </span>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50/70">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold text-navy-900 tracking-tight truncate">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs text-slate-500 truncate mt-0.5">{subtitle}</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {businesses.length > 0 && (
                <div className="relative">
                  <select
                    aria-label="Active business scope"
                    value={selectedBusinessId}
                    onChange={(e) => setSelectedBusinessId(e.target.value)}
                    className="appearance-none bg-slate-50 border border-slate-200 rounded-xl pl-3 pr-8 py-2 text-xs font-medium text-navy-900 focus:outline-none focus:ring-2 focus:ring-tealbrand-500"
                  >
                    <option value="ALL">All Businesses ({businesses.length})</option>
                    {businesses.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.tradeName || b.legalName} {!b.isOwner ? '(Shared)' : ''}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2.5 top-2.5" />
                </div>
              )}

              <Link
                to="/notifications"
                className="relative p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-navy-900 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>

              {actions}
            </div>
          </div>

          {user && !user.isEmailVerified && (
            <div className="max-w-7xl mx-auto mt-3 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
              <span className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                Email verification pending — verify your address from Settings.
              </span>
              <Link
                to="/settings"
                className="font-semibold text-amber-900 underline hover:text-amber-700"
              >
                Verify now
              </Link>
            </div>
          )}
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>

        <footer className="border-t border-slate-200/80 bg-white px-4 sm:px-6 lg:px-8 py-3.5 text-[11px] text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>MSEReady — Document-Readiness Workspace for Indian MSMEs</span>
          <span>Organizes business records only. Not legal advice or MSME Samadhaan integration.</span>
        </footer>
      </div>
    </div>
  );
}
