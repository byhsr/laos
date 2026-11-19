import { useEffect, useRef, useState } from 'react';
import { Activity, AlertTriangle, ArrowDown, Check, ChevronRight, History, Info, Lock, MessageSquare, MessageSquarePlus, PanelRight, Plug, Plus, RotateCcw, Settings, StickyNote, Trash2 } from 'lucide-react';
import { ContextMenu, type MenuItem } from './ui/ContextMenu';
import type { Agent, Attachment, ChatStep, ExecutionResult, Integration, ModelConfig, Reasoning, Run, Skill, Tool, View } from '../types';
import { ToolFormDrawer } from './views/ToolsView';
import { emptyTool } from '../types';
import { useToolsStore } from '../hooks/useTools';
import { useAgentsStore } from '../hooks/useAgents';
import { Select } from './ui/Select';
import { Slider } from './ui/Slider';
import { REASONING_STOPS } from '../reasoning';
import { MultiDropdown } from './ui/MultiDropdown';
import { AgentAvatar, PersonaPicker } from './ui/AgentAvatar';
import { Button } from './ui/Button';
import { Section } from './ui/Section';
import { SidePanel } from './ui/SidePanel';
import { StatusGlyph, StatusTag, statusClass } from './ui/Status';
import { FIELD_LABEL_CLS, GROUP_LABEL_CLS, INPUT_CLS, PROSE_CLS } from './ui/Input';
import { ChatComposer } from './chat/ChatComposer';
import { ScribbleLayer } from './chat/ScribbleLayer';
import { MessageBubble, EMPTY_REPLY } from './chat/MessageBubble';
import { EmptyChat } from './chat/EmptyChat';
import { CardLane } from './chat/CardLane';
import { ActivityPanel } from './chat/ActivityPanel';
import { ProgressiveEdge } from './ui/ProgressiveEdge';
import { ArtifactsMenu } from './chat/ArtifactsMenu';
import { useActivity } from '../hooks/useActivity';
import { toast } from '../hooks/useToast';
import { listChatSessions, getChatSession, getScratchpad, createChatSession, deleteChatSession, closeSession, renameChatSession, streamChat, cancelChatStream, newChatStreamId, rateTurn, createDocument, type StreamStep } from '../runtime';
import { useRunsStore } from '../hooks/useRuns';
import { useAgentChatBackdrop, useAgentBackdrop } from '../hooks/useAgentBackdrop';
import { readBackgroundImage } from '../hooks/useGlass';
import { useManagerStore, titleFrom, type ChatEntry } from '../hooks/useManager';
import { useProjectsStore } from '../hooks/useProjects';
import { useConfirmStore } from '../hooks/useConfirm';
import { useStickToBottom } from '../hooks/useStickToBottom';
import { mergeStep } from '../chatSteps';
import { useShallow } from 'zustand/react/shallow';
import { DeleteConfirm } from './ui/DeleteConfirm';
import { Checkbox } from './ui/Checkbox';
import { createDeltaBuffer } from '../streamBuffer';

const isComplete = (a: Agent) => !!a.name.trim() && a.name.trim() !== 'New Agent' && !!a.model.trim() && !!a.objective.trim();

const PERMISSIONS = [
  { key: 'network', label: 'network', hint: 'http / api' },
  { key: 'files', label: 'files', hint: 'sandboxed' },
  { key: 'host_fs', label: 'host filesystem', hint: 'whole device' },
  { key: 'pc_control', label: 'pc control', hint: 'mouse / keyboard / screen' },
] as const;

// Secondary views, opened as a side window from the ⋯ menu rather than as
// full-screen tabs — chat is always the surface behind them.
type Panel = 'runs' | 'info' | 'config' | 'history' | 'scratchpad';

const PANEL_TITLES: Record<Panel, string> = { runs: 'runs', info: 'info', config: 'settings', history: 'history', scratchpad: 'scratchpad' };

// Safe date formatting — DB timestamps can be empty/malformed, and new Date('')
// throws, which would blank the whole screen.
const fmtDate = (s?: string | null) => {
  if (!s) return '';
  const d = new Date(s);
  return isNaN(d.getTime()) ? '' : d.toLocaleString();
};

const runDuration = (r: Run) => {
  if (!r.startedAt) return '';
  const start = new Date(r.startedAt).getTime();
  if (isNaN(start)) return '';
  const end = r.endedAt ? new Date(r.endedAt).getTime() : Date.now();
  if (isNaN(end)) return '';
  const ms = Math.max(0, end - start);
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
};

