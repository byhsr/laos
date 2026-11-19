import type { ReactNode } from 'react';

// A message bubble. The user's turn is a filled bubble on the chrome plane; the
// assistant's turn is a quiet, unboxed block on the content plane. The caller
// groups consecutive turns and trims the corner between them with `tail`.
export function Bubble({ variant = 'assistant', tail = false, children, className = '' }: {
  variant?: 'user' | 'assistant';
  tail?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const user = variant === 'user';
  return (
    <div
      className={`rounded-bubble px-3.5 py-2 text-[13.5px] leading-[1.65] ${
        user ? 'max-w-[80%] bg-surface text-foreground' : 'text-foreground'
      } ${user && tail ? 'rounded-br-md' : ''} ${className}`}
    >
      {children}
    </div>
  );
}
