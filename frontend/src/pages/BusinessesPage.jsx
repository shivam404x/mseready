import React, { useState, useEffect, useCallback } from 'react';
import { Building2, Plus, Edit3, Archive, Trash2, RotateCcw } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { LoadingSpinner } from '../components/common/LoadingSpinner.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { api, getApiErrorMessage } from '../api/client.js';
import { useBusiness } from '../context/BusinessContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const EMPTY_FORM = {
  legalName: '',
  tradeName: '',
  gstin: '',
  udyamNumber: '',
  enterpriseCategory: 'Micro',
  industry: '',
  email: '',
  phone: '',
  address: { line1: '', city: '', state: '', pincode: '' },
};

export function BusinessesPage() {
  const { refreshBusinesses } = useBusiness();
  const toast = useToast();
  const [businesses, setBusinesses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/businesses?includeArchived=${includeArchived}`);
      setBusinesses(res.data.data.businesses || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [includeArchived, toast]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (b) => {
    setEditingId(b._id);
    setForm({
      legalName: b.legalName || '',
      tradeName: b.tradeName || '',
      gstin: b.gstin || '',
      udyamNumber: b.udyamNumber || '',
      enterpriseCategory: b.enterpriseCategory || 'Micro',
      industry: b.industry || '',
      email: b.email || '',
      phone: b.phone || '',
      address: {
        line1: b.address?.line1 || '',
        city: b.address?.city || '',
        state: b.address?.state || '',
        pincode: b.address?.pincode || '',
      },
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/businesses/${editingId}`, form);
        toast.success('Business profile updated.');
      } else {
        await api.post('/businesses', form);
        toast.success('Business profile created.');
      }
      setModalOpen(false);
      await Promise.all([loadList(), refreshBusinesses()]);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveToggle = async (b) => {
    try {
      await api.patch(`/businesses/${b._id}/archive`);
      toast.success(b.isArchived ? 'Business restored.' : 'Business archived.');
      await Promise.all([loadList(), refreshBusinesses()]);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleDelete = async (b) => {
    if (!window.confirm(`Permanently delete ${b.legalName}? This only works if no transactions exist.`)) {
      return;
    }
    try {
      await api.delete(`/businesses/${b._id}`);
      toast.success('Business deleted.');
      await Promise.all([loadList(), refreshBusinesses()]);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <AppShell
      title="Business Profiles"
      subtitle="Manage your Indian MSME legal entities, GSTIN, and Udyam registration details"
      actions={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-tealbrand-600 hover:bg-tealbrand-700 text-white text-xs sm:text-sm font-semibold"
        >
          <Plus className="w-4 h-4" />
          Add Business
        </button>
      }
    >
      <div className="space-y-4">
        <div className="flex justify-end">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="rounded border-slate-300 text-tealbrand-600"
            />
            Show archived businesses
          </label>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading business profiles..." />
        ) : businesses.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No business profiles yet"
            description="Create your business entity with GSTIN & Udyam details so generated Case Packs carry complete supplier info."
            action={
              <button
                type="button"
                onClick={openCreate}
                className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold"
              >
                Create Business Profile
              </button>
            }
          />
        ) : (
          <div className="grid md:grid-cols-2 gap-5">
            {businesses.map((b) => (
              <div
                key={b._id}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-navy-900 text-base">{b.legalName}</h3>
                      {b.tradeName && (
                        <p className="text-xs text-slate-500">Trade Name: {b.tradeName}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={b.enterpriseCategory} />
                      {b.isArchived && <StatusBadge status="Archived" />}
                      {!b.isOwner && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-tealbrand-50 text-tealbrand-800 border border-tealbrand-200">
                          Shared ({b.accessRole})
                        </span>
                      )}
                    </div>
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-y-2 gap-x-4 text-xs">
                    <div>
                      <dt className="text-slate-400">GSTIN</dt>
                      <dd className="font-mono font-medium text-slate-800">{b.gstin || 'Not provided'}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Udyam Number</dt>
                      <dd className="font-mono font-medium text-slate-800">{b.udyamNumber || 'Not provided'}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Contact</dt>
                      <dd className="text-slate-700 truncate">{b.email || b.phone || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Location</dt>
                      <dd className="text-slate-700 truncate">
                        {[b.address?.city, b.address?.state].filter(Boolean).join(', ') || '—'}
                      </dd>
                    </div>
                  </dl>
                </div>

                {b.isOwner && (
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(b)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleArchiveToggle(b)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {b.isArchived ? (
                        <>
                          <RotateCcw className="w-3.5 h-3.5" /> Restore
                        </>
                      ) : (
                        <>
                          <Archive className="w-3.5 h-3.5" /> Archive
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(b)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-medium text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Business Profile' : 'Create Business Profile'}
        subtitle="Indian GSTIN and Udyam numbers are validated automatically when entered"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Legal Name *</label>
              <input
                type="text"
                required
                value={form.legalName}
                onChange={(e) => setForm({ ...form, legalName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="Shree Precision Pvt. Ltd."
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Trade Name</label>
              <input
                type="text"
                value={form.tradeName}
                onChange={(e) => setForm({ ...form, tradeName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">GSTIN (Optional)</label>
              <input
                type="text"
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
                placeholder="27AABCS1429B1Z5"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Udyam No. (Optional)</label>
              <input
                type="text"
                value={form.udyamNumber}
                onChange={(e) => setForm({ ...form, udyamNumber: e.target.value.toUpperCase() })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
                placeholder="UDYAM-MH-19-0045218"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">MSME Category</label>
              <select
                value={form.enterpriseCategory}
                onChange={(e) => setForm({ ...form, enterpriseCategory: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="Micro">Micro</option>
                <option value="Small">Small</option>
                <option value="Medium">Medium</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Business Email</label>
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
            <label className="block text-xs font-semibold text-slate-700 mb-1">Address Line 1</label>
            <input
              type="text"
              value={form.address.line1}
              onChange={(e) =>
                setForm({ ...form, address: { ...form.address, line1: e.target.value } })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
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
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Business'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
