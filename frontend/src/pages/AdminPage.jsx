import React, { useState, useEffect, useCallback } from 'react';
import { ShieldCheck, Users, Database, FileText, Download, Search } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.jsx';
import { LoadingSpinner } from '../components/common/LoadingSpinner.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { Pagination } from '../components/common/Pagination.jsx';
import { api, getApiErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatBytes, formatDate } from '../utils/format.js';

export function AdminPage() {
  const toast = useToast();
  const [overview, setOverview] = useState(null);
  const [usersData, setUsersData] = useState({ users: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, uRes] = await Promise.all([
        api.get('/admin/overview'),
        api.get(`/admin/users?page=${page}&limit=12&search=${encodeURIComponent(search)}`),
      ]);
      setOverview(ovRes.data.data);
      setUsersData(uRes.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, toast]);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  const handleToggleUserStatus = async (u) => {
    const nextStatus = u.status === 'active' ? 'suspended' : 'active';
    try {
      await api.patch(`/admin/users/${u._id}/status`, { status: nextStatus });
      toast.success(`Account ${u.email} set to ${nextStatus}.`);
      loadAdmin();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleExportReport = async () => {
    try {
      const res = await api.get('/admin/reports/usage-csv', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'MSEReady-Platform-Report.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Platform usage report downloaded.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const stats = overview?.usageStats || {};
  const config = overview?.platformConfig || {};

  return (
    <AppShell
      title="Platform Administration Console"
      subtitle="Aggregate usage telemetry, user lifecycle management, and privacy-safe audit logs"
      actions={
        <button
          type="button"
          onClick={handleExportReport}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800"
        >
          <Download className="w-3.5 h-3.5" /> Export Usage CSV
        </button>
      }
    >
      {loading && !overview ? (
        <LoadingSpinner label="Loading platform telemetry..." />
      ) : (
        <div className="space-y-6">
          <div className="rounded-xl bg-tealbrand-50 border border-tealbrand-200 px-4 py-3 text-xs text-tealbrand-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-tealbrand-700 shrink-0" />
            <span>
              Privacy Guardrail: Passwords, refresh tokens, and private customer documents are never exposed in the admin console.
            </span>
          </div>

          {/* Aggregate Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Users', value: stats.totalUsers || 0, sub: `${stats.activeUsers || 0} active / ${stats.suspendedUsers || 0} suspended`, icon: Users },
              { label: 'Businesses', value: stats.totalBusinesses || 0, sub: 'Active MSME entities', icon: ShieldCheck },
              { label: 'Transactions', value: stats.totalTransactions || 0, sub: `${stats.totalPaymentsRecorded || 0} payments logged`, icon: FileText },
              { label: 'Private Storage Used', value: formatBytes(stats.storageBytesUsed || 0), sub: `${stats.totalDocuments || 0} stored files`, icon: Database },
            ].map((k) => {
              const Icon = k.icon;
              return (
                <div key={k.label} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{k.label}</span>
                    <Icon className="w-4 h-4 text-tealbrand-600" />
                  </div>
                  <div className="text-2xl font-bold text-navy-900 mt-1 tabular-nums">{k.value}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{k.sub}</div>
                </div>
              );
            })}
          </div>

          {/* Platform Configuration Status */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <h2 className="font-bold text-navy-900 text-sm mb-3">Platform Runtime Configuration</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
              {[
                ['Environment', config.nodeEnv],
                ['Storage Driver', config.storageDriver?.toUpperCase()],
                ['S3/R2 Configured', config.s3Configured ? 'Yes' : 'No (Local Fallback)'],
                ['SMTP Email', config.smtpConfigured ? 'Configured' : 'Unconfigured'],
                ['Payment Gateway', config.paymentProviderConfigured ? 'Configured' : 'None'],
                ['Signed URL TTL', `${config.signedUrlTtlSeconds || 120}s`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div className="text-slate-400">{k}</div>
                  <div className="font-semibold text-navy-900 mt-0.5">{v || '—'}</div>
                </div>
              ))}
            </div>
          </div>

          {/* User Management Table */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold text-navy-900">User Account Management</h2>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search user name or email..."
                  className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs sm:text-sm"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                    <th className="py-2.5 pr-4">User</th>
                    <th className="py-2.5 pr-4">Role</th>
                    <th className="py-2.5 pr-4">Verified</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Joined</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {usersData.users.map((u) => (
                    <tr key={u._id}>
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-navy-900">{u.name}</div>
                        <div className="text-xs text-slate-500">{u.email}</div>
                      </td>
                      <td className="py-3 pr-4 text-xs font-medium uppercase text-slate-700">
                        {u.role.replace('_', ' ')}
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        {u.isEmailVerified ? 'Yes' : 'No'}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={u.status} />
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-500">
                        {formatDate(u.createdAt)}
                      </td>
                      <td className="py-3 text-right">
                        {u.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => handleToggleUserStatus(u)}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                              u.status === 'active'
                                ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                            }`}
                          >
                            {u.status === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              page={usersData.pagination.page}
              totalPages={usersData.pagination.totalPages}
              total={usersData.pagination.total}
              onPageChange={setPage}
            />
          </div>

          {/* Audit Logs */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <h2 className="font-bold text-navy-900 mb-3">Recent Platform Activity & Audit Log</h2>
            <div className="divide-y divide-slate-100 text-xs">
              {(overview?.recentAuditLogs || []).map((log) => (
                <div key={log._id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-slate-700 mr-2">
                      {log.action}
                    </span>
                    <span className="font-medium text-navy-900">{log.summary}</span>
                    <span className="text-slate-500 ml-2">by {log.actorEmail || 'system'}</span>
                  </div>
                  <span className="text-slate-400">{formatDate(log.createdAt)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
