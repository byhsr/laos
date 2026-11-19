import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Scrim } from '../ui/Scrim';
import { CommandRows, type PaletteItem } from './CommandRows';
import { matchCommands, type CommandContext } from '../../commands';
import type { Agent } from '../../types';

// The ⌘K spotlight: search agents, then commands. Keyboard-first — type to filter,
// arrows to move, Enter to run, Escape to close. Built on the same rows and
// command registry as the composer's `/` menu, so they never drift.
export function Spotlight({ open, onClose, agents, ctx, onOpenAgent }: {
  open: boolean;
  onClose: () => void;
  agents: Agent[];
  ctx: CommandContext;
  onOpenAgent: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (open) { setQuery(''); setActive(0); inputRef.current?.focus(); } }, [open]);

  const items: PaletteItem[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = q ? agents.filter((a) => a.name.toLowerCase().includes(q)) : agents.slice(0, 5);
    const agentItems: PaletteItem[] = matched.map((a) => ({
      id: `agent-${a.id}`, label: a.name, hint: a.isManager ? 'lead agent' : a.model,
      run: () => { onClose(); onOpenAgent(a.id); },
    }));
    const cmdItems: PaletteItem[] = matchCommands(query).map((c) => ({
      id: `cmd-${c.id}`, label: c.label, hint: c.hint, run: () => { onClose(); c.run(ctx); },
    }));
    return [...agentItems, ...cmdItems];
  }, [query, agents, ctx, onClose, onOpenAgent]);

  if (!open) return null;

  const run = (item: PaletteItem | undefined) => { if (item) item.run(); };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, items.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); run(items[active]); }
    else if (e.key === 'Escape') { e.preventDefault(); onClose(); }
  };

  return createPortal(
    <>
      <Scrim onClick={onClose} />
      <div
        className="popover-shell fixed top-[14%] left-1/2 w-[min(92vw,560px)] -translate-x-1/2 overflow-hidden"
        onKeyDown={onKeyDown}
      >
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setActive(0); }}
          placeholder="search agents and commands…"
          className="w-full border-0 border-b border-border bg-transparent px-4 py-3 text-[14px] text-foreground outline-none placeholder:text-muted/60"
        />
        <CommandRows items={items} active={active} onRun={run} onHover={setActive} />
        <div className="flex items-center gap-3 border-t border-border px-4 py-2 font-mono text-[10px] text-muted">
          <span>↑↓ move</span><span>↵ run</span><span>esc close</span>
          <span className="ml-auto">⌘K</span>
        </div>
      </div>
    </>,
    document.body,
  );
}
