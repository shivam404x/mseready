import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Clock } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.jsx';
import { LoadingSpinner } from '../components/common/LoadingSpinner.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { Pagination } from '../components/common/Pagination.jsx';
import { api, getApiErrorMessage } from '../api/client.js';
import { useBusiness } from '../context/BusinessContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatDate } from '../utils/format.js';

export function TimelinePage() {
  const { selectedBusinessId } = useBusiness();
  const toast = useToast();
  const [events, setEvents] = useState([]);
  const [eventTypes, setEventTypes] = useState([]);
  const [eventType, setEventType] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const loadTimeline = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '25' });
      if (selectedBusinessId !== 'ALL') params.set('businessId', selectedBusinessId);
      if (eventType !== 'ALL') params.set('eventType', eventType);

      const res = await api.get(`/timeline?${params.toString()}`);
      setEvents(res.data.data.events || []);
      setEventTypes(res.data.data.eventTypes || []);
      setPagination(res.data.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [selectedBusinessId, eventType, page, toast]);

  useEffect(() => {
    loadTimeline();
  }, [loadTimeline]);

  return (
    <AppShell
      title="Chronological Timeline Explorer"
      subtitle="Audit-preserved sequence of POs, invoices, dispatches, acknowledgements, reminders, and payments"
    >
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-slate-600">Filter by Event Category</span>
          <select
            value={eventType}
            onChange={(e) => {
              setEventType(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
          >
            <option value="ALL">All Event Types</option>
            {eventTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading timeline..." />
        ) : events.length === 0 ? (
          <EmptyState
            icon={Clock}
            title="No timeline events yet"
            description="Timeline events are created automatically as you log transactions, upload documents, and record payments."
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <div className="relative pl-6 border-l-2 border-slate-200 space-y-6">
              {events.map((ev) => (
                <div key={ev._id} className="relative">
                  <span className="w-3 h-3 rounded-full bg-tealbrand-600 border-2 border-white absolute -left-[31px] top-1.5" />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-tealbrand-700">
                        {formatDate(ev.eventDate)}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                        {ev.eventType}
                      </span>
                      {ev.transactionId && (
                        <Link
                          to={`/transactions/${ev.transactionId._id}`}
                          className="text-xs font-semibold text-navy-900 underline"
                        >
                          {ev.transactionId.transactionCode}
                        </Link>
                      )}
                      {ev.isCorrected && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 text-[11px] font-medium">
                          Corrected ({ev.correctionHistory?.length || 1}x)
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-400">
                      Logged by {ev.createdBy?.name || 'System'}
                    </span>
                  </div>
                  <div className="font-semibold text-sm text-navy-900 mt-1">{ev.title}</div>
                  {ev.description && (
                    <p className="text-xs text-slate-600 mt-0.5">{ev.description}</p>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-6">
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                total={pagination.total}
                onPageChange={setPage}
              />
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
