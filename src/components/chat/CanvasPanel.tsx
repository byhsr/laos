import { X } from 'lucide-react';
import { useWidgets } from '../../hooks/useWidgets';
import { WidgetFrame } from './WidgetFrame';
import { GremlinDen } from '../gremlins/GremlinDen';

// The right pane's canvas face: the widgets pinned from this chat, plus the
// gremlin den. It's a working surface, not storage — pins live in memory only.
export function CanvasPanel({ agentId, active }: { agentId: string; active: boolean }) {
  const pinned = useWidgets((s) => s.pinned[agentId]) ?? [];
  const liveEnabled = useWidgets((s) => s.liveEnabled);
  const unpin = useWidgets((s) => s.unpin);
  const clearAgent = useWidgets((s) => s.clearAgent);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto p-2">
      <div className="flex items-center gap-1">
        <span className="font-mono text-[9px] tracking-wider text-muted uppercase">pinned</span>
        <span className="font-mono text-[10px] text-muted">{pinned.length}</span>
        {pinned.length > 0 && (
          <button
            type="button"
            onClick={() => clearAgent(agentId)}
            className="focus-ring ml-auto cursor-pointer border-0 bg-transparent p-0 font-mono text-[10px] text-muted transition-colors hover:text-foreground"
          >
            clear
          </button>
        )}
      </div>

      {pinned.length === 0 ? (
        <p className="m-0 font-mono text-[10px] leading-relaxed text-muted">
          nothing pinned — pin a widget from a reply to keep it here.
        </p>
      ) : (
        pinned.map((w) => (
          <div key={w.id} className="relative">
            <WidgetFrame html={w.html} title={w.title} live={liveEnabled} />
            <button
              type="button"
              aria-label="unpin"
              onClick={() => unpin(agentId, w.id)}
              className="focus-ring absolute top-1.5 right-1.5 grid h-5 w-5 cursor-pointer place-items-center rounded border border-border bg-surface text-muted/70 transition-colors hover:text-foreground"
            >
              <X size={11} />
            </button>
          </div>
        ))
      )}

      <div className="mt-2 border-t border-border pt-3">
        <GremlinDen active={active} />
      </div>
    </div>
  );
}
