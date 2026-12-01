import type { ReactNode } from 'react';

// An iMessage-style bubble. Your own turn is a filled bubble on the calm accent,
// right-aligned; the agent's turn is a soft surface bubble, left-aligned, so the
// thread reads like a phone conversation. The caller trims the corner nearest the
// speaker with `tail` so a run of turns hangs together.
export function Bubble({ variant = 'assistant', tail = false, children, className = '' }: {
  variant?: 'user' | 'assistant';
  tail?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const user = variant === 'user';
  return (
    <div
      className={`rounded-bubble px-4 py-2.5 text-[14px] leading-[1.55] ${
        user
          ? 'bg-chat-accent text-chat-accent-foreground'
          : 'border border-border bg-surface text-foreground'
      } ${tail ? (user ? 'rounded-br-md' : 'rounded-bl-md') : ''} ${className}`}
    >
      {children}
    </div>
  );
}
