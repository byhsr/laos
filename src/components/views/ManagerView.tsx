import { useEffect, useRef, useState } from 'react';
import { Activity, ArrowDown, CornerDownLeft, Info, MessageSquare, MessageSquarePlus, RotateCcw, Settings, StickyNote, Trash2 } from 'lucide-react';
import { ContextMenu, type MenuItem } from '../ui/ContextMenu';
import type { Agent, Attachment, Integration, ModelConfig, Reasoning, Task, Tool } from '../../types';
import { useManagerStore, type ChatEntry } from '../../hooks/useManager';
import { useTasksStore } from '../../hooks/useTasks';
import { useAgentsStore } from '../../hooks/useAgents';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';
import { Slider } from '../ui/Slider';
import { REASONING_STOPS } from '../../reasoning';
import { SidePanel } from '../ui/SidePanel';
import { AgentAvatar, PersonaPicker } from '../ui/AgentAvatar';
import { Checkbox } from '../ui/Checkbox';
import { MultiDropdown } from '../ui/MultiDropdown';
import { StatusTag } from '../ui/Status';
import { FIELD_LABEL_CLS, GROUP_LABEL_CLS, INPUT_CLS, PROSE_CLS } from '../ui/Input';
import { ChatComposer } from '../chat/ChatComposer';
import { ScribbleLayer } from '../chat/ScribbleLayer';
import { useStickToBottom } from '../../hooks/useStickToBottom';
import { MessageBubble } from '../chat/MessageBubble';
import { EmptyChat } from '../chat/EmptyChat';
import { ProgressiveEdge } from '../ui/ProgressiveEdge';
import { ArtifactsMenu } from '../chat/ArtifactsMenu';
import { useActivity } from '../../hooks/useActivity';
import { toast } from '../../hooks/useToast';
import { deleteChatSession, getChatSession, getScratchpad, listChatSessions, rateTurn } from '../../runtime';

const fieldLabel = `${FIELD_LABEL_CLS} mt-4`;

