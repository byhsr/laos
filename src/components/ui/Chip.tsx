import type { ButtonHTMLAttributes, ReactNode } from 'react';

// A quick-action or context chip. Selection reads as the calm chat accent, the
// one place besides send/focus a chip may carry hue.
export function Chip({ icon, children, active = false, className = '', ...rest }: {
  icon?: ReactNode;
  children: ReactNode;
  active?: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`focus-ring inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] transition-colors ${
        active
          ? 'border-transparent bg-chat-accent text-chat-accent-foreground'
          : 'border-border bg-surface text-muted hover:text-foreground'
      } ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}
