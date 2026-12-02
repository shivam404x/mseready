import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Users, Plus, Search, Edit3, Archive, Trash2, History, RotateCcw } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { LoadingSpinner } from '../components/common/LoadingSpinner.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { Pagination } from '../components/common/Pagination.jsx';
import { api, getApiErrorMessage } from '../api/client.js';
import { useBusiness } from '../context/BusinessContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatInr, formatDate } from '../utils/format.js';

const EMPTY_BUYER = {
  businessId: '',
  companyName: '',
  gstin: '',
  contactPerson: '',
  email: '',
  phone: '',
  address: { line1: '', city: '', state: '', pincode: '' },
  notes: '',
};

export function BuyersPage() {
  const { businesses, selectedBusinessId, activeBusiness } = useBusiness();
  const toast = useToast();

  const [buyers, setBuyers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_BUYER);
  const [saving, setSaving] = useState(false);

  const [historyBuyer, setHistoryBuyer] = useState(null);
  const [historyTx, setHistoryTx] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadBuyers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '15',
        includeArchived: String(includeArchived),
      });
      if (selectedBusinessId !== 'ALL') params.set('businessId', selectedBusinessId);
      if (search.trim()) params.set('search', search.trim());

      const res = await api.get(`/buyers?${params.toString()}`);
      setBuyers(res.data.data.buyers || []);
      setPagination(res.data.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [selectedBusinessId, search, includeArchived, page, toast]);

  useEffect(() => {
    loadBuyers();
  }, [loadBuyers]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_BUYER,
      businessId: activeBusiness?._id || businesses[0]?._id || '',
    });
    setModalOpen(true);
  };

  const openEdit = (b) => {
    setEditingId(b._id);
    setForm({
      businessId: b.businessId?._id || b.businessId,
      companyName: b.companyName || '',
      gstin: b.gstin || '',
      contactPerson: b.contactPerson || '',
      email: b.email || '',
      phone: b.phone || '',
      address: {
        line1: b.address?.line1 || '',
        city: b.address?.city || '',
        state: b.address?.state || '',
        pincode: b.address?.pincode || '',
      },
      notes: b.notes || '',
    });
    setModalOpen(true);
  };

  const openHistory = async (b) => {
    setHistoryBuyer(b);
    setHistoryLoading(true);
    try {
      const res = await api.get(`/buyers/${b._id}`);
      setHistoryTx(res.data.data.transactions || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        const { businessId: _b, ...payload } = form;
        await api.put(`/buyers/${editingId}`, payload);
        toast.success('Buyer record updated.');
      } else {
        await api.post('/buyers', form);
        toast.success('Buyer added.');
      }
      setModalOpen(false);
      loadBuyers();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (b) => {
    try {
      await api.patch(`/buyers/${b._id}/archive`);
      toast.success(b.isArchived ? 'Buyer restored.' : 'Buyer archived.');
      loadBuyers();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleDelete = async (b) => {
    if (!window.confirm(`Delete buyer ${b.companyName}? Buyers with transactions must be archived.`)) {
      return;
    }
    try {
      await api.delete(`/buyers/${b._id}`);
      toast.success('Buyer deleted.');
      loadBuyers();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <AppShell
      title="Buyers Directory"
      subtitle="Manage B2B buyer companies, Indian GSTINs, contacts, and transaction histories"
      actions={
        <button
          type="button"
          onClick={openCreate}
          disabled={businesses.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-tealbrand-600 hover:bg-tealbrand-700 text-white text-xs sm:text-sm font-semibold disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          Add Buyer
        </button>
      }
    >
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search buyer name, GSTIN, contact, email..."
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-tealbrand-500"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => {
                setIncludeArchived(e.target.checked);
                setPage(1);
              }}
              className="rounded border-slate-300 text-tealbrand-600"
            />
            Include archived buyers
          </label>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading buyers..." />
        ) : buyers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No buyers found"
            description="Add your first B2B buyer to start tracking invoices, payments, and supporting proofs."
            action={
              businesses.length > 0 && (
                <button
                  type="button"
                  onClick={openCreate}
                  className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold"
                >
                  Add Buyer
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
                    <th className="py-3 pr-4">Company & GSTIN</th>
                    <th className="py-3 pr-4">Contact</th>
                    <th className="py-3 pr-4">Location</th>
                    <th className="py-3 pr-4 text-right">Txns</th>
                    <th className="py-3 pr-4 text-right">Outstanding</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {buyers.map((b) => (
                    <tr key={b._id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pr-4">
                        <div className="font-semibold text-navy-900 flex items-center gap-2">
                          {b.companyName}
                          {b.isArchived && <StatusBadge status="Archived" />}
                        </div>
                        <div className="text-xs font-mono text-slate-500">
                          {b.gstin || 'No GSTIN'}
                        </div>
                      </td>
                      <td className="py-3.5 pr-4 text-xs">
                        <div className="font-medium text-slate-800">{b.contactPerson || '—'}</div>
                        <div className="text-slate-500">{b.email || b.phone || '—'}</div>
                      </td>
                      <td className="py-3.5 pr-4 text-xs text-slate-600">
                        {[b.address?.city, b.address?.state].filter(Boolean).join(', ') || '—'}
                      </td>
                      <td className="py-3.5 pr-4 text-right font-medium tabular-nums">
                        {b.stats?.transactionCount || 0}
                      </td>
                      <td className="py-3.5 pr-4 text-right font-semibold text-navy-900 tabular-nums">
                        {formatInr(b.stats?.totalOutstanding || 0)}
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openHistory(b)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                            title="Transaction History"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(b)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                            title="Edit Buyer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleArchive(b)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                            title={b.isArchived ? 'Restore' : 'Archive'}
                          >
                            {b.isArchived ? (
                              <RotateCcw className="w-3.5 h-3.5" />
                            ) : (
                              <Archive className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(b)}
                            className="p-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50"
                            title="Delete Buyer"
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
              onPageChange={setPage}
            />
          </div>
        )}
      </div>

      {/* Create / Edit Buyer Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Buyer Record' : 'Add Buyer'}
        subtitle="Indian GSTIN is validated when provided"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editingId && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Business *</label>
              <select
                required
                value={form.businessId}
                onChange={(e) => setForm({ ...form, businessId: e.target.value })}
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

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name *</label>
              <input
                type="text"
                required
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">GSTIN (Optional)</label>
              <input
                type="text"
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
                placeholder="27AAACA8891K1Z2"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Person</label>
              <input
                type="text"
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
            <input
              type="text"
              placeholder="Street / Industrial Area"
              value={form.address.line1}
              onChange={(e) =>
                setForm({ ...form, address: { ...form.address, line1: e.target.value } })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm mb-2"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                placeholder="City"
                value={form.address.city}
                onChange={(e) =>
                  setForm({ ...form, address: { ...form.address, city: e.target.value } })
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="State"
                value={form.address.state}
                onChange={(e) =>
                  setForm({ ...form, address: { ...form.address, state: e.target.value } })
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="PIN Code"
                value={form.address.pincode}
                onChange={(e) =>
                  setForm({ ...form, address: { ...form.address, pincode: e.target.value } })
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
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
              {saving ? 'Saving...' : editingId ? 'Update Buyer' : 'Create Buyer'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Buyer Transaction History Modal */}
      <Modal
        open={Boolean(historyBuyer)}
        onClose={() => setHistoryBuyer(null)}
        title={`Transaction History — ${historyBuyer?.companyName || ''}`}
        subtitle={historyBuyer?.gstin || 'No GSTIN'}
        maxWidth="max-w-2xl"
      >
        {historyLoading ? (
          <LoadingSpinner label="Loading buyer history..." />
        ) : historyTx.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            No transactions recorded with this buyer yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {historyTx.map((tx) => (
              <Link
                key={tx._id}
                to={`/transactions/${tx._id}`}
                onClick={() => setHistoryBuyer(null)}
                className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50 px-2 rounded-lg"
              >
                <div>
                  <div className="font-semibold text-navy-900 text-sm">
                    {tx.transactionCode} {tx.invoiceNumber ? `• ${tx.invoiceNumber}` : ''}
                  </div>
                  <div className="text-xs text-slate-500">
                    Invoice: {formatDate(tx.invoiceDate)} • Due: {formatDate(tx.paymentDueDate)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-navy-900 tabular-nums">
                    {formatInr(tx.outstandingAmount)}
                  </div>
                  <StatusBadge status={tx.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
