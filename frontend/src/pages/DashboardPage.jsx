import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  FileSpreadsheet,
  IndianRupee,
  AlertTriangle,
  FolderLock,
  FileWarning,
  Clock,
  Search,
  Plus,
  ArrowUpRight,
  Calendar,
  Building2,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { LoadingSpinner } from '../components/common/LoadingSpinner.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { Pagination } from '../components/common/Pagination.jsx';
import { DisclaimerBanner } from '../components/common/DisclaimerBanner.jsx';
import { api, getApiErrorMessage } from '../api/client.js';
import { useBusiness } from '../context/BusinessContext.jsx';
import { formatInr, formatDate } from '../utils/format.js';

export function DashboardPage() {
  const { selectedBusinessId, businesses, loading: bizLoading } = useBusiness();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({
    search: '',
    status: 'ALL',
    dateFrom: '',
    dateTo: '',
    sortBy: 'createdAt',
    sortOrder: 'desc',
    page: 1,
  });

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (selectedBusinessId !== 'ALL') params.set('businessId', selectedBusinessId);
      if (filters.search) params.set('search', filters.search);
      if (filters.status) params.set('status', filters.status);
      if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
      if (filters.dateTo) params.set('dateTo', filters.dateTo);
      params.set('sortBy', filters.sortBy);
      params.set('sortOrder', filters.sortOrder);
      params.set('page', String(filters.page));
      params.set('limit', '8');

      const res = await api.get(`/dashboard?${params.toString()}`);
      setData(res.data.data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load dashboard.'));
    } finally {
      setLoading(false);
    }
  }, [selectedBusinessId, filters]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const kpis = data?.kpis || {
    totalTransactions: 0,
    pendingPaymentsCount: 0,
    pendingPaymentsAmount: 0,
    overdueInvoicesCount: 0,
    totalInvoiceValue: 0,
    documentsUploaded: 0,
    incompleteDocumentRecords: 0,
  };

  const maxStatusCount = Math.max(
    1,
    ...(data?.statusBreakdown || []).map((s) => s.count)
  );

  return (
    <AppShell
      title="Dashboard"
      subtitle="Receivables summary, overdue alerts, and document readiness"
      actions={
        <Link
          to="/transactions"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-tealbrand-600 hover:bg-tealbrand-700 text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Transaction
        </Link>
      }
    >
      <div className="space-y-6">
        {businesses.length === 0 && !loading && !bizLoading && kpis.totalTransactions === 0 && (
          <div className="rounded-2xl bg-navy-900 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-bold text-lg flex items-center gap-2">
                <Building2 className="w-5 h-5 text-tealbrand-400" />
                Set up your first MSME Business Profile
              </h2>
              <p className="text-sm text-slate-300 mt-1">
                Create a business profile (or accept a client workspace invitation) to begin adding buyers, transactions, and documents.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <Link
                to="/businesses"
                className="px-4 py-2.5 rounded-xl bg-tealbrand-600 hover:bg-tealbrand-500 text-white text-sm font-semibold"
              >
                Create Business
              </Link>
              <Link
                to="/workspaces"
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold"
              >
                Check Invitations
              </Link>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        )}

        {/* Primary 4 Hero KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'Total Invoice Value',
              value: formatInr(kpis.totalInvoiceValue),
              sub: `Received ${formatInr(kpis.totalReceivedAmount || 0)}`,
              icon: IndianRupee,
              tone: 'bg-tealbrand-50 text-tealbrand-700',
            },
            {
              label: 'Pending Payments',
              value: formatInr(kpis.pendingPaymentsAmount),
              sub: `${kpis.pendingPaymentsCount} open invoices`,
              icon: IndianRupee,
              tone: 'bg-amber-50 text-amber-700',
            },
            {
              label: 'Overdue Invoices',
              value: kpis.overdueInvoicesCount,
              sub: 'Past payment due date',
              icon: AlertTriangle,
              tone: 'bg-rose-50 text-rose-600',
            },
            {
              label: 'Incomplete Records',
              value: kpis.incompleteDocumentRecords,
              sub: `${kpis.documentsUploaded} total docs uploaded`,
              icon: FileWarning,
              tone: 'bg-navy-50 text-navy-900',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-500">{card.label}</div>
                  <div className="text-2xl font-bold text-navy-900 tabular-nums mt-1.5 truncate">
                    {card.value}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">{card.sub}</div>
                </div>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.tone}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            );
          })}
        </div>

        {/* Secondary Compact Summary Strip */}
        <div className="grid grid-cols-3 gap-3 bg-white border border-slate-200/90 rounded-2xl px-5 py-3.5 text-xs sm:text-sm">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-4 h-4 text-tealbrand-600 shrink-0" />
            <span className="text-slate-500">Transactions:</span>
            <strong className="text-navy-900 tabular-nums">{kpis.totalTransactions}</strong>
          </div>
          <div className="flex items-center gap-2.5">
            <FolderLock className="w-4 h-4 text-tealbrand-600 shrink-0" />
            <span className="text-slate-500">Private Docs:</span>
            <strong className="text-navy-900 tabular-nums">{kpis.documentsUploaded}</strong>
          </div>
          <div className="flex items-center gap-2.5">
            <Building2 className="w-4 h-4 text-tealbrand-600 shrink-0" />
            <span className="text-slate-500">Active Buyers:</span>
            <strong className="text-navy-900 tabular-nums">{kpis.totalBuyers || 0}</strong>
          </div>
        </div>

        {/* Status Distribution & Upcoming Due Dates */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs">
            <h2 className="text-sm font-bold text-navy-900 mb-4">Status Breakdown</h2>
            <div className="space-y-3">
              {(data?.statusBreakdown || []).map((s) => (
                <div key={s.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{s.name}</span>
                    <span className="font-bold text-navy-900 tabular-nums">{s.count}</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        s.name === 'Paid'
                          ? 'bg-emerald-500'
                          : s.name === 'Overdue'
                          ? 'bg-rose-500'
                          : s.name === 'Partially Paid'
                          ? 'bg-amber-500'
                          : 'bg-tealbrand-600'
                      }`}
                      style={{ width: `${Math.round((s.count / maxStatusCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-navy-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-tealbrand-600" />
                Upcoming & Overdue Due Dates
              </h2>
              <Link
                to="/notifications"
                className="text-xs font-semibold text-tealbrand-700 hover:underline"
              >
                All Reminders
              </Link>
            </div>
            {(data?.upcomingDueDates || []).length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                No upcoming or overdue unpaid invoices in the next 14 days.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.upcomingDueDates.map((tx) => (
                  <Link
                    key={tx._id}
                    to={`/transactions/${tx._id}`}
                    className="py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 px-2.5 rounded-xl transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-navy-900 truncate">
                        {tx.invoiceNumber || tx.transactionCode} — {tx.buyerId?.companyName}
                      </div>
                      <div className="text-xs text-slate-500">
                        Due {formatDate(tx.paymentDueDate)} • {tx.completenessPercentage}% ready
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-sm font-bold text-navy-900 tabular-nums">
                        {formatInr(tx.outstandingAmount)}
                      </span>
                      <StatusBadge status={tx.isOverdueByDate ? 'Overdue' : tx.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Search, Filter, Sort & Recent Transactions Table */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <h2 className="text-base font-bold text-navy-900">Recent Transactions</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:flex-initial">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))
                  }
                  placeholder="Search invoice, buyer..."
                  className="w-full sm:w-52 rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-tealbrand-500"
                />
              </div>

              <select
                value={filters.status}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="Draft">Draft</option>
                <option value="Active">Active</option>
                <option value="Partially Paid">Partially Paid</option>
                <option value="Overdue">Overdue</option>
                <option value="Paid">Paid</option>
                <option value="Archived">Archived</option>
              </select>

              <input
                type="date"
                aria-label="Date from"
                value={filters.dateFrom}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, dateFrom: e.target.value, page: 1 }))
                }
                className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
              />
              <input
                type="date"
                aria-label="Date to"
                value={filters.dateTo}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, dateTo: e.target.value, page: 1 }))
                }
                className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
              />

              <select
                value={`${filters.sortBy}:${filters.sortOrder}`}
                onChange={(e) => {
                  const [sortBy, sortOrder] = e.target.value.split(':');
                  setFilters((f) => ({ ...f, sortBy, sortOrder, page: 1 }));
                }}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
              >
                <option value="createdAt:desc">Newest First</option>
                <option value="paymentDueDate:asc">Due Date (Earliest)</option>
                <option value="outstandingAmount:desc">Highest Outstanding</option>
                <option value="completenessPercentage:asc">Lowest Readiness %</option>
              </select>
            </div>
          </div>

          {loading ? (
            <LoadingSpinner label="Loading transactions..." />
          ) : (data?.recentTransactions || []).length === 0 ? (
            <EmptyState
              title="No matching transactions found"
              description="Adjust your search or create a new B2B transaction record."
              action={
                <Link
                  to="/transactions"
                  className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold"
                >
                  Go to Transactions
                </Link>
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                      <th className="py-3 pr-3">Transaction</th>
                      <th className="py-3 pr-3">Buyer</th>
                      <th className="py-3 pr-3">Due Date</th>
                      <th className="py-3 pr-3 text-right">Outstanding</th>
                      <th className="py-3 pr-3">Status</th>
                      <th className="py-3 pr-3">Readiness</th>
                      <th className="py-3 text-right">Open</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentTransactions.map((tx) => (
                      <tr key={tx._id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 pr-3">
                          <div className="font-semibold text-navy-900">{tx.transactionCode}</div>
                          <div className="text-xs text-slate-500">{tx.invoiceNumber || '—'}</div>
                        </td>
                        <td className="py-3 pr-3 font-medium text-slate-800">
                          {tx.buyerId?.companyName || '—'}
                        </td>
                        <td className="py-3 pr-3 text-xs text-slate-600 whitespace-nowrap">
                          {formatDate(tx.paymentDueDate)}
                        </td>
                        <td className="py-3 pr-3 text-right font-semibold text-navy-900 tabular-nums whitespace-nowrap">
                          {formatInr(tx.outstandingAmount)}
                        </td>
                        <td className="py-3 pr-3">
                          <StatusBadge status={tx.status} />
                        </td>
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2">
                            <div className="w-14 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                              <div
                                className="h-full bg-tealbrand-600 rounded-full"
                                style={{ width: `${tx.completenessPercentage}%` }}
                              />
                            </div>
                            <span className="text-xs font-semibold text-slate-700 tabular-nums">
                              {tx.completenessPercentage}%
                            </span>
                          </div>
                        </td>
                        <td className="py-3 text-right">
                          <Link
                            to={`/transactions/${tx._id}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-tealbrand-700 hover:text-tealbrand-800"
                          >
                            Open <ArrowUpRight className="w-3.5 h-3.5" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={data.pagination.page}
                totalPages={data.pagination.totalPages}
                total={data.pagination.total}
                onPageChange={(p) => setFilters((f) => ({ ...f, page: p }))}
              />
            </>
          )}
        </div>

        {/* Recent Activity + Compact Scope Notice */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-navy-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-tealbrand-600" />
              Recent Activity
            </h2>
            <Link to="/timeline" className="text-xs font-semibold text-tealbrand-700 hover:underline">
              Full Timeline
            </Link>
          </div>
          {(data?.recentActivity || []).length === 0 ? (
            <p className="text-sm text-slate-500">No timeline events logged yet.</p>
          ) : (
            <div className="space-y-2.5">
              {data.recentActivity.map((ev) => (
                <div
                  key={ev._id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-2 border-b border-slate-100 last:border-0 text-sm"
                >
                  <div>
                    <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold mr-2">
                      {ev.eventType}
                    </span>
                    <span className="font-medium text-navy-900">{ev.title}</span>
                    {ev.transactionId && (
                      <Link
                        to={`/transactions/${ev.transactionId._id}`}
                        className="ml-2 text-xs text-tealbrand-700 hover:underline"
                      >
                        ({ev.transactionId.transactionCode})
                      </Link>
                    )}
                  </div>
                  <span className="text-xs text-slate-400">{formatDate(ev.eventDate)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <DisclaimerBanner compact />
      </div>
    </AppShell>
  );
}
