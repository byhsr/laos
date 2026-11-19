import type { ButtonHTMLAttributes, ReactNode } from 'react';

// A settings/list row: icon, a two-line label, and an optional trailing slot.
// The building block for sheets (Settings, Workshop, Connections).
export function ListRow({ icon, title, subtitle, trailing, className = '', ...rest }: {
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`focus-ring flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-background ${className}`}
      {...rest}
    >
      {icon && <span className="shrink-0 text-muted">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] text-foreground">{title}</span>
        {subtitle && <span className="block truncate text-[11px] text-muted">{subtitle}</span>}
      </span>
      {trailing && <span className="shrink-0 text-muted">{trailing}</span>}
    </button>
  );
}
