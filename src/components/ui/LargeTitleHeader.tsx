import { motion, useScroll, useTransform } from 'motion/react';
import { ChevronLeft, X } from 'lucide-react';
import type { ReactNode, RefObject } from 'react';
import { IconButton } from './Button';

// The iOS-style large title: a big title that shrinks as the content scrolls
// beneath it, with a back chevron for pushed content and a close button. It
// observes the sheet's own scroller, so it stays in sync without the host
// lifting scroll state up.
export function LargeTitleHeader({ title, scrollRef, onBack, onClose, action }: {
  title: ReactNode;
  scrollRef: RefObject<HTMLElement | null>;
  onBack?: () => void;
  onClose?: () => void;
  action?: ReactNode;
}) {
  const { scrollY } = useScroll({ container: scrollRef });
  const fontSize = useTransform(scrollY, [0, 44], [26, 15]);

  return (
    <header className="relative z-10 flex shrink-0 items-center gap-2 px-3 pt-3 pb-2">
      {onBack && (
        <IconButton label="back" className="-ml-1" onClick={onBack}>
          <ChevronLeft className="h-4 w-4" />
        </IconButton>
      )}
      <motion.h1 style={{ fontSize }} className="min-w-0 flex-1 truncate font-semibold leading-tight text-foreground">
        {title}
      </motion.h1>
      {action}
      {onClose && (
        <IconButton label="close" className="-mr-1" onClick={onClose}>
          <X className="h-4 w-4" />
        </IconButton>
      )}
    </header>
  );
}
