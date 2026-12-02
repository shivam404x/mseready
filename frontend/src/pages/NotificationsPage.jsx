import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, RefreshCw, MailCheck, MailWarning } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.jsx';
import { LoadingSpinner } from '../components/common/LoadingSpinner.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { api, getApiErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatDate } from '../utils/format.js';

export function NotificationsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [notifications, setNotifications] = useState([]);
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.data.notifications || []);
      setUnreadCount(res.data.data.unreadCount || 0);
      setSmtpConfigured(Boolean(res.data.data.smtpConfigured));
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleEvaluate = async () => {
    setEvaluating(true);
    try {
      const res = await api.post('/notifications/evaluate');
      toast.success(res.data.message);
      loadNotifications();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setEvaluating(false);
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      loadNotifications();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleMarkAll = async () => {
    try {
      await api.patch('/notifications/read-all');
      toast.success('All reminders marked as read.');
      loadNotifications();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const prefs = user?.notificationPreferences || {};

  return (
    <AppShell
      title="Reminders & Notifications"
      subtitle="Upcoming due dates, overdue invoice alerts, and missing document notifications"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleEvaluate}
            disabled={evaluating}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-tealbrand-600 hover:bg-tealbrand-700 text-white text-xs font-semibold disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${evaluating ? 'animate-spin' : ''}`} />
            Run Reminder Check
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Mark All Read
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-5">
        <div
          className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
            smtpConfigured && prefs.emailConsentGiven && prefs.emailEnabled
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-slate-100 border-slate-200 text-slate-700'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {smtpConfigured && prefs.emailConsentGiven && prefs.emailEnabled ? (
              <MailCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            ) : (
              <MailWarning className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            )}
            <div>
              <div className="font-semibold">
                Email Delivery Status:{' '}
                {smtpConfigured
                  ? prefs.emailConsentGiven && prefs.emailEnabled
                    ? 'Active (SMTP Configured & User Consented)'
                    : 'Paused (Email consent / opt-in not enabled in Settings)'
                  : 'In-App Only (SMTP credentials not configured on server)'}
              </div>
              <p className="text-slate-600 mt-0.5">
                MSEReady never sends external emails without both valid SMTP credentials and your explicit notification consent.
              </p>
            </div>
          </div>
          <Link to="/settings" className="font-semibold text-navy-900 underline shrink-0">
            Notification Settings
          </Link>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading notifications..." />
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="No notifications yet"
            description="Click 'Run Reminder Check' to evaluate upcoming due dates, overdue invoices, and missing documents."
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 shadow-sm">
            {notifications.map((n) => (
              <div
                key={n._id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  !n.isRead ? 'bg-tealbrand-50/30' : ''
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {!n.isRead && (
                      <span className="w-2 h-2 rounded-full bg-tealbrand-600" />
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                        n.severity === 'critical'
                          ? 'bg-rose-100 text-rose-800'
                          : n.severity === 'warning'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      {n.type.replace('_', ' ')}
                    </span>
                    <span className="font-semibold text-sm text-navy-900">{n.title}</span>
                  </div>
                  <p className="text-xs text-slate-600">{n.message}</p>
                  <div className="text-[11px] text-slate-400">
                    {formatDate(n.createdAt)} •{' '}
                    {n.emailSent ? 'Email delivered' : n.emailSkipReason || 'In-app notification'}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {n.transactionId && (
                    <Link
                      to={`/transactions/${n.transactionId._id}`}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                    >
                      View Transaction
                    </Link>
                  )}
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n._id)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-medium text-slate-700 hover:bg-slate-200"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
