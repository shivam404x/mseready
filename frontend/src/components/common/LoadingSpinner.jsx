import React from 'react';
import { Loader2 } from 'lucide-react';

export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-slate-500">
      <Loader2 className="w-7 h-7 animate-spin text-tealbrand-600 mb-2.5" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}
