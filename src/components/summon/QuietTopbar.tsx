import { useEffect, useState } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { Maximize, Minimize2, Minus, PanelLeft, PanelRight, SquarePen, X } from 'lucide-react';
import { IconButton } from '../ui/Button';
import { AgentAvatar } from '../ui/AgentAvatar';
import type { Agent } from '../../types';

// The Tauri window, or null in the browser preview. Every call is guarded: a
// missing backend must never blank the whole app.
const appWindow = () => {
  try { return getCurrentWindow(); } catch { return null; }
};

// The window chrome: the two panel toggles, the agent pill, new chat, and the
// window controls. Transparent and drag-able — the workspace sits beneath it.
export function QuietTopbar({ agent, leftOpen, rightOpen, onToggleLeft, onToggleRight, onNewChat, onAgentPill }: {
  agent: Agent | null;
  leftOpen: boolean;
  rightOpen: boolean;
  onToggleLeft: () => void;
  onToggleRight: () => void;
  onNewChat: () => void;
  onAgentPill: () => void;
}) {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    const win = appWindow();
    if (!win) return;
    let unlisten: (() => void) | undefined;
    win.isMaximized().then(setMaximized).catch(() => {});
    win.onResized(() => win.isMaximized().then(setMaximized).catch(() => {})).then((fn) => { unlisten = fn; }).catch(() => {});
    return () => { unlisten?.(); };
  }, []);

  const minimize = () => { appWindow()?.minimize().catch(() => {}); };
  const toggleMax = () => { appWindow()?.toggleMaximize().catch(() => {}); };
  const close = () => { appWindow()?.close().catch(() => {}); };

  const toggleBtn = (active: boolean) =>
    `app-no-drag h-8 w-8 rounded-lg ${active ? 'bg-surface text-foreground' : 'text-muted hover:bg-surface hover:text-foreground'}`;
  const winBtn = 'app-no-drag h-8 w-8 rounded-lg text-muted hover:bg-surface hover:text-foreground';

  return (
    <div className="app-drag relative z-50 flex h-11 flex-none items-center gap-1 px-2 select-none">
      <IconButton className={toggleBtn(leftOpen)} label={leftOpen ? 'hide chats' : 'show chats'} onClick={onToggleLeft}>
        <PanelLeft className="h-4 w-4" />
      </IconButton>
      <button
        type="button"
        onClick={onAgentPill}
        className="app-no-drag material-strong focus-ring inline-flex min-w-0 cursor-pointer items-center gap-2 rounded-full border border-border py-1 pr-3 pl-1.5 text-foreground transition-colors hover:border-foreground/30"
      >
        {agent && <AgentAvatar agent={agent} size={20} />}
        <span className="min-w-0 max-w-[180px] truncate font-mono text-[11px]">{agent?.name ?? 'agent'}</span>
      </button>
      <IconButton className="app-no-drag h-8 w-8" label="new chat" onClick={onNewChat}>
        <SquarePen className="h-4 w-4" />
      </IconButton>

      <div className="ml-auto flex items-center gap-0.5">
        <IconButton className={toggleBtn(rightOpen)} label={rightOpen ? 'hide activity' : 'show activity'} onClick={onToggleRight}>
          <PanelRight className="h-4 w-4" />
        </IconButton>
        <span className="mx-0.5 h-4 w-px shrink-0 bg-border" />
        <IconButton className={winBtn} label="minimize" onClick={minimize}><Minus className="h-3.5 w-3.5" strokeWidth={2.5} /></IconButton>
        <IconButton className={winBtn} label={maximized ? 'restore' : 'maximize'} onClick={toggleMax}>
          {maximized ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize className="h-3.5 w-3.5" />}
        </IconButton>
        <IconButton className={`${winBtn} hover:bg-danger hover:text-white`} label="close" onClick={close}><X className="h-3.5 w-3.5" /></IconButton>
      </div>
    </div>
  );
}
