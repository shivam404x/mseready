import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { UserCheck, KeyRound, Bell, MailCheck } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.jsx';
import { api, getApiErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export function SettingsPage() {
  const { user, smtpConfigured, refreshUser } = useAuth();
  const toast = useToast();

  const prefs = user?.notificationPreferences || {};
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    jobTitle: user?.jobTitle || '',
  });

  const [notifForm, setNotifForm] = useState({
    inAppEnabled: prefs.inAppEnabled !== false,
    emailConsentGiven: Boolean(prefs.emailConsentGiven),
    emailEnabled: Boolean(prefs.emailEnabled),
    dueSoonDays: prefs.dueSoonDays || 5,
    overdueAlerts: prefs.overdueAlerts !== false,
    missingDocAlerts: prefs.missingDocAlerts !== false,
    followUpAlerts: prefs.followUpAlerts !== false,
  });

  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
  });

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [devVerifyToken, setDevVerifyToken] = useState('');

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.patch('/auth/profile', profileForm);
      await refreshUser();
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePrefs = async (e) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      await api.patch('/auth/profile', {
        notificationPreferences: {
          ...notifForm,
          dueSoonDays: Number(notifForm.dueSoonDays),
        },
      });
      await refreshUser();
      toast.success('Notification preferences saved.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSavingPrefs(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setSavingPwd(true);
    try {
      await api.post('/auth/change-password', pwdForm);
      setPwdForm({ currentPassword: '', newPassword: '' });
      toast.success('Password changed successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSavingPwd(false);
    }
  };

  const handleResendVerification = async () => {
    try {
      const res = await api.post('/auth/resend-verification');
      toast.info(res.data.message);
      setDevVerifyToken(res.data?.data?.devVerificationToken || '');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <AppShell
      title="Account & Notification Settings"
      subtitle="Manage your profile, email verification, password security, and reminder preferences"
    >
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Profile Settings */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-navy-900 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-tealbrand-600" />
              Account Profile
            </h2>
            {user?.isEmailVerified ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold">
                <MailCheck className="w-3.5 h-3.5" /> Email Verified
              </span>
            ) : (
              <button
                type="button"
                onClick={handleResendVerification}
                className="text-xs font-semibold text-amber-800 underline"
              >
                Verify Email Now
              </button>
            )}
          </div>

          {devVerifyToken && (
            <div className="rounded-xl bg-tealbrand-50 border border-tealbrand-200 p-3 text-xs text-tealbrand-900">
              SMTP is not configured on the server.{' '}
              <Link
                to={`/verify-email?token=${devVerifyToken}`}
                className="font-bold underline"
              >
                Click here to verify email
              </Link>
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  type="text"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Job Title</label>
                <input
                  type="text"
                  value={profileForm.jobTitle}
                  onChange={(e) => setProfileForm({ ...profileForm, jobTitle: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800 disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </div>

        {/* Password Change */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="font-bold text-navy-900 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-tealbrand-600" />
            Security & Password
          </h2>
          <form onSubmit={handlePasswordChange} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Current Password
              </label>
              <input
                type="password"
                required
                value={pwdForm.currentPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                New Password (min 8 chars, 1 uppercase, 1 number)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={pwdForm.newPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={savingPwd}
              className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800 disabled:opacity-60"
            >
              {savingPwd ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>

        {/* Notification Preferences */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-navy-900 flex items-center gap-2">
              <Bell className="w-4 h-4 text-tealbrand-600" />
              Reminders & Email Consent Preferences
            </h2>
            <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
              Server SMTP: {smtpConfigured ? 'Configured' : 'Not Configured'}
            </span>
          </div>

          <form onSubmit={handleSavePrefs} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifForm.inAppEnabled}
                  onChange={(e) => setNotifForm({ ...notifForm, inAppEnabled: e.target.checked })}
                />
                <span>Enable in-app reminders</span>
              </label>
              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifForm.overdueAlerts}
                  onChange={(e) => setNotifForm({ ...notifForm, overdueAlerts: e.target.checked })}
                />
                <span>Overdue invoice alerts</span>
              </label>
              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifForm.missingDocAlerts}
                  onChange={(e) =>
                    setNotifForm({ ...notifForm, missingDocAlerts: e.target.checked })
                  }
                />
                <span>Missing document checklist alerts</span>
              </label>
              <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200">
                <span>Notify days before due date</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={notifForm.dueSoonDays}
                  onChange={(e) => setNotifForm({ ...notifForm, dueSoonDays: e.target.value })}
                  className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-sm text-center"
                />
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-xs">
              <label className="flex items-start gap-2.5 cursor-pointer font-semibold text-navy-900">
                <input
                  type="checkbox"
                  checked={notifForm.emailConsentGiven}
                  onChange={(e) =>
                    setNotifForm({
                      ...notifForm,
                      emailConsentGiven: e.target.checked,
                      emailEnabled: e.target.checked ? notifForm.emailEnabled : false,
                    })
                  }
                  className="mt-0.5"
                />
                <span>
                  I explicitly consent to receive transactional payment & document reminder emails from MSEReady (when server SMTP is configured).
                </span>
              </label>

              <label className="flex items-center gap-2.5 cursor-pointer pl-6 text-slate-700">
                <input
                  type="checkbox"
                  disabled={!notifForm.emailConsentGiven}
                  checked={notifForm.emailEnabled}
                  onChange={(e) => setNotifForm({ ...notifForm, emailEnabled: e.target.checked })}
                />
                <span>Send email reminders for upcoming due dates and overdue invoices</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={savingPrefs}
              className="px-5 py-2 rounded-xl bg-tealbrand-600 hover:bg-tealbrand-700 text-white text-xs font-semibold disabled:opacity-60"
            >
              {savingPrefs ? 'Saving...' : 'Save Notification Preferences'}
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
