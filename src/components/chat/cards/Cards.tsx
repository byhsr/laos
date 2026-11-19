import { Brain, FileText, ListChecks, Terminal } from 'lucide-react';
import { MessageCard } from '../../ui/MessageCard';
import { Chip } from '../../ui/Chip';
import { StatusGlyph } from '../../ui/Status';
import type { ActivityItem } from '../../../hooks/useActivity';
import type { MemoryNotice } from '../../../hooks/useMemoryNotices';
import type { Attachment, Run } from '../../../types';

// The message-card family. Each is the shared MessageCard shell with a body and
// actions; tapping a card opens the sheet that holds the full record, so the
// thread stays the place things happen without becoming a place you navigate.

const seconds = (ms: number) => `${Math.max(1, Math.round(ms / 1000))}s`;

export function TaskCard({ item, onOpen }: { item: ActivityItem; onOpen: () => void }) {
  const running = item.status === 'running';
  return (
    <MessageCard
      icon={<ListChecks size={16} />}
      title={item.title}
      subtitle={item.detail ?? (running ? 'running…' : 'task')}
      trailing={running
        ? <span className="font-mono text-[10px] text-muted">{seconds(Date.now() - item.startedAt)}</span>
        : <StatusGlyph status={item.status === 'done' ? 'completed' : item.status} />}
      onOpen={onOpen}
      actions={<Chip onClick={onOpen}>open tasks</Chip>}
    />
  );
}

export function RunCard({ run, onOpen }: { run: Run; onOpen: () => void }) {
  const tokens = (run.promptTokens ?? 0) + (run.completionTokens ?? 0);
  return (
    <MessageCard
      icon={<Terminal size={16} />}
      title={run.input || 'run'}
      subtitle={`${run.model}${tokens ? ` · ${tokens.toLocaleString()} tok` : ''}`}
      trailing={<StatusGlyph status={run.status} />}
      onOpen={onOpen}
      actions={<Chip onClick={onOpen}>open runs</Chip>}
    />
  );
}

export function MemoryCard({ notice, onOpen, onDismiss }: { notice: MemoryNotice; onOpen: () => void; onDismiss: () => void }) {
  return (
    <MessageCard
      icon={<Brain size={16} />}
      title="saved to memory"
      subtitle={`${notice.title}${notice.count > 1 ? ` (${notice.count})` : ''}`}
      onOpen={onOpen}
      actions={<><Chip onClick={onOpen}>open memory</Chip><Chip onClick={onDismiss}>dismiss</Chip></>}
    />
  );
}

export function SourceCard({ title, kind, onOpen }: { title: string; kind: string; onOpen: () => void }) {
  return (
    <MessageCard
      icon={<FileText size={16} />}
      title={title || 'untitled'}
      subtitle={kind}
      onOpen={onOpen}
      actions={<Chip onClick={onOpen}>open gallery</Chip>}
    />
  );
}

// A media result — the images an agent produced, shown as a gallery rather than a
// bare list of files.
export function ResultCard({ items }: { items: Attachment[] }) {
  const images = items.filter((a) => a.mime.startsWith('image/'));
  if (images.length === 0) return null;
  const grid = images.length === 1 ? 'grid-cols-1' : 'grid-cols-2';
  return (
    <div className={`grid ${grid} max-w-[420px] gap-1.5`}>
      {images.map((a, i) => (
        <img key={i} src={`data:${a.mime};base64,${a.data}`} alt={a.name} className="max-h-48 w-full rounded-xl border border-border object-cover" />
      ))}
    </div>
  );
}
