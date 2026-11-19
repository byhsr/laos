import type { ReactNode } from 'react';
import { OPTION_ROW } from '../ui/popover';

export type PaletteItem = { id: string; label: string; hint?: string; icon?: ReactNode; run: () => void };

// The presentational list shared by the composer's `/` menu and the ⌘K spotlight.
// Navigation (arrow keys + Enter) is owned by the host, so the same rows serve an
// inline menu above the composer and a centered overlay.
export function CommandRows({ items, active, onRun, onHover }: {
  items: PaletteItem[];
  active: number;
  onRun: (item: PaletteItem) => void;
  onHover: (index: number) => void;
}) {
  if (items.length === 0) {
    return <p className="px-3 py-3 font-mono text-[11px] text-muted">no matches</p>;
  }
  return (
    <div className="flex max-h-[320px] flex-col gap-0.5 overflow-y-auto p-1.5">
      {items.map((item, i) => (
        <button
          key={item.id}
          type="button"
          onMouseMove={() => onHover(i)}
          onClick={() => onRun(item)}
          className={`${OPTION_ROW} ${i === active ? 'bg-border/30 text-foreground' : ''}`}
        >
          {item.icon}
          <span className="shrink-0">{item.label}</span>
          {item.hint && <span className="ml-auto min-w-0 truncate pl-3 font-mono text-[10px] text-muted/70">{item.hint}</span>}
        </button>
      ))}
    </div>
  );
}
