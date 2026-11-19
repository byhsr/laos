import { AgentAvatar } from '../ui/AgentAvatar';
import { ListRow } from '../ui/ListRow';
import { Sheet } from '../ui/Sheet';
import type { Agent } from '../../types';

// The chat list, summoned from the topbar's history button. Lead agent first,
// then pinned, then the rest by name — the same order the old sidebar used. Picking
// a row opens that chat.
export function AgentListSheet({ open, onClose, agents, selectedId, onPick }: {
  open: boolean;
  onClose: () => void;
  agents: Agent[];
  selectedId: string | null;
  onPick: (id: string) => void;
}) {
  const lead = agents.find((a) => a.isManager) ?? null;
  const rest = agents
    .filter((a) => !a.isManager)
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || a.name.localeCompare(b.name));
  const list = lead ? [lead, ...rest] : rest;

  return (
    <Sheet open={open} onClose={onClose} title="chats">
      <div className="flex flex-col gap-0.5 pt-1">
        {list.length === 0 && <p className="px-2 py-3 font-mono text-[11px] text-muted">no agents yet</p>}
        {list.map((a) => (
          <ListRow
            key={a.id}
            icon={<AgentAvatar agent={a} size={26} />}
            title={a.name}
            subtitle={a.isManager ? 'lead agent' : a.model || undefined}
            onClick={() => { onPick(a.id); onClose(); }}
            className={a.id === selectedId ? 'bg-background' : ''}
          />
        ))}
      </div>
    </Sheet>
  );
}
