import React from 'react';
import { ShieldAlert } from 'lucide-react';

export function DisclaimerBanner({ compact = false, text }) {
  const defaultText =
    'MSEReady is a document-readiness workspace for organizing business records. It does not provide legal advice, does not guarantee payment recovery, does not automatically file claims, and is not officially integrated with MSME Samadhaan.';

  return (
    <div
      className={`rounded-xl border border-tealbrand-200 bg-tealbrand-50/70 text-tealbrand-800 flex items-start gap-3 ${
        compact ? 'px-3.5 py-2.5 text-xs' : 'px-4 py-3 text-xs sm:text-sm'
      }`}
    >
      <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0 text-tealbrand-700" />
      <p className="leading-relaxed">{text || defaultText}</p>
    </div>
  );
}
