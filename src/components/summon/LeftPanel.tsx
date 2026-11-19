import { Bell, Blocks, Bot, Brain, Cable, Home, Lightbulb, ListChecks, MessageSquarePlus, Send, Settings, SquareTerminal, Terminal, Workflow } from 'lucide-react';
import { AgentAvatar } from '../ui/AgentAvatar';
import { IconButton } from '../ui/Button';
import { useNotifications } from '../../hooks/useNotifications';
import type { Agent, View } from '../../types';

// The left panel: a section strip and the agent chat list, conjoined — the classic
// sidebar. Picking a section fills the centre workspace; picking an agent opens its
// chat there. It pushes the workspace (a flex column), it never overlays it.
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

export function LeftPanel({ view, setView, agents, selectedAgentId, onOpenAgent, onNewChat, width = 276 }: {
  view: View;
  setView: (v: View) => void;
  agents: Agent[];
  selectedAgentId: string | null;
  onOpenAgent: (id: string) => void;
  onNewChat: () => void;
  width?: number;
}) {
  const unread = useNotifications((s) => s.unread);
  const lead = agents.find((a) => a.isManager) ?? null;
  const rest = agents
    .filter((a) => !a.isManager)
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || a.name.localeCompare(b.name));
  const list = lead ? [lead, ...rest] : rest;

  const railBtn = (active: boolean) =>
    `h-8 w-8 ${active ? 'bg-background text-foreground' : 'text-muted hover:bg-background hover:text-foreground'}`;

  return (
    <div className="app-no-drag flex min-h-0 shrink-0" style={{ width }}>
      <nav className="flex w-11 shrink-0 flex-col items-center gap-1 border-r border-border py-2">
        {NAV.map((n) => (
          <IconButton key={n.view} label={n.label} className={railBtn(view === n.view)} onClick={() => setView(n.view)}>
            {n.view === 'notifications' && unread > 0 ? (
              <span className="relative inline-flex">
                {n.icon}
                <span className="absolute -right-1.5 -top-1.5 grid h-3 min-w-3 place-items-center rounded-full bg-chat-accent px-0.5 font-mono text-[8px] leading-none text-chat-accent-foreground">
                  {unread > 9 ? '9+' : unread}
                </span>
              </span>
            ) : n.icon}
          </IconButton>
        ))}
        <div className="mt-auto">
          <IconButton label="settings" className={railBtn(view === 'settings')} onClick={() => setView('settings')}>
            <Settings size={14} />
          </IconButton>
        </div>
      </nav>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col px-2 py-2">
        <div className="mb-1.5 flex items-center justify-between pr-0.5 pl-1">
          <span className="font-mono text-[10px] tracking-wider text-muted uppercase">chats</span>
          <IconButton label="new chat" className="h-6 w-6" onClick={onNewChat}>
            <MessageSquarePlus size={13} />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
          {list.length === 0 && <p className="m-0 px-1 font-mono text-[10px] text-muted">no agents yet</p>}
          {list.map((a) => {
            const active = a.isManager
              ? (view === 'manager' || (view === 'agent' && selectedAgentId === a.id))
              : (view === 'agent' && selectedAgentId === a.id);
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => onOpenAgent(a.id)}
                className={`focus-ring mb-0.5 flex w-full cursor-pointer items-center gap-2.5 rounded-lg border px-2 py-1.5 text-left font-mono text-[11px] transition-colors ${
                  active ? 'border-border bg-background text-foreground' : 'border-transparent text-muted hover:bg-background hover:text-foreground'
                }`}
              >
                <AgentAvatar agent={a} size={20} />
                <span className="min-w-0 flex-1 truncate">{a.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
