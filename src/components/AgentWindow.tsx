import { useEffect, useRef, useState } from 'react';
import { Activity, AlertTriangle, ArrowDown, Check, History, Info, Lock, MessageSquare, MessageSquarePlus, PanelRight, RotateCcw, Settings, StickyNote, Trash2 } from 'lucide-react';
import { ContextMenu, type MenuItem } from './ui/ContextMenu';
import type { Agent, Attachment, ChatStep, ExecutionResult, Integration, ModelConfig, Run, Skill, Tool, View } from '../types';
import { useToolsStore } from '../hooks/useTools';
import { useAgentChatBackdrop } from '../hooks/useAgentBackdrop';
import { Button } from './ui/Button';
import { SidePanel } from './ui/SidePanel';
import { GROUP_LABEL_CLS } from './ui/Input';
import { AgentConfig } from './agent/AgentConfig';
import { AgentRuns } from './agent/AgentRuns';
import { isComplete } from './agent/complete';
import { ChatComposer } from './chat/ChatComposer';
import { ScribbleLayer } from './chat/ScribbleLayer';
import { MessageBubble, EMPTY_REPLY } from './chat/MessageBubble';
import { EmptyChat } from './chat/EmptyChat';
import { ProgressiveEdge } from './ui/ProgressiveEdge';
import { ArtifactsMenu } from './chat/ArtifactsMenu';
import { useActivity } from '../hooks/useActivity';
import { toast } from '../hooks/useToast';
import { listChatSessions, getChatSession, getScratchpad, createChatSession, deleteChatSession, closeSession, renameChatSession, streamChat, cancelChatStream, newChatStreamId, rateTurn, type StreamStep } from '../runtime';
import { useRunsStore } from '../hooks/useRuns';
import { useManagerStore, titleFrom, type ChatEntry } from '../hooks/useManager';
import { useProjectsStore } from '../hooks/useProjects';
import { useConfirmStore } from '../hooks/useConfirm';
import { useStickToBottom } from '../hooks/useStickToBottom';
import { mergeStep } from '../chatSteps';
import { splitParts } from '../widgets';
import { useGremlins } from '../hooks/useGremlins';
import { useShallow } from 'zustand/react/shallow';
import { DeleteConfirm } from './ui/DeleteConfirm';
import { createDeltaBuffer } from '../streamBuffer';

// Secondary views, opened as a side window from the ⋯ menu rather than as
// full-screen tabs — chat is always the surface behind them.
type Panel = 'runs' | 'info' | 'config' | 'history' | 'scratchpad';

const PANEL_TITLES: Record<Panel, string> = { runs: 'runs', info: 'info', config: 'settings', history: 'history', scratchpad: 'scratchpad' };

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

  // Honour an explicit request from the sidebar (Settings) by opening the shared
  // right-hand config panel — this window no longer hosts its own copy.
  useEffect(() => {
    if (tabRequest && tabRequest.n > 0 && tabRequest.tab === 'config') {
      const a = useActivity.getState();
      a.setTab('config');
      a.setOpen(true);
    }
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
  const scrollRef = useRef<HTMLDivElement>(null);
  // The per-agent picture behind the chat (set from the config editor).
  const chatBackdrop = useAgentChatBackdrop(agent.id);
  // The id of the in-flight turn, plus a flag so a cancel stops the delta
  // batcher from painting over the message we just removed or marked. The token
  // guards a turn's late callbacks from touching a newer turn's state.
  const streamIdRef = useRef<string | null>(null);
  const cancelledRef = useRef(false);
  const turnSeq = useRef(0);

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

  useEffect(() => {
    if (panel === 'history') {
      listChatSessions(agent.id).then(setSessions).catch(() => setSessions([]));
    }
  }, [panel, agent.id]);

  const { atBottom, scrollToBottom } = useStickToBottom(scrollRef, messages);

  const send = async (text: string, attachments: Attachment[] = []) => {
    if ((!text.trim() && attachments.length === 0) || running) return;
    // Say "gremlin" and one shows up in the den.
    if (/\b(gremlin|spawn)\b/i.test(text)) useGremlins.getState().requestSpawn();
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
      setMessages((prev) => prev.map((m, i) => (i === prev.length - 1 ? { ...m, content: text, parts: splitParts(text) } : m)));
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
        const finalContent = m.content.trim() ? m.content : EMPTY_REPLY;
        return { ...m, content: finalContent, parts: splitParts(finalContent), durationMs, ttftMs };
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
          ? { ...m, content: m.content ? `${m.content}\n\n_(stopped)_` : '_(stopped)_', parts: undefined }
          : m,
      ));
    }
    setRunning(false);
    setSteps([]);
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

  const agentRuns = runs.filter((r) => r.agentId === agent.id);
  const toolName = (id: string) => tools.find((t) => t.id === id)?.name ?? id;
  // Safe date formatting — DB timestamps can be empty/malformed.
  const fmtDate = (s?: string | null) => {
    if (!s) return '';
    const d = new Date(s);
    return isNaN(d.getTime()) ? '' : d.toLocaleString();
  };

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden">
      <header className="flex shrink-0 items-center justify-end gap-1">
        <ArtifactsMenu agentId={agent.id} sessionId={chatSessionId} />
      </header>

      {!complete ? (
        <div className="mt-4 flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-surface text-center">
          <Lock size={18} className="text-muted" />
          <h3 className="m-0 font-mono text-xs lowercase text-foreground">finish setting up {agent.name}</h3>
          <Button variant="primary" icon={<Check size={13} />} onClick={() => { const a = useActivity.getState(); a.setTab('config'); a.setOpen(true); }}>go to config</Button>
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
            {/* Content fades above the composer instead of being clipped by a hard line. */}
            <ProgressiveEdge side="bottom" />
            {/* Chat history — full height, no box; the composer overlays on top of it */}
            <div ref={scrollRef} className="relative z-10 min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pt-4 pb-36">
              <div className="mx-auto w-full max-w-[var(--chat-max)]">
                {messages.length === 0 && !chatBusy ? (
                  <EmptyChat onPick={(t) => void send(t, [])} />
                ) : (
                  <div className="flex flex-col gap-4">
                    {messages.map((m, i) => (
                      <MessageBubble
                        key={i}
                        role={m.role}
                        content={m.content}
                        attachments={m.attachments}
                        steps={steps}
                        agentId={agent.id}
                        onPrompt={(t) => void send(t, [])}
                        streaming={chatBusy && i === messages.length - 1 && m.role === 'assistant'}
                        onRate={m.role === 'assistant' && i === messages.length - 1 && !chatBusy
                          ? (signal) => void rateTurn(agent.id, signal, m.content)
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
            {error && (
              <p className="absolute bottom-[76px] left-4 z-30 m-0 flex items-center gap-1.5 font-mono text-[11px] text-danger">
                <AlertTriangle size={11} className="shrink-0" />{error}
              </p>
            )}
            <ChatComposer
              busy={chatBusy}
              placeholder="Message"
              onSend={send}
              onCancel={cancel}
            />
          </div>
        </div>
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
