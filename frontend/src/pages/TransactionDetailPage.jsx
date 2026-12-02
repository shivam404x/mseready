import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  FileArchive,
  Upload,
  Eye,
  Trash2,
  Edit3,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Clock,
  IndianRupee,
  BellRing,
  History,
  FileText,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { DisclaimerBanner } from '../components/common/DisclaimerBanner.jsx';
import { LoadingSpinner } from '../components/common/LoadingSpinner.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { api, getApiErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatInr, formatDate, formatBytes, toInputDate } from '../utils/format.js';

const DOCUMENT_CATEGORIES = [
  'Purchase Order',
  'Invoice',
  'Delivery Challan',
  'E-way Bill',
  'Delivery Proof',
  'Buyer Acknowledgement',
  'Email Correspondence',
  'Payment Proof',
  'Other Supporting Documents',
];

const TIMELINE_TYPES = [
  'Purchase order created',
  'Invoice generated',
  'Goods dispatched',
  'Delivery completed',
  'Buyer acknowledgement received',
  'Payment due date',
  'Payment received',
  'Follow-up reminder sent',
  'Additional document uploaded',
  'Note added',
];

const PAYMENT_METHODS = [
  'NEFT',
  'RTGS',
  'IMPS',
  'UPI',
  'Bank Transfer',
  'Cheque',
  'Demand Draft',
  'Cash',
  'Other',
];

