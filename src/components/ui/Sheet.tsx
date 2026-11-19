import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Scrim } from './Scrim';
import { LargeTitleHeader } from './LargeTitleHeader';

const FOCUSABLE = 'a[href],button:not([disabled]),textarea,input,select,[tabindex]:not([tabindex="-1"])';

// The Sheet: the app's one overlay container. A right floating panel or a bottom
// sheet, both on the shared material surface, with the large-title header, a
// trapped focus that is returned on close, and Escape/scrim dismissal. Content is
// pushed inside it (via `back`), never opened as a stacked drawer.
export function Sheet({ open, onClose, title, children, placement = 'right', width = 460, back, action, bare = false, className = '' }: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  placement?: 'right' | 'bottom';
  width?: number;
  back?: () => void;
  action?: ReactNode;
  // When the child owns its own scrolling (a migrated view), the sheet body
  // stops being a scroller so the two don't nest.
  bare?: boolean;
  className?: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key !== 'Tab') return;
      const root = panelRef.current;
      if (!root) return;
      const els = root.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (!els.length) return;
      const first = els[0];
      const last = els[els.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    const focus = window.setTimeout(() => panelRef.current?.focus(), 0);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.clearTimeout(focus);
      previous?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <>
      <Scrim onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className={`${placement === 'right' ? 'sheet-right' : 'sheet-bottom'} outline-none ${className}`}
        style={placement === 'right' ? { width: `min(92vw, ${width}px)` } : { maxHeight: '85vh' }}
      >
        <LargeTitleHeader title={title} scrollRef={scrollerRef} onBack={back} onClose={onClose} action={action} />
        <div ref={scrollerRef} className={bare ? 'flex min-h-0 flex-1 flex-col px-3 pb-3' : 'min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6'}>
          {children}
        </div>
      </div>
    </>,
    document.body,
  );
}
