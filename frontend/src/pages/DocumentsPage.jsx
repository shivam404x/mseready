import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { FolderLock, Search, Eye, Download, History } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { LoadingSpinner } from '../components/common/LoadingSpinner.jsx';
import { Pagination } from '../components/common/Pagination.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { api, getApiErrorMessage } from '../api/client.js';
import { useBusiness } from '../context/BusinessContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatDate, formatBytes } from '../utils/format.js';

export function DocumentsPage() {
  const { selectedBusinessId } = useBusiness();
  const toast = useToast();

  const [documents, setDocuments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [page, setPage] = useState(1);

  const [previewDoc, setPreviewDoc] = useState(null);
  const [historyDoc, setHistoryDoc] = useState(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '20',
      });
      if (selectedBusinessId !== 'ALL') params.set('businessId', selectedBusinessId);
      if (category !== 'ALL') params.set('category', category);
      if (search.trim()) params.set('search', search.trim());

      const res = await api.get(`/documents?${params.toString()}`);
      setDocuments(res.data.data.documents || []);
      setCategories(res.data.data.categories || []);
      setPagination(res.data.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [selectedBusinessId, category, search, page, toast]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  const openSigned = async (doc, disposition) => {
    try {
      const res = await api.get(`/documents/${doc._id}/signed-url?disposition=${disposition}`);
      const { signedUrl, mimeType, title, expiresInSeconds } = res.data.data;
      if (disposition === 'inline') {
        setPreviewDoc({ signedUrl, mimeType, title, expiresInSeconds });
      } else {
        window.open(signedUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <AppShell
      title="Private Document Vault"
      subtitle="All uploaded transaction proofs secured behind short-lived signed download URLs"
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
              placeholder="Search document title, filename..."
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm"
            />
          </div>

          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
          >
            <option value="ALL">All 9 Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading private documents..." />
        ) : documents.length === 0 ? (
          <EmptyState
            icon={FolderLock}
            title="No documents uploaded yet"
            description="Open any transaction workspace to drag-and-drop Purchase Orders, Invoices, Delivery Proofs, and Acknowledgements."
            action={
              <Link
                to="/transactions"
                className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold"
              >
                Open Transactions
              </Link>
            }
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                    <th className="py-3 pr-4">Document</th>
                    <th className="py-3 pr-4">Category</th>
                    <th className="py-3 pr-4">Transaction</th>
                    <th className="py-3 pr-4">Size & Version</th>
                    <th className="py-3 pr-4">Uploaded</th>
                    <th className="py-3 text-right">Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {documents.map((doc) => (
                    <tr key={doc._id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pr-4">
                        <div className="font-semibold text-navy-900">{doc.title}</div>
                        <div className="text-xs text-slate-500">{doc.originalFilename}</div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <span className="px-2.5 py-0.5 rounded-md bg-navy-50 text-navy-900 text-xs font-medium">
                          {doc.category}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4 text-xs">
                        {doc.transactionId ? (
                          <Link
                            to={`/transactions/${doc.transactionId._id}`}
                            className="font-semibold text-tealbrand-700 hover:underline"
                          >
                            {doc.transactionId.transactionCode}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3.5 pr-4 text-xs text-slate-600">
                        {formatBytes(doc.sizeBytes)} • v{doc.version || 1}
                      </td>
                      <td className="py-3.5 pr-4 text-xs text-slate-500">
                        {formatDate(doc.createdAt)}
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openSigned(doc, 'inline')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50"
                          >
                            <Eye className="w-3.5 h-3.5" /> Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => openSigned(doc, 'attachment')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50"
                          >
                            <Download className="w-3.5 h-3.5" /> Download
                          </button>
                          {(doc.replaceHistory || []).length > 0 && (
                            <button
                              type="button"
                              onClick={() => setHistoryDoc(doc)}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                              title="Upload Replacement History"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                          )}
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

      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.title || 'Document Preview'}
        subtitle={`Private signed link (expires in ${previewDoc?.expiresInSeconds || 120}s)`}
        maxWidth="max-w-4xl"
      >
        {previewDoc &&
          (previewDoc.mimeType === 'application/pdf' ? (
            <iframe
              src={previewDoc.signedUrl}
              title={previewDoc.title}
              className="w-full h-[65vh] rounded-xl border border-slate-200"
            />
          ) : (
            <img
              src={previewDoc.signedUrl}
              alt={previewDoc.title}
              className="max-h-[65vh] mx-auto rounded-xl border border-slate-200"
            />
          ))}
      </Modal>

      <Modal
        open={Boolean(historyDoc)}
        onClose={() => setHistoryDoc(null)}
        title={`Version History — ${historyDoc?.title || ''}`}
      >
        <div className="space-y-3 text-sm">
          <div className="p-3 rounded-xl bg-tealbrand-50 border border-tealbrand-200">
            <div className="font-semibold text-tealbrand-900">
              Current Version (v{historyDoc?.version})
            </div>
            <div className="text-xs text-tealbrand-800">
              {historyDoc?.originalFilename} • {formatBytes(historyDoc?.sizeBytes)}
            </div>
          </div>
          {(historyDoc?.replaceHistory || []).map((h, i) => (
            <div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="font-medium text-navy-900">Version v{h.version}</div>
              <div className="text-xs text-slate-600">
                {h.originalFilename} • {formatBytes(h.sizeBytes)} • Replaced{' '}
                {formatDate(h.replacedAt)}
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </AppShell>
  );
}
