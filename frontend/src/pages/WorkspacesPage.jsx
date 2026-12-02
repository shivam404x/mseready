import React, { useState, useEffect, useCallback } from 'react';
import { Briefcase, UserPlus, ShieldOff, Check, X, Download } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.jsx';
import { LoadingSpinner } from '../components/common/LoadingSpinner.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { api, getApiErrorMessage } from '../api/client.js';
import { useBusiness } from '../context/BusinessContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export function WorkspacesPage() {
  const { refreshBusinesses, setSelectedBusinessId } = useBusiness();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    businessId: '',
    invitedEmail: '',
    role: 'accountant',
    permissions: {
      viewTransactions: true,
      editTransactions: false,
      uploadDocuments: true,
      exportCasePack: true,
      manageBuyers: false,
    },
  });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/workspaces');
      setData(res.data.data);
      if (res.data.data.ownedBusinesses?.length > 0) {
        setInviteForm((f) => ({
          ...f,
          businessId: f.businessId || res.data.data.ownedBusinesses[0]._id,
        }));
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleInvite = async (e) => {
    e.preventDefault();
    try {
      await api.post('/workspaces/invite', inviteForm);
      toast.success(`Invitation sent to ${inviteForm.invitedEmail}.`);
      setInviteOpen(false);
      setInviteForm((f) => ({ ...f, invitedEmail: '' }));
      loadOverview();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleRespondInvite = async (id, action) => {
    try {
      await api.post(`/workspaces/invitations/${id}/respond`, { action });
      toast.success(action === 'accept' ? 'Client workspace access accepted.' : 'Invitation declined.');
      await Promise.all([loadOverview(), refreshBusinesses()]);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleRevoke = async (id) => {
    if (!window.confirm('Immediately revoke this member’s access to your business workspace?')) {
      return;
    }
    try {
      await api.post(`/workspaces/memberships/${id}/revoke`);
      toast.success('Access revoked immediately.');
      loadOverview();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleTogglePermission = async (m, key) => {
    try {
      await api.patch(`/workspaces/memberships/${m._id}`, {
        permissions: {
          ...m.permissions,
          [key]: !m.permissions?.[key],
        },
      });
      toast.success('Workspace permissions updated.');
      loadOverview();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleExportClientCsv = async (businessId, name) => {
    try {
      const res = await api.get(`/workspaces/clients/${businessId}/export-csv`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `MSEReady-Summary-${name.replace(/[^a-zA-Z0-9_-]/g, '_')}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Client transaction summary CSV exported.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <AppShell
      title="Professional Accountant & Advisor Workspace"
      subtitle="Explicitly invite advisors with granular permissions or manage authorized client businesses"
      actions={
        data?.ownedBusinesses?.length > 0 && (
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-tealbrand-600 hover:bg-tealbrand-700 text-white text-xs sm:text-sm font-semibold"
          >
            <UserPlus className="w-4 h-4" />
            Invite Accountant / Advisor
          </button>
        )
      }
    >
      {loading ? (
        <LoadingSpinner label="Loading workspace memberships..." />
      ) : (
        <div className="space-y-6">
          {/* Pending Invitations for current user */}
          {(data?.pendingInvites || []).length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-3">
              <h2 className="font-bold text-amber-900 text-sm">
                Pending Client Workspace Invitations
              </h2>
              <div className="space-y-2.5">
                {data.pendingInvites.map((inv) => (
                  <div
                    key={inv._id}
                    className="bg-white rounded-xl border border-amber-200 p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-semibold text-navy-900 text-sm">
                        {inv.businessId?.legalName}
                      </div>
                      <div className="text-xs text-slate-600">
                        Invited by {inv.invitedBy?.name} ({inv.invitedBy?.email}) • Role: {inv.role}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRespondInvite(inv._id, 'accept')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-tealbrand-600 text-white text-xs font-semibold"
                      >
                        <Check className="w-3.5 h-3.5" /> Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespondInvite(inv._id, 'decline')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700"
                      >
                        <X className="w-3.5 h-3.5" /> Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Authorized Client Workspaces (for Accountants / Collaborators) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-tealbrand-600" />
              <div>
                <h2 className="font-bold text-navy-900">Authorized Client Workspaces</h2>
                <p className="text-xs text-slate-500">
                  Accountants only see client businesses after an owner sends an explicit invitation and you accept it.
                </p>
              </div>
            </div>

            {(data?.clientWorkspaces || []).length === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                No external client businesses are currently shared with your account.
              </p>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {data.clientWorkspaces.map((cw) => (
                  <div
                    key={cw._id}
                    className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-navy-900">
                            {cw.businessId?.legalName}
                          </h3>
                          <p className="text-xs font-mono text-slate-500">
                            {cw.businessId?.gstin || 'No GSTIN'} • {cw.businessId?.enterpriseCategory}
                          </p>
                        </div>
                        <StatusBadge status={cw.status} />
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                        {Object.entries(cw.permissions || {})
                          .filter(([, allowed]) => allowed)
                          .map(([perm]) => (
                            <span
                              key={perm}
                              className="px-2 py-0.5 rounded-md bg-tealbrand-50 text-tealbrand-800 border border-tealbrand-200"
                            >
                              {perm}
                            </span>
                          ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBusinessId(cw.businessId._id);
                          toast.info(`Switched active scope to ${cw.businessId.legalName}`);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-navy-900 text-white text-xs font-semibold"
                      >
                        Scope Workspace
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleExportClientCsv(cw.businessId._id, cw.businessId.legalName)
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="w-3.5 h-3.5" /> Export CSV Summary
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Owned Business Sharing & Revocation */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <h2 className="font-bold text-navy-900">Shared Access Granted on Your Businesses</h2>
            {(data?.ownedMemberships || []).length === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                You haven’t shared your business data with any accountant or advisor yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                      <th className="py-2.5 pr-4">Advisor / Email</th>
                      <th className="py-2.5 pr-4">Business</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 pr-4">Granular Permissions</th>
                      <th className="py-2.5 text-right">Revoke</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.ownedMemberships.map((m) => (
                      <tr key={m._id}>
                        <td className="py-3 pr-4">
                          <div className="font-semibold text-navy-900">
                            {m.userId?.name || 'Pending Registration'}
                          </div>
                          <div className="text-xs text-slate-500">{m.invitedEmail}</div>
                        </td>
                        <td className="py-3 pr-4 text-xs font-medium">
                          {m.businessId?.legalName}
                        </td>
                        <td className="py-3 pr-4">
                          <StatusBadge status={m.status} />
                        </td>
                        <td className="py-3 pr-4">
                          {m.status !== 'revoked' ? (
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                ['viewTransactions', 'View Txns'],
                                ['editTransactions', 'Edit Txns'],
                                ['uploadDocuments', 'Upload Docs'],
                                ['exportCasePack', 'Export PDF'],
                                ['manageBuyers', 'Manage Buyers'],
                              ].map(([key, label]) => (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => handleTogglePermission(m, key)}
                                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                                    m.permissions?.[key]
                                      ? 'bg-tealbrand-50 text-tealbrand-800 border-tealbrand-300'
                                      : 'bg-slate-50 text-slate-400 border-slate-200'
                                  }`}
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">Access revoked</span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          {m.status !== 'revoked' && (
                            <button
                              type="button"
                              onClick={() => handleRevoke(m._id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50"
                            >
                              <ShieldOff className="w-3.5 h-3.5" /> Revoke
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite Accountant or Advisor"
        subtitle="Access is granted strictly to the selected business only after they accept"
      >
        <form onSubmit={handleInvite} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Business *</label>
            <select
              required
              value={inviteForm.businessId}
              onChange={(e) => setInviteForm({ ...inviteForm, businessId: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {(data?.ownedBusinesses || []).map((b) => (
                <option key={b._id} value={b._id}>
                  {b.legalName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Accountant / Advisor Email *
            </label>
            <input
              type="email"
              required
              value={inviteForm.invitedEmail}
              onChange={(e) => setInviteForm({ ...inviteForm, invitedEmail: e.target.value })}
              placeholder="ca@advisoryfirm.in"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">Permissions</label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                ['viewTransactions', 'View Transactions'],
                ['editTransactions', 'Edit & Record Payments'],
                ['uploadDocuments', 'Upload Documents'],
                ['exportCasePack', 'Export Case Pack PDF'],
                ['manageBuyers', 'Manage Buyers'],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={inviteForm.permissions[key]}
                    onChange={(e) =>
                      setInviteForm({
                        ...inviteForm,
                        permissions: {
                          ...inviteForm.permissions,
                          [key]: e.target.checked,
                        },
                      })
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-navy-900 text-white text-sm font-semibold"
            >
              Send Invitation
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
