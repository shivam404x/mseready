import React, { useState, useEffect, useCallback } from 'react';
import { CreditCard, CheckCircle2, Info } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.jsx';
import { LoadingSpinner } from '../components/common/LoadingSpinner.jsx';
import { api, getApiErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatBytes } from '../utils/format.js';

export function BillingPage() {
  const toast = useToast();
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [requestingCode, setRequestingCode] = useState('');

  const loadSubscription = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/subscriptions');
      setInfo(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadSubscription();
  }, [loadSubscription]);

  const handlePlanSelect = async (planCode) => {
    setRequestingCode(planCode);
    try {
      const res = await api.post('/subscriptions/request', { planCode });
      setInfo(res.data.data);
      toast.info(res.data.message);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setRequestingCode('');
    }
  };

  if (loading) {
    return (
      <AppShell title="Plans & Usage">
        <LoadingSpinner label="Loading plan usage..." />
      </AppShell>
    );
  }

  const { subscription, plan, catalog, paymentProviderConfigured, usage } = info || {};

  const txPct = Math.min(
    100,
    Math.round(((usage?.transactionsUsed || 0) / (plan?.limits?.maxTransactions || 1)) * 100)
  );
  const storagePct = Math.min(
    100,
    Math.round(((usage?.storageBytesUsed || 0) / (plan?.limits?.maxStorageBytes || 1)) * 100)
  );
  const exportPct = Math.min(
    100,
    Math.round(
      ((usage?.caseExportsThisMonth || 0) / (plan?.limits?.maxCaseExportsPerMonth || 1)) * 100
    )
  );

  return (
    <AppShell
      title="Subscription Architecture & Usage"
      subtitle="Monitor live workspace limits and proposed SaaS pricing tiers"
    >
      <div className="space-y-6">
        <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 flex items-start gap-3 text-xs sm:text-sm text-sky-900">
          <Info className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
          <div>
            <strong>Payment Provider Status:</strong>{' '}
            {paymentProviderConfigured
              ? 'Live payment gateway is configured.'
              : 'No payment gateway configured (PAYMENT_PROVIDER=none). MSEReady never simulates fake payments or marks paid tiers active without real checkout verification.'}
          </div>
        </div>

        {/* Active Plan + Usage Meters */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-tealbrand-700">
                Current Active Plan
              </div>
              <h2 className="text-xl font-bold text-navy-900 mt-0.5">
                {plan?.name} ({plan?.priceDisplay})
              </h2>
              {subscription?.requestedPlanCode && (
                <p className="text-xs text-amber-700 mt-1">
                  Pending upgrade intent: <strong>{subscription.requestedPlanCode}</strong> (
                  {subscription.status.replace(/_/g, ' ')})
                </p>
              )}
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold">
              <CreditCard className="w-3.5 h-3.5" />
              {subscription?.status?.replace(/_/g, ' ')}
            </span>
          </div>

          <div className="grid sm:grid-cols-3 gap-5 pt-2">
            {[
              {
                label: 'Active Transactions',
                used: usage?.transactionsUsed || 0,
                max: plan?.limits?.maxTransactions || 0,
                pct: txPct,
              },
              {
                label: 'Private Document Storage',
                used: formatBytes(usage?.storageBytesUsed || 0),
                max: formatBytes(plan?.limits?.maxStorageBytes || 0),
                pct: storagePct,
              },
              {
                label: 'Monthly Case Pack Exports',
                used: usage?.caseExportsThisMonth || 0,
                max: plan?.limits?.maxCaseExportsPerMonth || 0,
                pct: exportPct,
              },
            ].map((m) => (
              <div key={m.label} className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                <div className="text-xs font-medium text-slate-500">{m.label}</div>
                <div className="text-sm font-bold text-navy-900 mt-1 tabular-nums">
                  {m.used} <span className="font-normal text-slate-500">/ {m.max}</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 mt-2 overflow-hidden">
                  <div
                    className="h-full bg-tealbrand-600 rounded-full"
                    style={{ width: `${m.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Plan Catalog */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {(catalog || []).map((tier) => {
            const isCurrent = plan?.code === tier.code;
            return (
              <div
                key={tier.code}
                className={`rounded-2xl border p-5 flex flex-col justify-between ${
                  isCurrent
                    ? 'bg-navy-900 text-white border-navy-900 shadow-lg'
                    : 'bg-white text-slate-900 border-slate-200'
                }`}
              >
                <div>
                  <div className="font-bold text-base">{tier.name}</div>
                  <div className="text-xl font-extrabold mt-2">{tier.priceDisplay}</div>
                  <p className={`text-xs mt-2 leading-relaxed ${isCurrent ? 'text-slate-300' : 'text-slate-600'}`}>
                    {tier.summary}
                  </p>
                  <ul className="mt-4 space-y-1.5 text-xs">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-tealbrand-500 shrink-0" />
                      {tier.limits.maxTransactions} active transactions
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-tealbrand-500 shrink-0" />
                      {formatBytes(tier.limits.maxStorageBytes)} private vault
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-tealbrand-500 shrink-0" />
                      {tier.limits.maxCaseExportsPerMonth} PDF exports/month
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={isCurrent || requestingCode === tier.code}
                  onClick={() => handlePlanSelect(tier.code)}
                  className={`mt-5 w-full py-2 rounded-xl text-xs font-semibold transition-colors ${
                    isCurrent
                      ? 'bg-white/15 text-white cursor-default'
                      : 'bg-tealbrand-600 hover:bg-tealbrand-700 text-white'
                  }`}
                >
                  {isCurrent
                    ? 'Current Plan'
                    : requestingCode === tier.code
                    ? 'Processing...'
                    : tier.code === 'free_starter'
                    ? 'Switch to Free'
                    : 'Request Upgrade'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
