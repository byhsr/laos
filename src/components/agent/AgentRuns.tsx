import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { Run } from '../../types';
import { StatusGlyph, StatusTag, statusClass } from '../ui/Status';

// Safe date formatting — DB timestamps can be empty/malformed, and new Date('')
// throws, which would blank the whole screen.
const fmtDate = (s?: string | null) => {
  if (!s) return '';
  const d = new Date(s);
  return isNaN(d.getTime()) ? '' : d.toLocaleString();
};

const runDuration = (r: Run) => {
  if (!r.startedAt) return '';
  const start = new Date(r.startedAt).getTime();
  if (isNaN(start)) return '';
  const end = r.endedAt ? new Date(r.endedAt).getTime() : Date.now();
  if (isNaN(end)) return '';
  const ms = Math.max(0, end - start);
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
};

// An agent's run history — newest first, each row expandable to its steps. Shared
// by the agent window's runs panel and the Runs Space.
export function AgentRuns({ runs }: { runs: Run[] }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggle = (id: string) => setExpanded((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const ordered = [...runs].sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());

  return (
    <div className="font-mono text-[11px] leading-relaxed">
      {ordered.length === 0 ? (
        <p className="m-0 px-1 font-mono text-[10px] text-muted">no runs yet</p>
      ) : ordered.map((r) => {
        const isOpen = expanded.has(r.id);
        const totalTokens = (r.promptTokens ?? 0) + (r.completionTokens ?? 0);
        return (
          <div key={r.id} className="border-b border-border last:border-0">
            <button className="focus-ring flex w-full cursor-pointer items-center gap-3 border-0 bg-transparent px-1 py-2 text-left" onClick={() => toggle(r.id)}>
              <ChevronRight size={11} className={`shrink-0 text-muted transition-transform duration-150 ${isOpen ? 'rotate-90' : ''}`} />
              <span className={`shrink-0 ${statusClass(r.status)}`}><StatusGlyph status={r.status} /></span>
              <span className="min-w-0 flex-1 truncate text-muted">{fmtDate(r.startedAt)} · {r.model}</span>
              <span className="shrink-0 text-muted">{runDuration(r)}</span>
              {totalTokens > 0 && <span className="shrink-0 text-muted">{totalTokens.toLocaleString()} tok</span>}
              <span className="shrink-0 lowercase"><StatusTag status={r.status} /></span>
            </button>
            {isOpen && (
              <div className="px-1 pb-3">
                <div className="my-1 text-foreground/80">$ {r.input}</div>
                {(r.events ?? []).map((ev, i) => (
                  <div key={i} className="flex items-baseline gap-2">
                    <span className="flex-none text-muted">{ev.time}</span>
                    <span className="w-10 flex-none text-muted">{ev.type === 'tool' ? 'tool' : ev.type === 'thought' ? 'think' : 'out'}</span>
                    <span className="min-w-0 flex-1 text-foreground/70">{ev.title}{ev.detail ? ` — ${ev.detail}` : ''}</span>
                  </div>
                ))}
                {r.output && <pre className="mt-1.5 ml-12 max-w-full overflow-x-hidden whitespace-pre-wrap rounded border border-border bg-background p-2 text-[11px] text-foreground">{r.output}</pre>}
                {r.status === 'failed' && (
                  <div className="flex items-baseline gap-2">
                    <span className="flex-none text-muted" />
                    <span className="w-10 flex-none text-danger">err</span>
                    <span className="min-w-0 flex-1 text-muted">run failed — see agent chat for details.</span>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
