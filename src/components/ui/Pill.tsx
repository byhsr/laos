import type { HTMLAttributes, ReactNode } from 'react';

// A quiet rounded-full surface holding an identity or status (the model/agent
// pill in the topbar, a toast). Not interactive — use Chip for actions.
export function Pill({ children, className = '', ...rest }: {
  children: ReactNode;
} & HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`material-strong inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-[12px] text-foreground ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
