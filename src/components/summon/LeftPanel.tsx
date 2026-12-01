import { useEffect, useMemo, useState } from 'react';
import { Bell, Blocks, Bot, Brain, Cable, Home, Lightbulb, ListChecks, MessageSquarePlus, PanelLeft, Send, SquareTerminal, Terminal, Workflow } from 'lucide-react';
import { AgentAvatar } from '../ui/AgentAvatar';
import { IconButton } from '../ui/Button';
import { tabCls } from '../ui/tabs';
import { CreateMenu } from './CreateMenu';
import { ContextMenuAt } from '../ui/ContextMenu';
import { agentMenuItems } from '../ui/agentMenu';
import { DeleteConfirm } from '../ui/DeleteConfirm';
import { useNotifications } from '../../hooks/useNotifications';
import { useManagerStore } from '../../hooks/useManager';
import { useActivity } from '../../hooks/useActivity';
import { listChatSessions } from '../../runtime';
import type { Agent, CreateKind, View } from '../../types';

const MIN_SIDEBAR = 200;
const MAX_SIDEBAR = 460;
const DEFAULT_SIDEBAR = 260;

// The left panel: the chat list and the section controls, side by side as two tabs.
// Agents is a messaging-app list; Controls is every destination the old icon rail
// held. Picking either pushes the centre workspace (a flex column) — it never
// overlays it.
const NAV: { view: View; label: string; icon: React.ReactNode }[] = [
  { view: 'home', label: 'home', icon: <Home size={14} /> },
  { view: 'agents', label: 'agents', icon: <Bot size={14} /> },
  { view: 'memory', label: 'memory', icon: <Brain size={14} /> },
  { view: 'connections', label: 'connections', icon: <Cable size={14} /> },
  { view: 'workflows', label: 'workflows', icon: <Workflow size={14} /> },
  { view: 'tasks', label: 'tasks', icon: <ListChecks size={14} /> },
  { view: 'workshop', label: 'workshop', icon: <Blocks size={14} /> },
  { view: 'runs', label: 'runs', icon: <Terminal size={14} /> },
  { view: 'telegram', label: 'telegram', icon: <Send size={14} /> },
  { view: 'terminal', label: 'terminal', icon: <SquareTerminal size={14} /> },
  { view: 'items', label: 'items', icon: <Lightbulb size={14} /> },
  { view: 'notifications', label: 'notifications', icon: <Bell size={14} /> },
];

// The last-message time as a chat list shows it: drop the seconds, keep am/pm.
function chatTime(time: string): string {
  return time.replace(/(\d{1,2}:\d{2}):\d{2}/, '$1').trim();
}

// A persisted session's timestamp, shown like a chat list: today reads as a time,
// older reads as a short date.
function sessionLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay
    ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