export function AgentWindow({ agent, tools, skills, models, integrations, runs, onSave, onDelete, onRun, onNavigate, tabRequest, docked = true }: {
  agent: Agent; tools: Tool[]; skills: Skill[]; models: ModelConfig[]; integrations: Integration[]; runs: Run[];
  onSave: (a: Agent) => Promise<void>; onDelete: (id: string) => Promise<void>; onRun: (input: string, agent: Agent) => Promise<ExecutionResult>;
  // Tools and MCP servers can be created right here; MCP servers live in the
  // connections view, so this is how the affordance gets there.
  onNavigate?: (view: View) => void;
  tabRequest?: { tab: 'chat' | 'config'; n: number };
  // The activity panel's open flag and width are global, so only one window may own
  // it — in a split the focused pane docks it and the others stay clear of it.
  docked?: boolean;
}) {
  const complete = isComplete(agent);
  const [panel, setPanel] = useState<Panel | null>(complete ? null : 'config');

  // Honour an explicit request from the sidebar (Settings / reopen to chat).
  useEffect(() => {
    if (tabRequest && tabRequest.n > 0) setPanel(tabRequest.tab === 'config' ? 'config' : null);
  }, [tabRequest?.n]);
  // Chat messages live in the store so they survive navigating away and back.
  // useShallow prevents an infinite re-render loop when the conversation is
  // missing (the `?? []` would create a new reference every selector call).
  const messages = useManagerStore(useShallow((s) => s.conversations[agent.id] ?? []));
  // The active session id, watched so the artifacts section tracks the current chat.
  const chatSessionId = useManagerStore((s) => s.sessionIds[agent.id] ?? null);
  const [sessions, setSessions] = useState<{ id: string; title: string; createdAt: string; updatedAt: string }[]>([]);
  const [running, setRunning] = useState(false);
  // Live trace of what this turn is doing — real backend steps, plus the model's
  // reasoning as it streams in.
  const [steps, setSteps] = useState<ChatStep[]>([]);
  const turnItemRef = useRef<string | null>(null);
  const activityOpen = useActivity((s) => s.open);
  const toggleActivity = useActivity((s) => s.toggle);
  // The agent's own working pad for this chat, loaded only when it's peeked at.
  const [scratchpad, setScratchpad] = useState('');
  useEffect(() => {
    if (panel !== 'scratchpad') return;
    let alive = true;
    const sid = useManagerStore.getState().sessionIds[agent.id] ?? null;
    void getScratchpad(sid, agent.id).then((pad) => { if (alive) setScratchpad(pad); });
    return () => { alive = false; };
  }, [panel, agent.id]);

  // The tool list lives in the app store and can change without this component
  // knowing — the Manager can create a tool from a chat turn — so re-read it when
  // the config panel opens rather than offering a stale picker.
  useEffect(() => {
    if (panel === 'config') void useToolsStore.getState().loadTools();
  }, [panel]);

  // A voice turn targeting this agent runs through the store, so the store's
  // in-flight state (not this component's local `running`) drives the live caret.
  const storeBusy = useManagerStore((s) => s.busy && s.activeAgentId === agent.id);
  const chatBusy = running || storeBusy;

  const pushStep = (ev: StreamStep) => {
    setSteps((prev) => mergeStep(prev, ev));
    if (turnItemRef.current) useActivity.getState().stepTurn(turnItemRef.current, ev);
  };
  const [error, setError] = useState<string | undefined>(undefined);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [expandedRuns, setExpandedRuns] = useState<Set<string>>(new Set());
  const [draft, setDraft] = useState<Agent>(agent);
  // The Manager can rewrite this agent from a chat turn — creating it, attaching a
  // tool — and the roster is not re-read afterwards, so the record seeded above can
  // be older than the database. Saving that stale draft would undo the change, so
  // re-read the roster and re-seed whenever the panel is opened.
  useEffect(() => {
    if (panel !== 'config') return;
    void useAgentsStore.getState().loadAgents().then(() => {
      const fresh = useAgentsStore.getState().agents.find((a) => a.id === agent.id);
      if (fresh) setDraft(fresh);
    });
  }, [panel, agent.id]);
  // Authoring a tool from here: the drawer is the same one the workshop uses, and
  // saving attaches it, so adding a capability is one step rather than three.
  const [newTool, setNewTool] = useState<Tool | null>(null);
  const createAndAttachTool = async (t: Tool) => {
    await useToolsStore.getState().saveTool(t);
    setDraft((d) => ({ ...d, toolIds: d.toolIds.includes(t.id) ? d.toolIds : [...d.toolIds, t.id] }));
    setNewTool(null);
    toast(`${t.name} attached`, 'success');
  };
  const toolName = (id: string) => tools.find((t) => t.id === id)?.name ?? id;
  const enabledTools = tools.filter((t) => t.enabled);
  // A suite is one row but many callable tools, so the picker says how many.
  const toolLabel = (t: Tool) => {
    const n = t.config?.actions?.length ?? 0;
    return n > 1 ? `${t.name} (${n} actions)` : t.name;
  };
  // MCP tools are grouped under their server so the picker reads by source
  // instead of a flat wall of raw tool names. Ungrouped tools come first.
  const toolOptions = [
    ...enabledTools.filter((t) => t.kind !== 'mcp').map((t) => ({ value: t.id, label: toolLabel(t) })),
    ...enabledTools.filter((t) => t.kind === 'mcp')
      .map((t) => ({ value: t.id, label: t.name, group: `mcp · ${String(t.config?.serverName ?? t.integrationId)}` }))
      .sort((a, b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label)),
  ];
  const scrollRef = useRef<HTMLDivElement>(null);
  const avatarRef = useRef<HTMLInputElement>(null);
  const backdropRef = useRef<HTMLInputElement>(null);
  const chatBackdrop = useAgentChatBackdrop(agent.id);
  const setChatBackdrop = useAgentBackdrop((s) => s.setBackdrop);
  // The id of the in-flight turn, plus a flag so a cancel stops the delta
  // batcher from painting over the message we just removed or marked. The token
  // guards a turn's late callbacks from touching a newer turn's state.
  const streamIdRef = useRef<string | null>(null);
  const cancelledRef = useRef(false);
  const turnSeq = useRef(0);

  // Custom avatar: read the file as a data URL and keep it on the agent record.
  const onPickAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast('image must be under 2 MB', 'error'); return; }
    const reader = new FileReader();
    reader.onload = () => setDraft((d) => ({ ...d, avatar: String(reader.result ?? '') }));
    reader.onerror = () => toast('could not read that image', 'error');
    reader.readAsDataURL(file);
  };

  // Chat backdrop: downscaled, then kept in localStorage keyed by agent id.
  const onPickBackdrop = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast('that is not an image', 'error'); return; }
    try { setChatBackdrop(agent.id, await readBackgroundImage(file)); }
    catch { toast('could not read that image', 'error'); }
  };

  const setMessages = (fn: (prev: ChatEntry[]) => ChatEntry[]) => {
    useManagerStore.setState((s) => {
      const updated = fn(s.conversations[agent.id] ?? []);
      return { conversations: { ...s.conversations, [agent.id]: updated } };
    });
  };

  // Load any persisted conversation for this agent on mount.
  useEffect(() => {
    useManagerStore.getState().loadHistory(agent.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent.id]);

  const toggleRun = (id: string) => {
    setExpandedRuns((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  useEffect(() => {
    if (panel === 'history') {
      listChatSessions(agent.id).then(setSessions).catch(() => setSessions([]));
    }
  }, [panel, agent.id]);

  const { atBottom, scrollToBottom } = useStickToBottom(scrollRef, messages);

  const send = async (text: string, attachments: Attachment[] = []) => {
    if ((!text.trim() && attachments.length === 0) || running) return;
    const myTurn = ++turnSeq.current;
    cancelledRef.current = false;
    const streamId = newChatStreamId();
    streamIdRef.current = streamId;
    const t0 = performance.now();
    let ttftMs: number | undefined;
    setRunning(true); setError(undefined); setSteps([]);
    const userMsg: ChatEntry = { role: 'user', content: text, time: new Date().toLocaleTimeString(), attachments };
    const assistantMsg: ChatEntry = { role: 'assistant', content: '', time: new Date().toLocaleTimeString() };
    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    const agentToRun = agent;
    // Ensure a chat session exists so this agent's messages are recorded and
    // the visible chat stays session-scoped.
    let sid = useManagerStore.getState().sessionIds[agent.id];
    if (!sid) {
      const sess = await createChatSession(agent.id, 'Chat', useProjectsStore.getState().activeId || null);
      sid = sess.id;
      useManagerStore.setState((s) => ({ sessionIds: { ...s.sessionIds, [agent.id]: sid } }));
    }
    // Name a fresh session from its first user message, so past chats read as
    // something other than "Chat".
    if (messages.filter((m) => m.role === 'user').length === 0) void renameChatSession(sid, titleFrom(text));
    turnItemRef.current = useActivity.getState().startTurn(agent.id, sid, 'Replying');
    // Batch the streamed deltas — see src/streamBuffer.ts for why.
    const batcher = createDeltaBuffer((text) => {
      if (cancelledRef.current || turnSeq.current !== myTurn) return;
      if (ttftMs === undefined) ttftMs = performance.now() - t0;
      setMessages((prev) => prev.map((m, i) => (i === prev.length - 1 ? { ...m, content: text } : m)));
    });
    let failed = false;
    try {
      await streamChat(agentToRun, text, false, (delta) => batcher.push(delta), (confirmReq) => {
        // Agent tools that need approval (e.g. run_command) pop the same panel.
        useConfirmStore.getState().request(confirmReq);
      }, sid, pushStep, streamId, attachments);
      useRunsStore.getState().loadRuns();
    } catch (e) {
      failed = true;
      const message = e instanceof Error ? e.message : String(e);
      setError(message);
      setMessages((prev) => prev.map((m, i) => (i === prev.length - 1 ? { ...m, content: `**run failed:** ${message}` } : m)));
    } finally {
      // A newer turn owns the state now — its own finally will clean up.
      if (turnSeq.current !== myTurn) return;
      streamIdRef.current = null;
      // Only flush the tail on success, so a late flush can't overwrite the error.
      if (!failed) batcher.end();
      // Stamp how long the reply took onto the assistant bubble. A turn that
      // produced no text must never render (or persist) blank.
      const durationMs = performance.now() - t0;
      setMessages((prev) => prev.map((m, i) => {
        if (i !== prev.length - 1 || m.role !== 'assistant') return m;
        return { ...m, content: m.content.trim() ? m.content : EMPTY_REPLY, durationMs, ttftMs };
      }));
      setRunning(false);
      setSteps([]);
      if (turnItemRef.current) useActivity.getState().endTurn(turnItemRef.current, failed);
      turnItemRef.current = null;
    }
  };

  // Pause keeps what has streamed so far (marked as stopped); delete drops the
  // user turn and its reply entirely. Both halt the backend turn first.
  const cancel = (action: 'pause' | 'delete') => {
    const id = streamIdRef.current;
    if (!id || cancelledRef.current) return;
    cancelledRef.current = true;
    void cancelChatStream(id);
    // Dismiss any pending tool-approval popup so the backend isn't left waiting.
    useConfirmStore.setState({ pending: null });
    if (action === 'delete') {
      setMessages((prev) => prev.slice(0, -2));
    } else {
      setMessages((prev) => prev.map((m, i) =>
        i === prev.length - 1 && m.role === 'assistant'
          ? { ...m, content: m.content ? `${m.content}\n\n_(stopped)_` : '_(stopped)_' }
          : m,
      ));
    }
    setRunning(false);
    setSteps([]);
  };

  // Save a reply as an artifact in this chat (the message's "keep" action).
  const keepReply = (content: string) => {
    if (!chatSessionId) { toast('open a chat first', 'error'); return; }
    const title = content.replace(/[#*`>_~\-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Kept reply';
    void createDocument(agent.id, chatSessionId, title, 'markdown', content)
      .then(() => toast('kept as artifact', 'success'))
      .catch((e) => toast(e instanceof Error ? e.message : String(e), 'error'));
  };

  const save = async (startChat = false) => {
    if (!draft.name.trim()) { setError('Agent needs a name.'); return; }
    await onSave(draft);
    setError(undefined);
    toast('agent saved', 'success');
    if (startChat && isComplete(draft)) setPanel(null);
  };

  const newChat = async () => {
    // Close the outgoing session so its summary is archived. The new session
    // starts with an empty window — only the agent's long-term memory carries
    // over into it.
    const cur = useManagerStore.getState().sessionIds[agent.id];
    if (cur) { void closeSession(cur, agent.id, agent.model); }
    const sess = await createChatSession(agent.id, 'Chat', useProjectsStore.getState().activeId || null);
    useManagerStore.setState((s) => ({ sessionIds: { ...s.sessionIds, [agent.id]: sess.id } }));
    setMessages(() => []);
    setPanel(null);
  };

  const resetMemory = async () => {
    await useManagerStore.getState().reset(agent.id);
    toast('memory cleared', 'success');
  };

  const menuItems: MenuItem[] = [
    { key: 'chat', label: 'chat', icon: <MessageSquare size={13} />, active: panel === null, onSelect: () => setPanel(null) },
    { key: 'activity', label: 'activity panel', icon: <PanelRight size={13} />, active: activityOpen, onSelect: toggleActivity },
    { key: 'runs', label: 'runs', icon: <Activity size={13} />, active: panel === 'runs', onSelect: () => setPanel('runs') },
    { key: 'info', label: 'info', icon: <Info size={13} />, active: panel === 'info', onSelect: () => setPanel('info') },
    // Hidden by default: the pad is the agent's own workspace, this is just a peek.
    { key: 'scratchpad', label: 'scratchpad', icon: <StickyNote size={13} />, active: panel === 'scratchpad', onSelect: () => setPanel('scratchpad') },
    { key: 'settings', label: 'settings', icon: <Settings size={13} />, active: panel === 'config', onSelect: () => setPanel('config') },
    { key: 'history', label: 'history', icon: <History size={13} />, active: panel === 'history', onSelect: () => setPanel('history') },
    { key: 'new', label: 'new chat', icon: <MessageSquarePlus size={13} />, dividerBefore: true, onSelect: () => { void newChat(); } },
    { key: 'reset', label: 'reset memory', icon: <RotateCcw size={13} />, onSelect: () => { void resetMemory(); } },
    { key: 'delete', label: 'delete agent', icon: <Trash2 size={13} />, danger: true, onSelect: () => setConfirmDelete(true) },
  ];

  const agentRuns = runs.filter((r) => r.agentId === agent.id).sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
  const dirty = JSON.stringify(draft) !== JSON.stringify(agent);

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden">
      <header className="flex shrink-0 items-center justify-end gap-1">
        <ArtifactsMenu agentId={agent.id} sessionId={chatSessionId} />
        <ContextMenu items={menuItems} />
      </header>

      {!complete ? (
        <div className="mt-4 flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-surface text-center">
          <Lock size={18} className="text-muted" />
          <h3 className="m-0 font-mono text-xs lowercase text-foreground">finish setting up {agent.name}</h3>
          <Button variant="primary" icon={<Check size={13} />} onClick={() => setPanel('config')}>go to config</Button>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-row">
          <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
            {/* Per-agent chat backdrop. It sits behind the scroller and is veiled
                with the content-plane colour so messages stay legible on any image. */}
            {chatBackdrop && (
              <>
                <div aria-hidden className="pointer-events-none absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${chatBackdrop}")` }} />
                <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.72]" style={{ background: 'var(--color-background)' }} />
              </>
            )}
            <ScribbleLayer storeKey={agent.id} scrollRef={scrollRef} />
            {/* Content fades under the header and above the composer instead of
                being clipped by a hard line. */}
            <ProgressiveEdge side="top" />
            <ProgressiveEdge side="bottom" />
            {/* Chat history — full height, no box; the composer overlays on top of it */}
            <div ref={scrollRef} className="relative z-10 min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pt-6 pb-36">
              <div className="mx-auto w-full max-w-[var(--chat-max)]">
                {messages.length === 0 && !chatBusy ? (
                  <EmptyChat name={agent.name} onPick={(t) => void send(t, [])} />
                ) : messages.map((m, i) => (
                  <MessageBubble
                    key={i}
                    role={m.role}
                    content={m.content}
                    attachments={m.attachments}
                    steps={steps}
                    time={m.time}
                    durationMs={m.durationMs}
                    ttftMs={m.ttftMs}
                    streaming={chatBusy && i === messages.length - 1 && m.role === 'assistant'}
                    onRate={m.role === 'assistant' && i === messages.length - 1 && !chatBusy
                      ? (signal) => void rateTurn(agent.id, signal, m.content)
                      : undefined}
                    onKeep={m.role === 'assistant' ? () => keepReply(m.content) : undefined}
                  />
                ))}
                <CardLane agentId={agent.id} sessionId={chatSessionId} />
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
            {error && (
              <p className="absolute bottom-[76px] left-4 z-30 m-0 flex items-center gap-1.5 font-mono text-[11px] text-danger">
                <AlertTriangle size={11} className="shrink-0" />{error}
              </p>
            )}
            <ChatComposer
              busy={chatBusy}
              modelId={agent.model}
              reasoning={agent.reasoning}
              placeholder={`message ${agent.name}…`}
              onSend={send}
              onCancel={cancel}
              onModelChange={(id) => void onSave({ ...agent, model: id })}
              onReasoningChange={(r) => void onSave({ ...agent, reasoning: r })}
            />
          </div>
          {docked && activityOpen && <ActivityPanel agentId={agent.id} onStopTurn={() => cancel('pause')} />}
        </div>
      )}

      {panel && (
        <SidePanel
          title={PANEL_TITLES[panel]}
          onClose={() => setPanel(null)}
          headerAction={panel === 'config' ? (
            <Button
              variant="primary"
              icon={<Check size={13} />}
              onClick={() => save(true)}
              disabled={!isComplete(draft) || !dirty}
            >
              save
            </Button>
          ) : undefined}
        >
          {panel === 'scratchpad' && (
            scratchpad.trim() ? (
              <pre className="m-0 whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-foreground/80">{scratchpad}</pre>
            ) : (
              <p className="m-0 px-1 font-mono text-[10px] text-muted">nothing scribbled in this chat yet</p>
            )
          )}

          {panel === 'runs' && (
            <div className="font-mono text-[11px] leading-relaxed">
              {agentRuns.length === 0 ? (
                <p className="m-0 px-1 font-mono text-[10px] text-muted">no runs yet</p>
              ) : agentRuns.map((r) => {
                const isOpen = expandedRuns.has(r.id);
                const totalTokens = (r.promptTokens ?? 0) + (r.completionTokens ?? 0);
                return (
                  <div key={r.id} className="border-b border-border last:border-0">
                    <button className="focus-ring flex w-full cursor-pointer items-center gap-3 border-0 bg-transparent px-1 py-2 text-left" onClick={() => toggleRun(r.id)}>
                      <ChevronRight size={11} className={`shrink-0 text-muted transition-transform duration-150 ${isOpen ? 'rotate-90' : ''}`} />
                      <span className={`shrink-0 ${statusClass(r.status)}`}><StatusGlyph status={r.status} /></span>
                      <span className="min-w-0 flex-1 truncate text-muted">{fmtDate(r.startedAt)} · {r.model}</span>
                      <span className="shrink-0 text-muted">{runDuration(r)}</span>
                      {totalTokens > 0 && <span className="shrink-0 text-muted">{totalTokens.toLocaleString()} tok</span>}
                      <span className="shrink-0 lowercase"><StatusTag status={r.status} /></span>
                    </button>
                    {isOpen && (
                      <div className="px-1 pb-3">
                        <div className="my-1 text-foreground/80">$ {r.input}</div>
                        {(r.events ?? []).map((ev, i) => (
                          <div key={i} className="flex items-baseline gap-2">
                            <span className="flex-none text-muted">{ev.time}</span>
                            <span className="w-10 flex-none text-muted">{ev.type === 'tool' ? 'tool' : ev.type === 'thought' ? 'think' : 'out'}</span>
                            <span className="min-w-0 flex-1 text-foreground/70">{ev.title}{ev.detail ? ` — ${ev.detail}` : ''}</span>
                          </div>
                        ))}
                        {r.output && <pre className="mt-1.5 ml-12 max-w-full overflow-x-hidden whitespace-pre-wrap rounded border border-border bg-background p-2 text-[11px] text-foreground">{r.output}</pre>}
                        {r.status === 'failed' && (
                          <div className="flex items-baseline gap-2">
                            <span className="flex-none text-muted" />
                            <span className="w-10 flex-none text-danger">err</span>
                            <span className="min-w-0 flex-1 text-muted">run failed — see agent chat for details.</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {panel === 'info' && (
            <div>
              <div className="mb-2"><span className={GROUP_LABEL_CLS}>tools</span></div>
              <div className="flex flex-wrap gap-1.5">{(agent.toolIds ?? []).map((t) => <span key={t} className="rounded bg-background px-2 py-1 font-mono text-[10px] text-muted">{toolName(t)}</span>)}</div>
              <div className="mt-5 mb-2"><span className={GROUP_LABEL_CLS}>integrations</span></div>
              <div className="flex flex-wrap gap-1.5">{(agent.integrations ?? []).map((t) => <span key={t} className="rounded bg-background px-2 py-1 font-mono text-[10px] text-muted">{t}</span>)}</div>
              <div className="mt-5 mb-2"><span className={GROUP_LABEL_CLS}>permissions</span></div>
              <div className="rounded-lg bg-background p-2.5 font-mono text-[10px] text-muted">{(agent.permissions ?? []).join(', ') || 'none'}</div>
              <div className="mt-5 mb-2"><span className={GROUP_LABEL_CLS}>home</span></div>
              <div className="rounded-lg bg-background p-2.5 font-mono text-[10px] text-muted">{agent.homePath}</div>
              <div className="mt-5 mb-2"><span className={GROUP_LABEL_CLS}>model</span></div>
              <div className="rounded-lg bg-background p-2.5 font-mono text-[10px] text-muted">{agent.model}</div>
            </div>
          )}

          {panel === 'history' && (
            <div>
              <span className={GROUP_LABEL_CLS}>past chats</span>
              {sessions.length === 0 ? (
                <p className="m-0 mt-3 px-1 font-mono text-[11px] text-muted">no past chats yet</p>
              ) : (
                <div className="mt-3 grid gap-1.5">
                  {sessions.map((s) => (
                    <div key={s.id} className="flex items-center gap-1 rounded-lg border border-border bg-background px-2 py-1.5">
                      {/* Opening a past chat loads it into the main window and makes it
                          the active session, so it reads full-size and the next message
                          continues it in place. */}
                      <button
                        className="focus-ring min-w-0 flex-1 cursor-pointer overflow-hidden border-0 bg-transparent p-0 text-left"
                        onClick={async () => {
                          const msgs = await getChatSession(s.id);
                          const entries: ChatEntry[] = msgs.map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content, time: m.time ?? '' }));
                          useManagerStore.getState().resumeSession(agent.id, s.id, entries);
                          setPanel(null);
                        }}
                      >
                        <span className="block truncate font-mono text-[11px] text-foreground">{s.title}</span>
                        <span className="block font-mono text-[10px] text-muted">{fmtDate(s.updatedAt)}</span>
                      </button>
                      <button
                        title="delete chat"
                        className="focus-ring grid h-6 w-6 shrink-0 cursor-pointer place-items-center rounded border-0 bg-transparent p-0 text-muted/60 transition-colors hover:text-danger"
                        onClick={async () => { await deleteChatSession(s.id); listChatSessions(agent.id).then(setSessions); }}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {panel === 'config' && (
            <div className="grid gap-4">
              <div>
                <label className={FIELD_LABEL_CLS}>prompt</label>
                <textarea
                  value={draft.objective}
                  onChange={(e) => setDraft({ ...draft, objective: e.target.value })}
                  placeholder="Prompt — describe what this agent should do, its role, how it should behave, what format to return…"
                  className={`${PROSE_CLS} min-h-[200px]`}
                />
              </div>

              <div>
                <label className={FIELD_LABEL_CLS}>name</label>
                <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Agent name" className={INPUT_CLS} />
              </div>

              <div>
                <label className={FIELD_LABEL_CLS}>model</label>
                <Select
                  value={draft.model}
                  options={models.map((m) => ({ value: m.id, label: m.label }))}
                  onChange={(v) => setDraft({ ...draft, model: v })}
                />
              </div>

              <div>
                <label className={FIELD_LABEL_CLS}>reasoning</label>
                <Slider
                  value={draft.reasoning}
                  stops={REASONING_STOPS}
                  ariaLabel="reasoning"
                  onChange={(v) => setDraft({ ...draft, reasoning: v as Reasoning })}
                />
              </div>

              <Section title="appearance" summary={chatBackdrop ? 'image + chat backdrop' : draft.avatar ? 'custom image' : 'persona'}>
                <div className="flex items-center gap-3">
                  <AgentAvatar agent={{ ...draft, persona: draft.persona ?? 'ai-orb' }} size={40} playing />
                  <div className="min-w-0 flex-1">
                    <PersonaPicker value={draft.persona ?? 'ai-orb'} onChange={(v) => setDraft({ ...draft, persona: v })} />
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <input ref={avatarRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="hidden" onChange={onPickAvatar} />
                  <Button onClick={() => avatarRef.current?.click()}>upload image</Button>
                  {draft.avatar && <Button onClick={() => setDraft({ ...draft, avatar: '' })}>remove</Button>}
                </div>
                <p className="mt-2 mb-0 font-mono text-[10px] leading-relaxed text-muted">PNG, JPEG, GIF or WebP up to 2 MB — replaces the persona.</p>

                <div className="mt-4 border-t border-border pt-3">
                  <label className={FIELD_LABEL_CLS}>chat background</label>
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className="h-9 w-16 shrink-0 rounded border border-border bg-background bg-cover bg-center"
                      style={chatBackdrop ? { backgroundImage: `url("${chatBackdrop}")` } : undefined}
                    />
                    <input ref={backdropRef} type="file" accept="image/*" className="hidden" onChange={onPickBackdrop} />
                    <Button onClick={() => backdropRef.current?.click()}>upload image</Button>
                    {chatBackdrop && <Button onClick={() => setChatBackdrop(agent.id, '')}>remove</Button>}
                  </div>
                  <p className="mt-2 mb-0 font-mono text-[10px] leading-relaxed text-muted">A picture behind this agent's chat, softened so messages stay readable.</p>
                </div>
              </Section>

              <Section
                title="capabilities"
                summary={`${draft.toolIds.length} tools · ${(draft.skillIds ?? []).length} skills · ${draft.integrations.length} integrations`}
              >
                <label className={FIELD_LABEL_CLS}>tools</label>
                <MultiDropdown
                  values={draft.toolIds}
                  options={toolOptions}
                  onChange={(v) => setDraft({ ...draft, toolIds: v })}
                  placeholder="none attached"
                />
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <Button icon={<Plus size={12} />} onClick={() => setNewTool(emptyTool())}>new tool</Button>
                  <Button icon={<Plug size={12} />} onClick={() => onNavigate?.('connections')}>add mcp server</Button>
                </div>

                <label className={`${FIELD_LABEL_CLS} mt-4`}>skills</label>
                <MultiDropdown
                  values={draft.skillIds ?? []}
                  options={skills.map((s) => ({ value: s.id, label: s.name }))}
                  onChange={(v) => setDraft({ ...draft, skillIds: v })}
                  placeholder="none attached"
                />

                <label className={`${FIELD_LABEL_CLS} mt-4`}>integrations</label>
                {integrations.filter((i) => i.connected).length === 0 ? (
                  <p className="my-0 px-2 py-1 font-mono text-[10px] leading-relaxed text-muted">none connected yet</p>
                ) : (
                  <div>
                    {integrations.filter((i) => i.connected).map((i) => (
                      <Checkbox
                        key={i.id}
                        checked={(draft.integrations ?? []).includes(i.id)}
                        onChange={(next) => setDraft({ ...draft, integrations: next ? [...(draft.integrations ?? []), i.id] : (draft.integrations ?? []).filter((x) => x !== i.id) })}
                        label={i.name}
                        hint={`${(i.actions ?? []).length} actions`}
                      />
                    ))}
                  </div>
                )}
              </Section>

              <Section title="permissions" summary={(draft.permissions ?? []).join(', ') || 'none'}>
                <div>
                  {PERMISSIONS.map((p) => (
                    <Checkbox
                      key={p.key}
                      checked={draft.permissions.includes(p.key)}
                      onChange={(next) => setDraft({ ...draft, permissions: next ? [...draft.permissions, p.key] : draft.permissions.filter((x) => x !== p.key) })}
                      label={p.label}
                      hint={p.hint}
                    />
                  ))}
                </div>
              </Section>

              {error && <p className="m-0 font-mono text-[10px] leading-relaxed text-danger">{error}</p>}
            </div>
          )}
        </SidePanel>
      )}

      {newTool && (
        <ToolFormDrawer
          editing={newTool}
          isNew
          integrations={integrations}
          onClose={() => setNewTool(null)}
          onSave={createAndAttachTool}
        />
      )}

      {confirmDelete && (
        <DeleteConfirm
          name={agent.name}
          description="This permanently removes the agent and its configuration."
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => { setConfirmDelete(false); void onDelete(agent.id); }}
        />
      )}
    </div>
  );
}
