import React from 'react';

export function BrandLogo({ size = 'md', darkText = true, showTagline = false }) {
  const sizes = {
    sm: { box: 'w-8 h-8', text: 'text-base', sub: 'text-[10px]' },
    md: { box: 'w-9 h-9', text: 'text-lg', sub: 'text-[11px]' },
    lg: { box: 'w-11 h-11', text: 'text-2xl', sub: 'text-xs' },
  };
  const s = sizes[size] || sizes.md;

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${s.box} shrink-0 drop-shadow-sm`}
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="16" fill="#0F2942" />
        <path
          d="M18 16C18 14.3431 19.3431 13 21 13H36L46 23V47C46 48.6569 44.6569 50 43 50H21C19.3431 50 18 48.6569 18 47V16Z"
          fill="#FFFFFF"
          fillOpacity="0.1"
          stroke="#FFFFFF"
          strokeOpacity="0.28"
          strokeWidth="1.5"
        />
        <path d="M36 13L46 23H39C37.3431 23 36 21.6569 36 20V13Z" fill="#14B8A6" />
        <path
          d="M23.5 30H34"
          stroke="#99F6E4"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M23.5 36.5H29.5"
          stroke="#99F6E4"
          strokeOpacity="0.7"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx="43" cy="43" r="11" fill="#0D9488" stroke="#0F2942" strokeWidth="2.5" />
        <path
          d="M38.5 43L41.5 46L47.5 40"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <div className="leading-none text-left">
        <div
          className={`font-bold tracking-tight ${s.text} ${
            darkText ? 'text-navy-900' : 'text-white'
          }`}
        >
          MSE<span className={darkText ? 'text-tealbrand-600' : 'text-tealbrand-400'}>Ready</span>
        </div>
        {showTagline && (
          <div
            className={`mt-1 font-medium ${s.sub} ${
              darkText ? 'text-slate-500' : 'text-tealbrand-200/90'
            }`}
          >
            Document Readiness
          </div>
        )}
      </div>
    </div>
  );
}