// A compact agent list: just the avatar and the name, like a messaging inbox.
// Right-clicking a row opens the shared agent menu (open, split, settings, pin,
// delete) — the same one the agents browser uses.
export function LeftPanel({ view, setView, agents, selectedAgentId, onOpenAgent, onNewChat, onOpenSplit, onSettings, onTogglePin, onDelete, onCreate, onToggleSidebar }: {
  view: View;
  setView: (v: View) => void;
  agents: Agent[];
  selectedAgentId: string | null;
  onOpenAgent: (id: string) => void;
  onNewChat: () => void;
  onOpenSplit: (id: string) => void;
  onSettings: (id: string) => void;
  onTogglePin: (id: string, pinned: boolean) => void;
  onDelete: (id: string) => void;
  onCreate: (kind: CreateKind) => void;
  onToggleSidebar: () => void;
}) {
  const [tab, setTab] = useState<'agents' | 'controls'>('agents');
  const [menu, setMenu] = useState<{ x: number; y: number; agent: Agent } | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<Agent | null>(null);
  // The sidebar's width is drag-resizable (the right-edge handle sets it) and
  // persisted across sessions.
  const [width, setWidth] = useState<number>(() => {
    try {
      const v = Number(localStorage.getItem('laos.leftWidth'));
      return Number.isFinite(v) && v >= MIN_SIDEBAR ? Math.min(v, MAX_SIDEBAR) : DEFAULT_SIDEBAR;
    } catch { return DEFAULT_SIDEBAR; }
  });
  const onResizeStart = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = width;
    const move = (ev: PointerEvent) => {
      const w = Math.max(MIN_SIDEBAR, Math.min(Math.round(startW + (ev.clientX - startX)), MAX_SIDEBAR));
      try { localStorage.setItem('laos.leftWidth', String(w)); } catch { /* ignore */ }
      setWidth(w);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      document.body.style.cursor = '';
    };
    document.body.style.cursor = 'col-resize';
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const unread = useNotifications((s) => s.unread);
  const busy = useManagerStore((s) => s.busy);
  const activeAgentId = useManagerStore((s) => s.activeAgentId);
  // Subscribe to a stable string of *which* agents are live, not the whole items
  // array — otherwise every streamed step re-rendered this whole list.
  const liveIds = useActivity((s) => {
    const ids = new Set<string>();
    for (const i of s.items) if (i.status === 'running') { ids.add(i.agentId); if (i.assignedAgent) ids.add(i.assignedAgent); }
    return [...ids].sort().join(',');
  });
  const liveSet = useMemo(() => new Set(liveIds ? liveIds.split(',') : []), [liveIds]);
  // The last-message time per agent, as a stable string so streamed tokens (which
  // change content but not the time) never re-render this list.
  const lastTimes = useManagerStore((s) => {
    const parts: string[] = [];
    for (const id of Object.keys(s.conversations)) {
      const conv = s.conversations[id];
      const last = conv[conv.length - 1];
      if (last?.time) parts.push(`${id}=${last.time}`);
    }
    return parts.sort().join('|');
  });
  const timeMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const part of lastTimes ? lastTimes.split('|') : []) {
      const at = part.indexOf('=');
      if (at > 0) map[part.slice(0, at)] = part.slice(at + 1);
    }
    return map;
  }, [lastTimes]);
  // For agents not opened this session, the last chat time comes from their most
  // recent persisted session, so the list still reads like a real chat inbox.
  const [sessionAt, setSessionAt] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    void Promise.all(agents.map((a) =>
      listChatSessions(a.id)
        .then((ss) => [a.id, ss.reduce((m, s) => (s.updatedAt > m ? s.updatedAt : m), '')] as const)
        .catch(() => [a.id, ''] as const),
    )).then((pairs) => {
      if (!alive) return;
      const next: Record<string, string> = {};
      for (const [id, at] of pairs) if (at) next[id] = at;
      setSessionAt(next);
    });
    return () => { alive = false; };
  }, [agents]);
  // What the row shows: the live conversation time if it has one, else the last
  // persisted session.
  const whenLabel = (id: string): string =>
    timeMap[id] ? chatTime(timeMap[id]) : sessionAt[id] ? sessionLabel(sessionAt[id]) : '';
  const lead = agents.find((a) => a.isManager) ?? null;
  const rest = agents
    .filter((a) => !a.isManager)
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || a.name.localeCompare(b.name));
  const list = lead ? [lead, ...rest] : rest;

  // An agent is "live" when it owns a running activity item or the in-flight turn.
  const isLive = (id: string) => (busy && activeAgentId === id) || liveSet.has(id);

  return (
    <>
      <div className="app-no-drag relative flex min-h-0 shrink-0 flex-col border-r border-border" style={{ width }}>
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="resize sidebar"
          onPointerDown={onResizeStart}
          className="absolute inset-y-0 right-0 z-10 w-1 cursor-col-resize bg-transparent transition-colors hover:bg-foreground/20"
        />
        {/* The sidebar header matches the workspace topbar's height and hairline, so
            the two read as one continuous bar across the window. */}
        <div className="flex h-12 flex-none items-center gap-1 border-b border-border px-2.5">
          <IconButton label="hide chats" className="h-6 w-6" onClick={onToggleSidebar}>
            <PanelLeft size={13} />
          </IconButton>
          <CreateMenu
            onCreate={onCreate}
            triggerClassName="app-no-drag grid h-6 w-6 place-items-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-foreground"
          />
        </div>

        {tab === 'agents' ? (
          <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-2.5 py-3">
            {list.length === 0 && <p className="m-0 px-1 font-mono text-[10px] text-muted">no agents yet</p>}
            {list.map((a) => {
              const active = a.isManager
                ? (view === 'manager' || (view === 'agent' && selectedAgentId === a.id))
                : (view === 'agent' && selectedAgentId === a.id);
              const live = isLive(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onOpenAgent(a.id)}
                  onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, agent: a }); }}
                  className={`focus-ring mb-1 flex w-full cursor-pointer items-center gap-3 rounded-xl border px-2.5 py-2 text-left font-mono text-[11px] transition-colors ${
                    active ? 'border-border bg-background text-foreground' : 'border-transparent text-muted hover:bg-background hover:text-foreground'
                  }`}
                >
                  <span className="relative shrink-0">
                    <AgentAvatar agent={a} size={32} />
                    {live && <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-chat-accent" />}
                  </span>
                  <span className="flex min-w-0 flex-1 items-center gap-1.5">
                    <span className="min-w-0 flex-1 truncate text-[12px] text-foreground">{a.name}</span>
                    {a.pinned && <span className="shrink-0 text-[8px] text-muted">pinned</span>}
                  </span>
                  {whenLabel(a.id) && (
                    <span className="shrink-0 self-start pt-0.5 font-mono text-[10px] text-muted">{whenLabel(a.id)}</span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-2.5 py-3">
            {NAV.map((n) => (
              <button
                key={n.view}
                type="button"
                onClick={() => setView(n.view)}
                className={`focus-ring mb-0.5 flex w-full cursor-pointer items-center gap-2.5 rounded-lg border px-2 py-2 text-left font-mono text-[11px] transition-colors ${
                  view === n.view ? 'border-border bg-background text-foreground' : 'border-transparent text-muted hover:bg-background hover:text-foreground'
                }`}
              >
                <span className="shrink-0">{n.icon}</span>
                <span className="min-w-0 flex-1 truncate">{n.label}</span>
                {n.view === 'notifications' && unread > 0 && (
                  <span className="grid h-4 min-w-4 shrink-0 place-items-center rounded-full bg-chat-accent px-1 font-mono text-[9px] leading-none text-chat-accent-foreground">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        {/* The agents / controls switch lives at the foot of the sidebar, like a
            bottom tab bar, so the top is free for the list itself. */}
        <div className="flex items-center gap-1 border-t border-border px-2.5 py-2">
          <button type="button" className={`${tabCls(tab === 'agents')} cursor-pointer`} onClick={() => setTab('agents')}>agents</button>
          <button type="button" className={`${tabCls(tab === 'controls')} cursor-pointer`} onClick={() => setTab('controls')}>controls</button>
          {tab === 'agents' && (
            <IconButton label="new chat" className="ml-auto h-6 w-6" onClick={onNewChat}>
              <MessageSquarePlus size={13} />
            </IconButton>
          )}
        </div>
      </div>

      {menu && (
        <ContextMenuAt
          items={agentMenuItems(menu.agent, {
            onOpen: onOpenAgent,
            onOpenSplit,
            onSettings,
            onTogglePin,
            onDelete: (a) => setConfirmTarget(a),
          })}
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
        />
      )}

      {confirmTarget && (
        <DeleteConfirm
          name={confirmTarget.name}
          description="This permanently removes the agent and its configuration."
          onCancel={() => setConfirmTarget(null)}
          onConfirm={() => { onDelete(confirmTarget.id); setConfirmTarget(null); }}
        />
      )}
    </>
  );
}
