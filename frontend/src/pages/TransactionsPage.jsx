import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FileSpreadsheet,
  Plus,
  Search,
  Edit3,
  Archive,
  Trash2,
  ArrowUpRight,
  RotateCcw,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { LoadingSpinner } from '../components/common/LoadingSpinner.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { Pagination } from '../components/common/Pagination.jsx';
import { api, getApiErrorMessage } from '../api/client.js';
import { useBusiness } from '../context/BusinessContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatInr, formatDate, toInputDate } from '../utils/format.js';

const EMPTY_TX = {
  businessId: '',
  buyerId: '',
  poNumber: '',
  invoiceNumber: '',
  invoiceAmount: '',
  paymentReceivedAmount: '0',
  invoiceDate: new Date().toISOString().slice(0, 10),
  paymentDueDate: new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10),
  status: 'Active',
  description: '',
  notes: '',
};

export function TransactionsPage() {
  const { businesses, selectedBusinessId, activeBusiness } = useBusiness();
  const toast = useToast();
  const navigate = useNavigate();

  const [transactions, setTransactions] = useState([]);
  const [buyers, setBuyers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    search: '',
    status: '',
    dateFrom: '',
    dateTo: '',
    sortBy: 'createdAt',
    sortOrder: 'desc',
    page: 1,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_TX);
  const [saving, setSaving] = useState(false);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(filters.page),
        limit: '15',
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
      });
      if (selectedBusinessId !== 'ALL') params.set('businessId', selectedBusinessId);
      if (filters.search.trim()) params.set('search', filters.search.trim());
      if (filters.status) params.set('status', filters.status);
      if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
      if (filters.dateTo) params.set('dateTo', filters.dateTo);

      const res = await api.get(`/transactions?${params.toString()}`);
      setTransactions(res.data.data.transactions || []);
      setPagination(res.data.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [selectedBusinessId, filters, toast]);

  const loadBuyersForBusiness = useCallback(async (bId) => {
    if (!bId) {
      setBuyers([]);
      return;
    }
    try {
      const res = await api.get(`/buyers?businessId=${bId}&limit=100`);
      setBuyers(res.data.data.buyers || []);
    } catch {
      setBuyers([]);
    }
  }, []);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const openCreate = async () => {
    const defaultBizId = activeBusiness?._id || businesses[0]?._id || '';
    setEditingId(null);
    await loadBuyersForBusiness(defaultBizId);
    setForm({
      ...EMPTY_TX,
      businessId: defaultBizId,
      buyerId: '',
    });
    setModalOpen(true);
  };

  const openEdit = async (tx) => {
    const bizId = tx.businessId?._id || tx.businessId;
    setEditingId(tx._id);
    await loadBuyersForBusiness(bizId);
    setForm({
      businessId: bizId,
      buyerId: tx.buyerId?._id || tx.buyerId || '',
      poNumber: tx.poNumber || '',
      invoiceNumber: tx.invoiceNumber || '',
      invoiceAmount: String(tx.invoiceAmount ?? ''),
      paymentReceivedAmount: String(tx.paymentReceivedAmount ?? 0),
      invoiceDate: toInputDate(tx.invoiceDate),
      paymentDueDate: toInputDate(tx.paymentDueDate),
      status: tx.status,
      description: tx.description || '',
      notes: tx.notes || '',
    });
    setModalOpen(true);
  };

  const handleBusinessChangeInForm = async (newBizId) => {
    setForm((f) => ({ ...f, businessId: newBizId, buyerId: '' }));
    await loadBuyersForBusiness(newBizId);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        invoiceAmount: Number(form.invoiceAmount),
        paymentReceivedAmount: Number(form.paymentReceivedAmount || 0),
      };
      if (editingId) {
        const { businessId: _b, ...updateBody } = payload;
        await api.put(`/transactions/${editingId}`, updateBody);
        toast.success('Transaction updated.');
        setModalOpen(false);
        loadTransactions();
      } else {
        const res = await api.post('/transactions', payload);
        toast.success('Transaction created.');
        setModalOpen(false);
        navigate(`/transactions/${res.data.data.transaction._id}`);
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (tx) => {
    try {
      await api.patch(`/transactions/${tx._id}/archive`);
      toast.success(tx.status === 'Archived' ? 'Transaction restored.' : 'Transaction archived.');
      loadTransactions();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleDelete = async (tx) => {
    if (
      !window.confirm(
        `Permanently delete ${tx.transactionCode} and all linked documents/payments? This cannot be undone.`
      )
    ) {
      return;
    }
    try {
      await api.delete(`/transactions/${tx._id}`);
      toast.success('Transaction deleted.');
      loadTransactions();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <AppShell
      title="Transactions & Receivables"
      subtitle="Create, filter, and manage B2B transactions, outstanding balances, and readiness status"
      actions={
        <button
          type="button"
          onClick={openCreate}
          disabled={businesses.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-tealbrand-600 hover:bg-tealbrand-700 text-white text-xs sm:text-sm font-semibold disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          New Transaction
        </button>
      }
    >
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center gap-3 justify-between">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
              placeholder="Search code, invoice #, PO #, buyer..."
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
            >
              <option value="">Active & Open (Excl. Archived)</option>
              <option value="ALL">All Including Archived</option>
              <option value="Draft">Draft</option>
              <option value="Active">Active</option>
              <option value="Partially Paid">Partially Paid</option>
              <option value="Overdue">Overdue</option>
              <option value="Paid">Paid</option>
              <option value="Archived">Archived Only</option>
            </select>

            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value, page: 1 }))}
              className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
            />
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value, page: 1 }))}
              className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
            />

            <select
              value={`${filters.sortBy}:${filters.sortOrder}`}
              onChange={(e) => {
                const [sortBy, sortOrder] = e.target.value.split(':');
                setFilters((f) => ({ ...f, sortBy, sortOrder, page: 1 }));
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
            >
              <option value="createdAt:desc">Newest Created</option>
              <option value="paymentDueDate:asc">Due Date (Earliest)</option>
              <option value="outstandingAmount:desc">Highest Outstanding</option>
              <option value="invoiceAmount:desc">Highest Invoice Value</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading transactions..." />
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={FileSpreadsheet}
            title="No transactions recorded"
            description="Create a transaction with buyer, invoice amount, and due date to start building its document pack."
            action={
              businesses.length > 0 && (
                <button
                  type="button"
                  onClick={openCreate}
                  className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold"
                >
                  Create First Transaction
                </button>
              )
            }
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                    <th className="py-3 pr-3">Code & Invoice</th>
                    <th className="py-3 pr-3">Buyer</th>
                    <th className="py-3 pr-3">Due Date</th>
                    <th className="py-3 pr-3 text-right">Invoice</th>
                    <th className="py-3 pr-3 text-right">Outstanding</th>
                    <th className="py-3 pr-3">Status</th>
                    <th className="py-3 pr-3">Docs</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((tx) => (
                    <tr key={tx._id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3">
                        <Link
                          to={`/transactions/${tx._id}`}
                          className="font-semibold text-navy-900 hover:text-tealbrand-700 underline-offset-2 hover:underline"
                        >
                          {tx.transactionCode}
                        </Link>
                        <div className="text-xs text-slate-500">
                          {tx.invoiceNumber || '—'}
                        </div>
                      </td>
                      <td className="py-3 pr-3 max-w-[200px]">
                        <div className="font-medium text-slate-800 truncate">
                          {tx.buyerId?.companyName || '—'}
                        </div>
                        <div className="text-xs font-mono text-slate-500 truncate">
                          {tx.buyerId?.gstin || ''}
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-600 whitespace-nowrap">
                        {formatDate(tx.paymentDueDate)}
                      </td>
                      <td className="py-3 pr-3 text-right font-medium tabular-nums whitespace-nowrap">
                        {formatInr(tx.invoiceAmount)}
                      </td>
                      <td className="py-3 pr-3 text-right font-semibold text-navy-900 tabular-nums whitespace-nowrap">
                        {formatInr(tx.outstandingAmount)}
                      </td>
                      <td className="py-3 pr-3">
                        <StatusBadge status={tx.status} />
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <div className="text-xs font-semibold text-tealbrand-700 tabular-nums">
                          {tx.completenessPercentage}% ({tx.documentCount})
                        </div>
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/transactions/${tx._id}`}
                            className="p-1.5 rounded-lg border border-tealbrand-200 bg-tealbrand-50 text-tealbrand-800 hover:bg-tealbrand-100"
                            title="Open Workspace"
                          >
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEdit(tx)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                            title="Edit"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleArchive(tx)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                            title={tx.status === 'Archived' ? 'Restore' : 'Archive'}
                          >
                            {tx.status === 'Archived' ? (
                              <RotateCcw className="w-3.5 h-3.5" />
                            ) : (
                              <Archive className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(tx)}
                            className="p-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              onPageChange={(p) => setFilters((f) => ({ ...f, page: p }))}
            />
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Transaction' : 'Create Transaction'}
        subtitle="Outstanding balances and payment statuses are calculated automatically"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            {!editingId && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Business *</label>
                <select
                  required
                  value={form.businessId}
                  onChange={(e) => handleBusinessChangeInForm(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {businesses.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.legalName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className={editingId ? 'sm:col-span-2' : ''}>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Buyer *</label>
              <select
                required
                value={form.buyerId}
                onChange={(e) => setForm({ ...form, buyerId: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">Select a buyer...</option>
                {buyers.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.companyName} {b.gstin ? `(${b.gstin})` : ''}
                  </option>
                ))}
              </select>
              {buyers.length === 0 && (
                <p className="text-[11px] text-amber-700 mt-1">
                  No buyers found for this business.{' '}
                  <Link to="/buyers" className="underline font-semibold">
                    Add a buyer first
                  </Link>
                  .
                </p>
              )}
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">PO Number</label>
              <input
                type="text"
                value={form.poNumber}
                onChange={(e) => setForm({ ...form, poNumber: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="PO/2026/001"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Invoice Number</label>
              <input
                type="text"
                value={form.invoiceNumber}
                onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="INV/25-26/101"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="Active">Active</option>
                <option value="Draft">Draft</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Invoice Amount (₹) *
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={form.invoiceAmount}
                onChange={(e) => setForm({ ...form, invoiceAmount: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>
            {!editingId && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Already Paid (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.paymentReceivedAmount}
                  onChange={(e) =>
                    setForm({ ...form, paymentReceivedAmount: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Invoice Date *</label>
              <input
                type="date"
                required
                value={form.invoiceDate}
                onChange={(e) => setForm({ ...form, invoiceDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Due Date *
              </label>
              <input
                type="date"
                required
                value={form.paymentDueDate}
                onChange={(e) => setForm({ ...form, paymentDueDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              placeholder="Goods or services supplied..."
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Transaction'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
