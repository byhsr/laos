import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Agent, Integration, ModelConfig, Run, Skill, Tool } from '../../types';
import { useActivity } from '../../hooks/useActivity';
import { useManagerStore } from '../../hooks/useManager';
import { tabCls } from '../ui/tabs';
import { ActivityPanel } from './ActivityPanel';
import { AgentConfig } from '../agent/AgentConfig';
import { AgentRuns } from '../agent/AgentRuns';
import { GROUP_LABEL_CLS } from '../ui/Input';
import { splitParts } from '../../widgets';
import { deleteChatSession, getChatSession, getScratchpad, listChatSessions } from '../../runtime';
import type { ChatEntry } from '../../hooks/useManager';

const TABS: { id: string; label: string }[] = [
  { id: 'activity', label: 'activity' },
  { id: 'config', label: 'config' },
  { id: 'runs', label: 'runs' },
  { id: 'info', label: 'info' },
  { id: 'scratchpad', label: 'scratchpad' },
  { id: 'history', label: 'history' },
];

// The right pane: one dock for the current chat. It hosts the live activity plus
// the agent's secondary surfaces (config, runs, info, scratchpad, history) that
// used to live behind the chat's ⋯ menu — the canvas is gone. Only the active tab
// renders, so switching doesn't keep heavy surfaces mounted.
export function RightPanel({ agent, agents, tools, skills, models, integrations, runs, onSave, onStopTurn }: {
  agent: Agent;
  agents: Agent[];
  tools: Tool[];
  skills: Skill[];
  models: ModelConfig[];
  integrations: Integration[];
  runs: Run[];
  onSave: (a: Agent) => Promise<void>;
  onStopTurn?: () => void;
}) {
  const width = useActivity((s) => s.width);
  const setWidth = useActivity((s) => s.setWidth);
  const setOpen = useActivity((s) => s.setOpen);
  const tab = useActivity((s) => s.tab);
  const setTab = useActivity((s) => s.setTab);

  // Dragging the left edge left grows the panel (it is docked right).
  const onResizeStart = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = width;
    const move = (ev: PointerEvent) => setWidth(startW + (startX - ev.clientX));
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      document.body.style.cursor = '';
    };
    document.body.style.cursor = 'col-resize';
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <div className="app-no-drag relative flex h-full min-h-0 shrink-0 flex-col border-l border-border" style={{ width }}>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="resize panel"
        onPointerDown={onResizeStart}
        className="absolute inset-y-0 left-0 z-10 w-1 cursor-col-resize bg-transparent transition-colors hover:bg-foreground/20"
      />

      <div className="flex shrink-0 items-center gap-1 border-b border-border px-2 py-1.5">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {TABS.map((t) => (
            <button key={t.id} type="button" className={`${tabCls(tab === t.id)} shrink-0 cursor-pointer`} onClick={() => setTab(t.id as typeof tab)}>{t.label}</button>
          ))}
        </div>
        <button
          type="button"
          aria-label="close panel"
          onClick={() => setOpen(false)}
          className="focus-ring grid h-5 w-5 shrink-0 cursor-pointer place-items-center rounded border-0 bg-transparent p-0 text-muted hover:text-foreground"
        >
          <X size={12} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        {tab === 'activity' && <ActivityPanel agentId={agent.id} onStopTurn={onStopTurn} hosted />}
        {tab === 'config' && (
          <div className="h-full overflow-x-hidden overflow-y-auto p-3">
            <AgentConfig
              agent={agent}
              tools={tools}
              skills={skills}
              models={models}
              integrations={integrations}
              onSave={onSave}
            />
          </div>
        )}
        {tab === 'runs' && (
          <div className="h-full overflow-x-hidden overflow-y-auto p-3">
            <AgentRuns runs={runs.filter((r) => r.agentId === agent.id)} />
          </div>
        )}
        {tab === 'info' && <InfoPanel agent={agent} tools={tools} />}
        {tab === 'scratchpad' && <ScratchpadPanel agent={agent} />}
        {tab === 'history' && <HistoryPanel agent={agent} />}
      </div>
    </div>
  );
}

