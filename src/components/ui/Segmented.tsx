import type { ReactNode } from 'react';

// A segmented control. Selection reads through a surface fill plus foreground
// brightness — never an outline in a second colour.
export function Segmented<T extends string>({ value, options, onChange, className = '' }: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={`inline-flex items-center gap-0.5 rounded-full border border-border bg-background p-0.5 ${className}`}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={`focus-ring rounded-full px-3 py-1 font-mono text-[11px] transition-colors ${
            o.value === value ? 'bg-surface text-foreground' : 'text-muted hover:text-foreground'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
