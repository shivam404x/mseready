import React from 'react';

const STATUS_MAP = {
  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
  Active: 'bg-sky-50 text-sky-800 border-sky-200',
  'Partially Paid': 'bg-amber-50 text-amber-800 border-amber-200',
  Paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Overdue: 'bg-rose-50 text-rose-800 border-rose-200',
  Archived: 'bg-slate-100 text-slate-500 border-slate-200',
  Available: 'bg-tealbrand-50 text-tealbrand-800 border-tealbrand-200',
  Missing: 'bg-rose-50 text-rose-800 border-rose-200',
  'Not Required Yet': 'bg-slate-100 text-slate-600 border-slate-200',
  active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  revoked: 'bg-rose-50 text-rose-800 border-rose-200',
  declined: 'bg-slate-100 text-slate-600 border-slate-200',
  suspended: 'bg-rose-50 text-rose-800 border-rose-200',
};

export function StatusBadge({ status, className = '' }) {
  const style = STATUS_MAP[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${style} ${className}`}
    >
      {status}
    </span>
  );
}