// The lead agent (Laos). Like every agent window, chat is the surface and the
// secondary views (info, config) open as a side window from the ⋯ menu.
export function ManagerView({ agent, agents, integrations, models, tools, openConfigRequest = 0, docked = true }: { agent?: Agent; agents: Agent[]; integrations: Integration[]; models: ModelConfig[]; tools: Tool[]; openConfigRequest?: number; docked?: boolean }) {
  // `agent` is the Manager's own record when it is opened in a split pane; as the
  // full-root view it is found on the roster like before.
  const managerId = agent?.id ?? agents.find((a) => a.isManager)?.id ?? 'manager';
  // The lead agent's configured name is the only name shown anywhere — nothing
  // user-facing hardcodes it.
  const leadName = (agent ?? agents.find((a) => a.isManager))?.name?.trim() || 'Manager';
  // Read the manager's own conversation directly (like AgentWindow), so the
  // visible chat survives tab switches regardless of the shared currentAgentId.
  const messages = useManagerStore(useShallow((s) => s.conversations[managerId] ?? []));
  const busy = useManagerStore((s) => s.busy);
  const steps = useManagerStore((s) => s.steps);
  const currentAgentId = useManagerStore((s) => s.currentAgentId);
  const activeAgentId = useManagerStore((s) => s.activeAgentId);
  const setCurrentAgent = useManagerStore((s) => s.setCurrentAgent);
  const send = useManagerStore((s) => s.send);
  const cancel = useManagerStore((s) => s.cancel);
  const loadHistory = useManagerStore((s) => s.loadHistory);
  const reset = useManagerStore((s) => s.reset);
  const newSession = useManagerStore((s) => s.newSession);
  const tasks = useTasksStore((s) => s.tasks);
  const loadTasks = useTasksStore((s) => s.loadTasks);
  const scrollRef = useRef<HTMLDivElement>(null);
  const activityOpen = useActivity((s) => s.open);
  const toggleActivity = useActivity((s) => s.toggle);
  const [panel, setPanel] = useState<'info' | 'config' | 'scratchpad' | null>(null);
  const [mgrDraft, setMgrDraft] = useState<Agent | null>(null);
  const avatarRef = useRef<HTMLInputElement>(null);

  // Custom avatar: read the file as a data URL and keep it on the agent record.
  const onPickAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast('image must be under 2 MB', 'error'); return; }
    const reader = new FileReader();
    reader.onload = () => setMgrDraft((d) => (d ? { ...d, avatar: String(reader.result ?? '') } : d));
    reader.onerror = () => toast('could not read that image', 'error');
    reader.readAsDataURL(file);
  };
  const [sessions, setSessions] = useState<{ id: string; title: string; createdAt: string; updatedAt: string }[]>([]);
  const sessionId = useManagerStore((s) => s.sessionIds[managerId] ?? null);
  // The agent's own working pad for this chat, loaded only when it's peeked at.
  const [scratchpad, setScratchpad] = useState('');
  useEffect(() => {
    if (panel !== 'scratchpad') return;
    let alive = true;
    void getScratchpad(sessionId, managerId).then((pad) => { if (alive) setScratchpad(pad); });
    return () => { alive = false; };
  }, [panel, sessionId, managerId]);
  const persistAgent = useAgentsStore((s) => s.persistAgent);

  const managerAgent = agent ?? agents.find((a) => a.isManager) ?? {
    id: 'manager', name: 'Manager', objective: '', model: models.find((m) => m.enabled)?.id ?? '',
    reasoning: models.find((m) => m.enabled)?.reasoning ?? 'auto', toolIds: [],
    integrations: [], skillIds: [], memory: true, permissions: ['network'], homePath: 'agents/manager', color: '', x: 0, y: 0, isManager: true,
  };

  // Tools the Manager can be opted into — grouped by MCP server, same shape as
  // the agent window's picker. MCP tools are opt-in: attaching one offers it to
  // the Manager (and only then is it listed in, and sent with, its prompt).
  const enabledTools = tools.filter((t) => t.enabled);
  // A suite is one row but many callable tools, so the picker says how many.
  const toolLabel = (t: Tool) => {
    const n = t.config?.actions?.length ?? 0;
    return n > 1 ? `${t.name} (${n} actions)` : t.name;
  };
  const toolOptions = [
    ...enabledTools.filter((t) => t.kind !== 'mcp').map((t) => ({ value: t.id, label: toolLabel(t) })),
    ...enabledTools.filter((t) => t.kind === 'mcp')
      .map((t) => ({ value: t.id, label: t.name, group: `mcp · ${String(t.config?.serverName ?? t.integrationId)}` }))
      .sort((a, b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label)),
  ];

  const openConfig = () => {
    const a = useActivity.getState();
    a.setTab('config');
    a.setOpen(true);
  };

  const saveConfig = async () => {
    if (!mgrDraft) return;
    await persistAgent(mgrDraft);
    toast(`${leadName} config saved`, 'success');
    setPanel(null);
  };

  useEffect(() => { loadTasks(); }, [loadTasks]);
  useEffect(() => {
    loadHistory(managerId);
    listChatSessions(managerId).then(setSessions).catch(() => {});
  }, [managerId, loadHistory]);
  // The list is otherwise only read once, so a chat started this session would not
  // show until a relaunch. Reload it whenever the info panel (which holds it) opens.
  useEffect(() => {
    if (panel !== 'info') return;
    listChatSessions(managerId).then(setSessions).catch(() => {});
  }, [panel, managerId]);
  const { atBottom, scrollToBottom } = useStickToBottom(scrollRef, messages);
  // "Settings" from the sidebar's context menu reopens the config panel.
  useEffect(() => {
    if (openConfigRequest > 0) openConfig();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openConfigRequest]);

  // Deterministic command handler — these never reach the LLM.
  const runCommand = (cmd: string, text: string): string | null => {
    const arg = (re: RegExp) => { const m = text.match(re); return m ? m[1].trim() : null; };

    if (cmd === '/agents') {
      const list = agents.filter((a) => !a.isManager);
      if (list.length === 0) return 'No agents yet. Create one with "create an agent…".';
      return list.map((a) => `- **${a.name}** (${a.model})\n  ${a.objective || 'no objective'}`).join('\n');
    }
    if (cmd === '/tasks') {
      if (tasks.length === 0) return 'No tasks yet.';
      return tasks.map((t) => `- **${t.status}** → ${agents.find((a) => a.id === t.assignedAgent)?.name ?? t.assignedAgent}: ${t.input}`).join('\n');
    }
    if (cmd === '/help') {
      return `Available commands:\n- /agents — list agents\n- /tasks — list tasks\n- /switch &lt;agent&gt; — switch conversation to an agent\n- /help — this message\n\nEverything else goes to ${leadName}.`;
    }
    if (cmd === '/switch') {
      const name = arg(/^\/switch\s+(.+)$/i);
      if (!name) return 'Usage: /switch &lt;agent name&gt;';
      const agent = agents.find((a) => !a.isManager && a.name.toLowerCase().includes(name.toLowerCase()));
      if (!agent) return `No agent named "${name}". Try /agents to list them.`;
      setCurrentAgent(agent.id);
      return `Switched to **${agent.name}**.`;
    }
    return null;
  };

  const echo = (agentId: string, reply: string) => {
    useManagerStore.setState((s) => {
      const conv = { ...s.conversations, [agentId]: [...(s.conversations[agentId] ?? []), { role: 'assistant' as const, content: reply, time: new Date().toLocaleTimeString() }] };
      return { conversations: conv, messages: conv[agentId] };
    });
  };

  const submit = async (text: string, attachments: Attachment[]) => {
    // Deterministic slash commands — resolved locally, no LLM involved.
    const cmd = text.toLowerCase().split(/\s+/)[0];
    const reply = runCommand(cmd, text);
    if (reply !== null) {
      const agentId = useManagerStore.getState().currentAgentId ?? managerAgent.id;
      echo(agentId, reply);
      return;
    }
    await send(text, managerAgent, attachments);
  };

  const activeTasks = tasks.filter((t) => t.status === 'pending' || t.status === 'running');

  const menuItems: MenuItem[] = [
    { key: 'chat', label: 'chat', icon: <MessageSquare size={13} />, active: panel === null, onSelect: () => setPanel(null) },
    { key: 'activity', label: 'activity panel', icon: <Activity size={13} />, active: activityOpen, onSelect: toggleActivity },
    { key: 'info', label: 'info', icon: <Info size={13} />, active: panel === 'info', onSelect: () => setPanel('info') },
    // Hidden by default: the pad is the agent's own workspace, this is just a peek.
    { key: 'scratchpad', label: 'scratchpad', icon: <StickyNote size={13} />, active: panel === 'scratchpad', onSelect: () => setPanel('scratchpad') },
    { key: 'config', label: 'config', icon: <Settings size={13} />, active: panel === 'config', onSelect: openConfig },
    { key: 'new', label: 'new chat', icon: <MessageSquarePlus size={13} />, dividerBefore: true, onSelect: () => {
      const m = agents.find((a) => a.id === managerId)?.model ?? models.find((x) => x.enabled)?.id ?? '';
      void newSession(managerId, m);
    } },
    { key: 'reset', label: 'reset memory', icon: <RotateCcw size={13} />, onSelect: () => { void reset(managerId); } },
  ];

  return (
    <div className="relative flex h-full flex-col gap-1">
      <header className="flex shrink-0 items-center justify-end gap-1">
        <ArtifactsMenu agentId={managerId} sessionId={sessionId} />
      </header>

      <div className="flex min-h-0 flex-1 flex-row">
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <ScribbleLayer storeKey={managerId} scrollRef={scrollRef} />
          <ProgressiveEdge side="bottom" />
          <div ref={scrollRef} className="relative z-10 min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pt-4 pb-36">
            <div className="mx-auto w-full max-w-[var(--chat-max)]">
              {messages.length === 0 && !busy ? (
                <EmptyChat onPick={(t) => void submit(t, [])} />
              ) : (
                <div className="flex flex-col gap-4">
                  {messages.map((m, i) => (
                    <MessageBubble
                      key={i}
                      role={m.role}
                      content={m.content}
                      attachments={m.attachments}
                      steps={steps}
                      agentId={managerId}
                      onPrompt={(t) => void submit(t, [])}
                      streaming={busy && activeAgentId === managerId && i === messages.length - 1 && m.role === 'assistant'}
                      onRate={m.role === 'assistant' && i === messages.length - 1 && !busy
                        ? (signal) => void rateTurn(managerId, signal, m.content)
                        : undefined}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
          {!atBottom && messages.length > 0 && (
            <button
              type="button"
              aria-label="jump to latest"
              onClick={scrollToBottom}
              className="focus-ring material-strong absolute bottom-28 left-1/2 z-20 grid h-8 w-8 -translate-x-1/2 cursor-pointer place-items-center rounded-full border border-border text-muted shadow-soft transition-colors hover:text-foreground"
            >
              <ArrowDown size={14} />
            </button>
          )}
          <ChatComposer
            busy={busy}
            placeholder="Message"
            onSend={submit}
            onCancel={cancel}
          />
        </div>
      </div>

    </div>
  );
}
