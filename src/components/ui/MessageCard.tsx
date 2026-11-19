import type { ReactNode } from 'react';

// The generic in-thread card. Concrete cards (result, task, run, memory…) are
// this shell with a body and actions; the runtime event → card mapping lives in
// the chat's card registry. It is a material surface, so it lifts off the thread
// without a border-heavy look.
export function MessageCard({ icon, title, subtitle, trailing, onOpen, actions, children, className = '' }: {
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  onOpen?: () => void;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`material-strong overflow-hidden rounded-2xl border border-border ${className}`}>
      {children}
      <div className="flex items-center gap-3 px-3.5 py-3">
        {icon && <span className="shrink-0 text-muted">{icon}</span>}
        <button type="button" onClick={onOpen} disabled={!onOpen} className="focus-ring min-w-0 flex-1 text-left">
          <span className="block truncate text-[13px] text-foreground">{title}</span>
          {subtitle && <span className="block truncate text-[11px] text-muted">{subtitle}</span>}
        </button>
        {trailing && <span className="shrink-0 text-muted">{trailing}</span>}
      </div>
      {actions && <div className="flex flex-wrap gap-2 border-t border-border px-3.5 py-2">{actions}</div>}
    </div>
  );
}
