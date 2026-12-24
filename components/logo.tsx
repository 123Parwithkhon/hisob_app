/** Знак Хисоб: растущие столбики и стрелка вверх */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill="#16a34a" />
        <g fill="#fff">
          <rect x="14" y="38" width="9" height="12" rx="3" opacity=".65" />
          <rect x="28" y="31" width="9" height="19" rx="3" opacity=".82" />
          <rect x="42" y="24" width="9" height="26" rx="3" />
        </g>
        <path d="M14 29 30 20l7 4 12-11m-9 0h9v9" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="font-bold text-primary">Хисоб</span>
    </span>
  );
}