export function TransactionDetailPage() {
  const { id } = useParams();
  const toast = useToast();
  const fileInputRef = useRef(null);
  const replaceInputRef = useRef(null);

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('checklist');

  // Upload state
  const [dragActive, setDragActive] = useState(false);
  const [uploadCategory, setUploadCategory] = useState('Invoice');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploading, setUploading] = useState(false);

  // Preview / Rename / Replace modals
  const [previewDoc, setPreviewDoc] = useState(null);
  const [renameDoc, setRenameDoc] = useState(null);
  const [renameForm, setRenameForm] = useState({ title: '', category: 'Invoice', notes: '' });
  const [replacingDocId, setReplacingDocId] = useState(null);

  // Payment modal
  const [payModal, setPayModal] = useState(false);
  const [payForm, setPayForm] = useState({
    amount: '',
    paymentDate: new Date().toISOString().slice(0, 10),
    method: 'NEFT',
    referenceNumber: '',
    notes: '',
  });

  // Timeline modals
  const [eventModal, setEventModal] = useState(false);
  const [eventForm, setEventForm] = useState({
    eventType: 'Note added',
    title: '',
    description: '',
    eventDate: new Date().toISOString().slice(0, 10),
  });
  const [correctEvent, setCorrectEvent] = useState(null);
  const [correctForm, setCorrectForm] = useState({
    eventType: '',
    title: '',
    description: '',
    eventDate: '',
    reason: '',
  });

  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingZip, setExportingZip] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/transactions/${id}`);
      setDetail(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleFilesUpload = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('transactionId', id);
      fd.append('category', uploadCategory);
      if (uploadTitle.trim()) fd.append('title', uploadTitle.trim());
      for (const f of files) {
        fd.append('files', f);
      }

      await api.post('/documents/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(`Uploaded ${files.length} file(s) to private vault.`);
      setUploadTitle('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      loadDetail();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const openSignedAccess = async (doc, disposition) => {
    try {
      const res = await api.get(`/documents/${doc._id}/signed-url?disposition=${disposition}`);
      const { signedUrl, mimeType, originalFilename, expiresInSeconds } = res.data.data;
      if (disposition === 'inline') {
        setPreviewDoc({ signedUrl, mimeType, originalFilename, title: doc.title, expiresInSeconds });
      } else {
        window.open(signedUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleRenameSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/documents/${renameDoc._id}`, renameForm);
      toast.success('Document updated.');
      setRenameDoc(null);
      loadDetail();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleReplaceFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !replacingDocId) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      await api.post(`/documents/${replacingDocId}/replace`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Document replaced (prior version preserved in history).');
      setReplacingDocId(null);
      loadDetail();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      if (replaceInputRef.current) replaceInputRef.current.value = '';
    }
  };

  const handleDeleteDoc = async (doc) => {
    if (!window.confirm(`Delete "${doc.title}" permanently?`)) return;
    try {
      await api.delete(`/documents/${doc._id}`);
      toast.success('Document deleted.');
      loadDetail();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/payments/transaction/${id}`, {
        ...payForm,
        amount: Number(payForm.amount),
      });
      toast.success('Payment recorded and balance updated.');
      setPayModal(false);
      setPayForm({
        amount: '',
        paymentDate: new Date().toISOString().slice(0, 10),
        method: 'NEFT',
        referenceNumber: '',
        notes: '',
      });
      loadDetail();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleDeletePayment = async (pId) => {
    if (!window.confirm('Remove this payment entry and recalculate outstanding balance?')) return;
    try {
      await api.delete(`/payments/${pId}`);
      toast.success('Payment removed.');
      loadDetail();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleAddEvent = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/timeline/transaction/${id}`, eventForm);
      toast.success('Timeline event added.');
      setEventModal(false);
      setEventForm({
        eventType: 'Note added',
        title: '',
        description: '',
        eventDate: new Date().toISOString().slice(0, 10),
      });
      loadDetail();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleCorrectEvent = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/timeline/${correctEvent._id}`, correctForm);
      toast.success('Timeline event corrected (audit trail preserved).');
      setCorrectEvent(null);
      loadDetail();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleLogFollowUp = async () => {
    const note = window.prompt('Add follow-up reminder note:', 'Payment reminder sent to buyer accounts team.');
    if (note === null) return;
    try {
      await api.post(`/transactions/${id}/follow-up`, { note });
      toast.success('Follow-up logged to timeline.');
      loadDetail();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const downloadBlobEndpoint = async (endpoint, filename, setBusy) => {
    setBusy(true);
    try {
      const res = await api.get(endpoint, { responseType: 'blob' });
      const blobUrl = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Export failed.'));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <AppShell title="Transaction Workspace">
        <LoadingSpinner label="Loading transaction workspace..." />
      </AppShell>
    );
  }

  if (!detail?.transaction) {
    return (
      <AppShell title="Transaction Not Found">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
          <p className="text-slate-600 mb-4">Unable to load this transaction.</p>
          <Link to="/transactions" className="text-tealbrand-700 font-semibold underline">
            Back to Transactions
          </Link>
        </div>
      </AppShell>
    );
  }

  const { transaction: tx, business, buyer, documents, payments, timeline, checklist, access } = detail;
  const canEdit = access?.isOwner || access?.permissions?.editTransactions;
  const canUpload = access?.isOwner || access?.permissions?.uploadDocuments;
  const canExport = access?.isOwner || access?.permissions?.exportCasePack;

  return (
    <AppShell
      title={`${tx.transactionCode} ${tx.invoiceNumber ? `• ${tx.invoiceNumber}` : ''}`}
      subtitle={`${buyer?.companyName || 'Buyer'} • Supplier: ${business?.tradeName || business?.legalName}`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={handleLogFollowUp}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
            >
              <BellRing className="w-3.5 h-3.5" />
              Log Follow-Up
            </button>
          )}
          {canExport && (
            <>
              <button
                type="button"
                disabled={exportingPdf}
                onClick={() =>
                  downloadBlobEndpoint(
                    `/transactions/${id}/case-pack/pdf`,
                    `MSEReady-CasePack-${tx.transactionCode}.pdf`,
                    setExportingPdf
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" />
                {exportingPdf ? 'Building PDF...' : 'Case Pack PDF'}
              </button>
              {documents.length > 0 && (
                <button
                  type="button"
                  disabled={exportingZip}
                  onClick={() =>
                    downloadBlobEndpoint(
                      `/transactions/${id}/case-pack/attachments`,
                      `MSEReady-Attachments-${tx.transactionCode}.zip`,
                      setExportingZip
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-tealbrand-600 hover:bg-tealbrand-700 text-white text-xs font-semibold disabled:opacity-60"
                >
                  <FileArchive className="w-3.5 h-3.5" />
                  {exportingZip ? 'Zipping...' : 'Attachments ZIP'}
                </button>
              )}
            </>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/transactions"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy-900"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Transactions
          </Link>
          <StatusBadge status={tx.status} />
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs text-slate-500">Invoice Amount</div>
            <div className="text-lg font-bold text-navy-900 tabular-nums mt-1">
              {formatInr(tx.invoiceAmount)}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs text-slate-500">Received Amount</div>
            <div className="text-lg font-bold text-emerald-700 tabular-nums mt-1">
              {formatInr(tx.paymentReceivedAmount)}
            </div>
          </div>
          <div className="bg-white border border-rose-200 bg-rose-50/30 rounded-2xl p-4">
            <div className="text-xs text-rose-700">Outstanding Balance</div>
            <div className="text-lg font-bold text-rose-800 tabular-nums mt-1">
              {formatInr(tx.outstandingAmount)}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs text-slate-500">Invoice / Due Date</div>
            <div className="text-xs font-semibold text-navy-900 mt-1.5">
              Inv: {formatDate(tx.invoiceDate)}
            </div>
            <div className="text-xs font-semibold text-slate-600">
              Due: {formatDate(tx.paymentDueDate)}
            </div>
          </div>
          <div className="bg-white border border-tealbrand-200 bg-tealbrand-50/40 rounded-2xl p-4">
            <div className="text-xs text-tealbrand-800">Record Completeness</div>
            <div className="text-lg font-bold text-tealbrand-800 tabular-nums mt-1">
              {checklist.completenessPercentage}%
            </div>
            <div className="text-[11px] text-tealbrand-700">
              {checklist.completedCount}/{checklist.totalApplicableCount} expected categories
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-slate-200 flex flex-wrap gap-2">
          {[
            { id: 'checklist', label: `Completeness Checklist (${checklist.completenessPercentage}%)` },
            { id: 'documents', label: `Documents (${documents.length})` },
            { id: 'timeline', label: `Timeline (${timeline.length})` },
            { id: 'payments', label: `Payments (${payments.length})` },
            { id: 'details', label: 'Party & Notes' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-tealbrand-600 text-navy-900'
                  : 'border-transparent text-slate-500 hover:text-navy-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: Rule-Based Checklist */}
        {activeTab === 'checklist' && (
          <div className="space-y-4">
            <DisclaimerBanner text={checklist.disclaimer} />
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-navy-900">Document Completeness Checklist</h2>
                  <p className="text-xs text-slate-500">
                    Tracks presence of uploaded commercial records only (not legal sufficiency).
                  </p>
                </div>
                <span className="text-sm font-bold text-tealbrand-700">
                  {checklist.completedCount} of {checklist.totalApplicableCount} applicable uploaded
                </span>
              </div>

              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-tealbrand-600 rounded-full transition-all"
                  style={{ width: `${checklist.completenessPercentage}%` }}
                />
              </div>

              <div className="divide-y divide-slate-100">
                {checklist.items.map((item) => (
                  <div
                    key={item.key}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      {item.status === 'Available' ? (
                        <CheckCircle2 className="w-5 h-5 text-tealbrand-600 shrink-0 mt-0.5" />
                      ) : item.status === 'Missing' ? (
                        <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                      ) : (
                        <FileText className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="font-semibold text-sm text-navy-900">
                          {item.label}{' '}
                          <span className="text-[11px] font-normal text-slate-500">
                            ({item.importance})
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{item.guidance}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <StatusBadge status={item.status} />
                      {item.status === 'Missing' && canUpload && (
                        <button
                          type="button"
                          onClick={() => {
                            setUploadCategory(item.category);
                            setActiveTab('documents');
                          }}
                          className="text-xs font-semibold text-tealbrand-700 hover:underline"
                        >
                          Upload now
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Document Management */}
        {activeTab === 'documents' && (
          <div className="space-y-5">
            {canUpload && (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  handleFilesUpload(e.dataTransfer.files);
                }}
                className={`rounded-2xl border-2 border-dashed p-6 transition-colors ${
                  dragActive
                    ? 'border-tealbrand-600 bg-tealbrand-50'
                    : 'border-slate-300 bg-white'
                }`}
              >
                <div className="grid sm:grid-cols-3 gap-3 mb-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Document Category *
                    </label>
                    <select
                      value={uploadCategory}
                      onChange={(e) => setUploadCategory(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      {DOCUMENT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Document Title (Optional — defaults to filename)
                    </label>
                    <input
                      type="text"
                      value={uploadTitle}
                      onChange={(e) => setUploadTitle(e.target.value)}
                      placeholder="e.g., Signed Tax Invoice #0412"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="text-center py-4">
                  <Upload className="w-8 h-8 text-tealbrand-600 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-navy-900">
                    Drag & drop PDF, JPG, JPEG, or PNG files here
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Files are validated by signature and stored privately (never publicly exposed).
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => handleFilesUpload(e.target.files)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-3 px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800 disabled:opacity-60"
                  >
                    {uploading ? 'Uploading...' : 'Select Files to Upload'}
                  </button>
                </div>
              </div>
            )}

            <input
              ref={replaceInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleReplaceFile}
              className="hidden"
            />

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
              <h3 className="font-bold text-navy-900 mb-3">Uploaded Transaction Documents</h3>
              {documents.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  No documents uploaded yet. Upload your Purchase Order, Tax Invoice, or Delivery Proof above.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {documents.map((doc) => (
                    <div
                      key={doc._id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-navy-50 text-navy-900 text-[11px] font-semibold">
                            {doc.category}
                          </span>
                          <span className="font-semibold text-sm text-navy-900">{doc.title}</span>
                          <span className="text-[11px] text-slate-400">v{doc.version || 1}</span>
                        </div>
                        <div className="text-xs text-slate-500 mt-1">
                          {doc.originalFilename} • {formatBytes(doc.sizeBytes)} • Uploaded{' '}
                          {formatDate(doc.createdAt)} by {doc.uploadedBy?.name || 'User'}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openSignedAccess(doc, 'inline')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="w-3.5 h-3.5" /> Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => openSignedAccess(doc, 'attachment')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Download className="w-3.5 h-3.5" /> Download
                        </button>
                        {canUpload && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setRenameDoc(doc);
                                setRenameForm({
                                  title: doc.title,
                                  category: doc.category,
                                  notes: doc.notes || '',
                                });
                              }}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                              title="Rename / Edit Category"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setReplacingDocId(doc._id);
                                replaceInputRef.current?.click();
                              }}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                              title="Replace File (Keep Version History)"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDoc(doc)}
                              className="p-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Chronological Timeline */}
        {activeTab === 'timeline' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-navy-900">Chronological Transaction Timeline</h3>
                <p className="text-xs text-slate-500">
                  All corrections preserve prior event details in an immutable audit history.
                </p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setEventModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-navy-900 text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Event / Note
                </button>
              )}
            </div>

            {timeline.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">No events recorded yet.</p>
            ) : (
              <div className="relative pl-6 border-l-2 border-slate-200 space-y-5">
                {timeline.map((ev) => (
                  <div key={ev._id} className="relative">
                    <span className="w-3 h-3 rounded-full bg-tealbrand-600 border-2 border-white absolute -left-[31px] top-1.5" />
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-tealbrand-700">
                            {formatDate(ev.eventDate)}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                            {ev.eventType}
                          </span>
                          {ev.isCorrected && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                              Corrected ({ev.correctionHistory?.length || 1}x)
                            </span>
                          )}
                        </div>
                        <div className="font-semibold text-sm text-navy-900 mt-1">{ev.title}</div>
                        {ev.description && (
                          <p className="text-xs text-slate-600 mt-0.5">{ev.description}</p>
                        )}
                      </div>

                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            setCorrectEvent(ev);
                            setCorrectForm({
                              eventType: ev.eventType,
                              title: ev.title,
                              description: ev.description || '',
                              eventDate: toInputDate(ev.eventDate),
                              reason: '',
                            });
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-navy-900"
                        >
                          <History className="w-3.5 h-3.5" /> Correct
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: Payment Ledger */}
        {activeTab === 'payments' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-navy-900">Payment Tracking Ledger</h3>
                <p className="text-xs text-slate-500">
                  Record multiple partial or full payments against this invoice.
                </p>
              </div>
              {canEdit && tx.outstandingAmount > 0 && (
                <button
                  type="button"
                  onClick={() => setPayModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-tealbrand-600 text-white text-xs font-semibold hover:bg-tealbrand-700"
                >
                  <IndianRupee className="w-3.5 h-3.5" /> Record Payment
                </button>
              )}
            </div>

            {payments.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No payment receipts recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                      <th className="py-2.5 pr-4">Date</th>
                      <th className="py-2.5 pr-4">Method</th>
                      <th className="py-2.5 pr-4">Reference / UTR</th>
                      <th className="py-2.5 pr-4 text-right">Amount</th>
                      <th className="py-2.5 pr-4">Notes</th>
                      {canEdit && <th className="py-2.5 text-right">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments.map((p) => (
                      <tr key={p._id}>
                        <td className="py-3 pr-4 text-xs">{formatDate(p.paymentDate)}</td>
                        <td className="py-3 pr-4 text-xs font-medium">{p.method}</td>
                        <td className="py-3 pr-4 text-xs font-mono text-slate-600">
                          {p.referenceNumber || '—'}
                        </td>
                        <td className="py-3 pr-4 text-right font-bold text-emerald-700 tabular-nums">
                          {formatInr(p.amount)}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600">{p.notes || '—'}</td>
                        {canEdit && (
                          <td className="py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeletePayment(p._id)}
                              className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                              title="Remove payment entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: Party Details & Notes */}
        {activeTab === 'details' && (
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2 text-sm">
              <h3 className="font-bold text-navy-900 mb-3">Supplier & Buyer Information</h3>
              <div>
                <span className="text-xs text-slate-400 block">Supplier Business</span>
                <span className="font-semibold text-navy-900">{business?.legalName}</span>
                {business?.gstin && (
                  <span className="block text-xs font-mono text-slate-500">GSTIN: {business.gstin}</span>
                )}
              </div>
              <div className="pt-3 border-t border-slate-100">
                <span className="text-xs text-slate-400 block">Buyer Company</span>
                <span className="font-semibold text-navy-900">{buyer?.companyName}</span>
                {buyer?.gstin && (
                  <span className="block text-xs font-mono text-slate-500">GSTIN: {buyer.gstin}</span>
                )}
                <span className="block text-xs text-slate-600 mt-1">
                  Contact: {buyer?.contactPerson || '—'} ({buyer?.email || buyer?.phone || '—'})
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 text-sm">
              <h3 className="font-bold text-navy-900">Transaction Description & Notes</h3>
              <div>
                <span className="text-xs text-slate-400 block">PO Number</span>
                <span className="font-medium">{tx.poNumber || 'Not provided'}</span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Description</span>
                <p className="text-slate-700">{tx.description || 'Not provided'}</p>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Notes</span>
                <p className="text-slate-700 whitespace-pre-wrap">{tx.notes || 'No notes added.'}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Private Document Signed Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.title || 'Document Preview'}
        subtitle={`Private signed link (expires in ${previewDoc?.expiresInSeconds || 120}s)`}
        maxWidth="max-w-4xl"
      >
        {previewDoc && (
          <div className="space-y-3">
            {previewDoc.mimeType === 'application/pdf' ? (
              <iframe
                src={previewDoc.signedUrl}
                title={previewDoc.title}
                className="w-full h-[65vh] rounded-xl border border-slate-200"
              />
            ) : (
              <img
                src={previewDoc.signedUrl}
                alt={previewDoc.title}
                className="max-h-[65vh] mx-auto rounded-xl border border-slate-200 object-contain"
              />
            )}
            <div className="flex justify-end">
              <a
                href={previewDoc.signedUrl}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold"
              >
                Open in New Tab
              </a>
            </div>
          </div>
        )}
      </Modal>

      {/* Rename / Metadata Modal */}
      <Modal
        open={Boolean(renameDoc)}
        onClose={() => setRenameDoc(null)}
        title="Rename or Re-categorize Document"
      >
        <form onSubmit={handleRenameSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
            <input
              type="text"
              required
              value={renameForm.title}
              onChange={(e) => setRenameForm({ ...renameForm, title: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
            <select
              value={renameForm.category}
              onChange={(e) => setRenameForm({ ...renameForm, category: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {DOCUMENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRenameDoc(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-navy-900 text-white text-sm font-semibold"
            >
              Save
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={payModal}
        onClose={() => setPayModal(false)}
        title="Record Payment Receipt"
        subtitle={`Remaining balance: ${formatInr(tx.outstandingAmount)}`}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹) *</label>
              <input
                type="number"
                required
                min="0.01"
                max={tx.outstandingAmount}
                step="0.01"
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Date *</label>
              <input
                type="date"
                required
                value={payForm.paymentDate}
                onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Method</label>
              <select
                value={payForm.method}
                onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">UTR / Reference</label>
              <input
                type="text"
                value={payForm.referenceNumber}
                onChange={(e) => setPayForm({ ...payForm, referenceNumber: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <input
              type="text"
              value={payForm.notes}
              onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPayModal(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-tealbrand-600 text-white text-sm font-semibold"
            >
              Save Payment
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Timeline Event Modal */}
      <Modal
        open={eventModal}
        onClose={() => setEventModal(false)}
        title="Add Timeline Event or Note"
      >
        <form onSubmit={handleAddEvent} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event Type</label>
              <select
                value={eventForm.eventType}
                onChange={(e) => setEventForm({ ...eventForm, eventType: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {TIMELINE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event Date</label>
              <input
                type="date"
                required
                value={eventForm.eventDate}
                onChange={(e) => setEventForm({ ...eventForm, eventDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              required
              value={eventForm.title}
              onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={eventForm.description}
              onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEventModal(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-navy-900 text-white text-sm font-semibold"
            >
              Add Event
            </button>
          </div>
        </form>
      </Modal>

      {/* Correct Timeline Event Modal */}
      <Modal
        open={Boolean(correctEvent)}
        onClose={() => setCorrectEvent(null)}
        title="Correct Timeline Event"
        subtitle="Original values are preserved automatically in the event audit trail"
      >
        <form onSubmit={handleCorrectEvent} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              required
              value={correctForm.title}
              onChange={(e) => setCorrectForm({ ...correctForm, title: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Event Date</label>
            <input
              type="date"
              required
              value={correctForm.eventDate}
              onChange={(e) => setCorrectForm({ ...correctForm, eventDate: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={correctForm.description}
              onChange={(e) => setCorrectForm({ ...correctForm, description: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Reason for Correction *
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={correctForm.reason}
              onChange={(e) => setCorrectForm({ ...correctForm, reason: e.target.value })}
              placeholder="e.g., Updated dispatch LR reference number"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCorrectEvent(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-navy-900 text-white text-sm font-semibold"
            >
              Save Correction
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
