import { Bot, Boxes, FileCode2, FolderPlus, Plus, Sparkles, Workflow, Wrench } from 'lucide-react';
import type { CreateKind } from '../../types';
import { ContextMenu, type MenuItem } from '../ui/ContextMenu';

// What the "+" can create. Each entry reuses the exact path its own view already
// uses (see App.createEntity). Shared by the left bar's create button.
const CREATE: { kind: CreateKind; label: string; icon: React.ReactNode }[] = [
  { kind: 'agent', label: 'new agent', icon: <Bot size={13} /> },
  { kind: 'workflow', label: 'new workflow', icon: <Workflow size={13} /> },
  { kind: 'skill', label: 'new skill', icon: <Sparkles size={13} /> },
  { kind: 'script', label: 'new app', icon: <FileCode2 size={13} /> },
  { kind: 'project', label: 'new project', icon: <FolderPlus size={13} /> },
  { kind: 'tool', label: 'new tool', icon: <Wrench size={13} /> },
  { kind: 'model', label: 'new model', icon: <Boxes size={13} /> },
];

export function CreateMenu({ onCreate, triggerClassName }: {
  onCreate: (kind: CreateKind) => void;
  triggerClassName?: string;
}) {
  const items: MenuItem[] = CREATE.map((c) => ({
    key: c.kind, label: c.label, icon: c.icon, onSelect: () => onCreate(c.kind),
  }));
  return (
    <ContextMenu
      title="create"
      trigger={<Plus className="h-4 w-4" />}
      triggerClassName={triggerClassName ?? 'app-no-drag grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-foreground'}
      items={items}
    />
  );
}
