import { useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useAnchoredPosition, useDismiss } from './popover';

// The Popover primitive: the shared placement grammar (popover.ts) wrapped into
// one component, so a caller never re-wires the hooks. Portalled to <body>,
// anchored to `anchor`, dismissed on outside mousedown + Escape.
export function Popover({ open, anchor, onClose, children, className = '', matchWidth, minWidth }: {
  open: boolean;
  anchor: RefObject<HTMLElement | null>;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  matchWidth?: boolean;
  minWidth?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const pos = useAnchoredPosition(open, anchor, { matchWidth, minWidth });
  useDismiss(open, onClose, ref, anchor);
  if (!open || !pos) return null;
  return createPortal(
    <div ref={ref} role="dialog" style={pos} className={`popover-shell ${className}`}>
      {children}
    </div>,
    document.body,
  );
}
