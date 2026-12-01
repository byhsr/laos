import { useEffect, useState } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { Maximize, Minimize2, Minus, PanelLeft, PanelRight, Settings, X } from 'lucide-react';
import type { Agent } from '../../types';
import { AgentAvatar } from '../ui/AgentAvatar';
import { IconButton } from '../ui/Button';

// The Tauri window, or null in the browser preview. Every call is guarded: a
// missing backend must never blank the whole app.
const appWindow = () => {
  try { return getCurrentWindow(); } catch { return null; }
};

// The workspace topbar: it spans only the column to the right of the sidebar, and
// its left side carries the open agent's identity (avatar + name), WhatsApp-style.
// The sidebar collapse + create "+" live in the left bar; a thin reopen toggle
// stays here only while the sidebar is closed so it can always be brought back.
export function QuietTopbar({ leftOpen, rightOpen, onToggleLeft, onToggleRight, onOpenSettings, onOpenProfile, agent }: {
  leftOpen: boolean;
  rightOpen: boolean;
  onToggleLeft: () => void;
  onToggleRight: () => void;
  onOpenSettings: () => void;
  onOpenProfile: () => void;
  agent: Agent | null;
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
    `app-no-drag h-7 w-7 rounded-lg ${active ? 'bg-surface text-foreground' : 'text-muted hover:bg-surface hover:text-foreground'}`;
  const winBtn = 'app-no-drag h-7 w-7 rounded-lg text-muted hover:bg-surface hover:text-foreground';

  return (
    <div className="app-drag relative z-50 flex h-12 flex-none items-center gap-2 border-b border-border px-3 select-none">
      {/* Only present when the sidebar is closed — otherwise its own header owns
          the collapse toggle. This keeps the sidebar always reopenable. */}
      {!leftOpen && (
        <IconButton className={toggleBtn(false)} label="show chats" onClick={onToggleLeft}>
          <PanelLeft className="h-3.5 w-3.5" />
        </IconButton>
      )}

      {agent && (
        <button
          type="button"
          onClick={onOpenProfile}
          className="app-no-drag focus-ring flex min-w-0 cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 transition-colors hover:bg-surface"
        >
          <AgentAvatar agent={agent} size={18} />
          <span className="min-w-0 truncate font-mono text-[12px] text-foreground">{agent.name}</span>
        </button>
      )}

      <div className="ml-auto flex items-center gap-1">
        <IconButton className={toggleBtn(false)} label="settings" onClick={onOpenSettings}>
          <Settings className="h-3.5 w-3.5" />
        </IconButton>
        <IconButton className={toggleBtn(rightOpen)} label={rightOpen ? 'hide panel' : 'show panel'} onClick={onToggleRight}>
          <PanelRight className="h-3.5 w-3.5" />
        </IconButton>
        <span className="mx-1 h-4 w-px shrink-0 bg-border" />
        <IconButton className={winBtn} label="minimize" onClick={minimize}><Minus className="h-3 w-3" strokeWidth={2.5} /></IconButton>
        <IconButton className={winBtn} label={maximized ? 'restore' : 'maximize'} onClick={toggleMax}>
          {maximized ? <Minimize2 className="h-3 w-3" /> : <Maximize className="h-3 w-3" />}
        </IconButton>
        <IconButton className={`${winBtn} hover:bg-danger hover:text-white`} label="close" onClick={close}><X className="h-3 w-3" /></IconButton>
      </div>
    </div>
  );
}