// A read-only summary of what the agent is wired to.
function InfoPanel({ agent, tools }: { agent: Agent; tools: Tool[] }) {
  const toolName = (id: string) => tools.find((t) => t.id === id)?.name ?? id;
  const group = (label: string, body: React.ReactNode) => (
    <div className="mb-4">
      <div className="mb-1.5"><span className={GROUP_LABEL_CLS}>{label}</span></div>
      {body}
    </div>
  );
  return (
    <div className="h-full overflow-x-hidden overflow-y-auto p-3">
      {group('tools', (agent.toolIds ?? []).length === 0
        ? <p className="m-0 font-mono text-[10px] text-muted">none attached</p>
        : <div className="flex flex-wrap gap-1.5">{agent.toolIds.map((t) => <span key={t} className="rounded bg-background px-2 py-1 font-mono text-[10px] text-muted">{toolName(t)}</span>)}</div>)}
      {group('integrations', (agent.integrations ?? []).length === 0
        ? <p className="m-0 font-mono text-[10px] text-muted">none attached</p>
        : <div className="flex flex-wrap gap-1.5">{agent.integrations.map((t) => <span key={t} className="rounded bg-background px-2 py-1 font-mono text-[10px] text-muted">{t}</span>)}</div>)}
      {group('permissions', <div className="rounded-lg bg-background p-2.5 font-mono text-[10px] text-muted">{(agent.permissions ?? []).join(', ') || 'none'}</div>)}
      {group('home', <div className="rounded-lg bg-background p-2.5 font-mono text-[10px] text-muted break-all">{agent.homePath}</div>)}
      {group('model', <div className="rounded-lg bg-background p-2.5 font-mono text-[10px] text-muted">{agent.model}</div>)}
    </div>
  );
}

// The agent's own working pad for this chat — read-only peek.
function ScratchpadPanel({ agent }: { agent: Agent }) {
  const sessionId = useManagerStore((s) => s.sessionIds[agent.id] ?? null);
  const [pad, setPad] = useState('');
  useEffect(() => {
    let alive = true;
    void getScratchpad(sessionId, agent.id).then((p) => { if (alive) setPad(p); });
    return () => { alive = false; };
  }, [sessionId, agent.id]);
  return (
    <div className="h-full overflow-x-hidden overflow-y-auto p-3">
      {pad.trim()
        ? <pre className="m-0 whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-foreground/80">{pad}</pre>
        : <p className="m-0 font-mono text-[10px] text-muted">nothing scribbled in this chat yet</p>}
    </div>
  );
}

// Past chats for this agent — clicking one loads it into the main window.
function HistoryPanel({ agent }: { agent: Agent }) {
  const [sessions, setSessions] = useState<{ id: string; title: string; createdAt: string; updatedAt: string }[]>([]);
  const reload = () => { listChatSessions(agent.id).then(setSessions).catch(() => setSessions([])); };
  useEffect(() => { reload(); }, [agent.id]);
  const fmt = (s?: string) => { if (!s) return ''; const d = new Date(s); return isNaN(d.getTime()) ? '' : d.toLocaleString(); };
  return (
    <div className="h-full overflow-x-hidden overflow-y-auto p-3">
      <span className={GROUP_LABEL_CLS}>past chats</span>
      {sessions.length === 0 ? (
        <p className="m-0 mt-3 font-mono text-[11px] text-muted">no past chats yet</p>
      ) : (
        <div className="mt-3 grid gap-1.5">
          {sessions.map((s) => (
            <div key={s.id} className="flex items-center gap-1 rounded-lg border border-border bg-background px-2 py-1.5">
              <button
                className="focus-ring min-w-0 flex-1 cursor-pointer overflow-hidden border-0 bg-transparent p-0 text-left"
                onClick={async () => {
                  const msgs = await getChatSession(s.id);
                  const entries: ChatEntry[] = msgs.map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content, parts: splitParts(m.content), time: m.time ?? '' }));
                  useManagerStore.getState().resumeSession(agent.id, s.id, entries);
                }}
              >
                <span className="block truncate font-mono text-[11px] text-foreground">{s.title}</span>
                <span className="block font-mono text-[10px] text-muted">{fmt(s.updatedAt)}</span>
              </button>
              <button
                title="delete chat"
                className="focus-ring grid h-6 w-6 shrink-0 cursor-pointer place-items-center rounded border-0 bg-transparent p-0 text-muted/60 transition-colors hover:text-danger"
                onClick={async () => { await deleteChatSession(s.id); reload(); }}
              >
                <X size={11} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
