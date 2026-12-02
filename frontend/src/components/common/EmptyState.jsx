import React from 'react';
import { FolderOpen } from 'lucide-react';

export function EmptyState({ icon: Icon = FolderOpen, title, description, action }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl px-6 py-12 text-center">
      <div className="mx-auto w-12 h-12 rounded-2xl bg-slate-100 text-navy-900 flex items-center justify-center mb-4">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-base font-semibold text-navy-900">{title}</h3>
      {description && (
        <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">{description}</p>
      )}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
