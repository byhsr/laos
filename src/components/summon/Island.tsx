import { Brain, Cable, ChevronDown, ListChecks, Sparkles, Terminal, Workflow, Wrench } from 'lucide-react';
import type { Agent } from '../../types';
import { AgentAvatar } from '../ui/AgentAvatar';
import { useManagerStore } from '../../hooks/useManager';
import { useActivity } from '../../hooks/useActivity';
import type { SpaceSection } from './Space';

// The island: a floating bar at the centre pane's top that carries the active
// agent's identity and a one-line live status. It sits above the chat, which is
// padded by --island-h so nothing hides beneath it. Clicking it opens the agent's
// profile window (memory, tools, connections, persona, tasks, runs, workflows) as
// a floating sheet — the same surfaces the Space views render, summoned in place.
const OPTIONS: { section: SpaceSection; label: string; icon: React.ReactNode }[] = [
  { section: 'memory', label: 'memory', icon: <Brain size={12} /> },
  { section: 'tools', label: 'tools', icon: <Wrench size={12} /> },
  { section: 'connections', label: 'connections', icon: <Cable size={12} /> },
  { section: 'persona', label: 'persona', icon: <Sparkles size={12} /> },
  { section: 'tasks', label: 'tasks', icon: <ListChecks size={12} /> },
  { section: 'runs', label: 'runs', icon: <Terminal size={12} /> },
  { section: 'workflows', label: 'workflows', icon: <Workflow size={12} /> },
];

// The list of sections the profile window switches between; kept here so the
// island and the profile window agree on the order and labels.
export const PROFILE_SECTIONS = OPTIONS;

export function Island({ agent, onOpenProfile }: { agent: Agent | null; onOpenProfile: () => void }) {
  const busy = useManagerStore((s) => s.busy);
  const activeAgentId = useManagerStore((s) => s.activeAgentId);

  // The agent's live line: the latest concrete step of its running activity.
  // Read as a plain string so the island only re-renders when the visible text
  // changes — subscribing to the whole `items` array re-rendered it on every
  // streamed step.
  const live = useActivity((s) => {
    if (!agent) return undefined;
    const running = s.items.find((i) => i.status === 'running' && (i.agentId === agent.id || i.assignedAgent === agent.id));
    if (!running) return undefined;
    const last = [...running.steps].reverse().find((st) => st.kind !== 'think') ?? running.steps[running.steps.length - 1];
    return last?.text;
  });

  if (!agent) return null;

  const working = busy && activeAgentId === agent.id;
  const status = live ?? (working ? 'working…' : undefined);

  return (
    <div className="pointer-events-none absolute top-2 left-1/2 z-40 -translate-x-1/2">
      <button
        type="button"
        onClick={onOpenProfile}
        className="material-strong pointer-events-auto focus-ring flex min-w-[180px] cursor-pointer items-center gap-2 overflow-hidden rounded-2xl border border-border px-2 py-1 text-left text-foreground shadow-soft"
      >
        <AgentAvatar agent={agent} size={18} playing={working} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-mono text-[11px] leading-tight text-foreground">{agent.name}</span>
          {status && <span className="block truncate font-mono text-[9px] leading-tight text-muted">{status}</span>}
        </span>
        <ChevronDown size={11} className="shrink-0 text-muted" />
      </button>
    </div>
  );
}
