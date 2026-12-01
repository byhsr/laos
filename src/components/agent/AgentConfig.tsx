import { useEffect, useRef, useState } from 'react';
import { Check, Plug, Plus } from 'lucide-react';
import type { Agent, Integration, ModelConfig, Reasoning, Skill, Tool, View } from '../../types';
import { emptyTool } from '../../types';
import { useToolsStore } from '../../hooks/useTools';
import { useAgentsStore } from '../../hooks/useAgents';
import { Select } from '../ui/Select';
import { Slider } from '../ui/Slider';
import { REASONING_STOPS } from '../../reasoning';
import { MultiDropdown } from '../ui/MultiDropdown';
import { AgentAvatar, PersonaPicker } from '../ui/AgentAvatar';
import { Button } from '../ui/Button';
import { Section } from '../ui/Section';
import { Checkbox } from '../ui/Checkbox';
import { FIELD_LABEL_CLS, INPUT_CLS, PROSE_CLS } from '../ui/Input';
import { ToolFormDrawer } from '../views/ToolsView';
import { useAgentChatBackdrop, useAgentBackdrop } from '../../hooks/useAgentBackdrop';
import { readBackgroundImage } from '../../hooks/useGlass';
import { toast } from '../../hooks/useToast';
import { isComplete } from './complete';

const PERMISSIONS = [
  { key: 'network', label: 'network', hint: 'http / api' },
  { key: 'files', label: 'files', hint: 'sandboxed' },
  { key: 'host_fs', label: 'host filesystem', hint: 'whole device' },
  { key: 'pc_control', label: 'pc control', hint: 'mouse / keyboard / screen' },
] as const;

// Which slice of the agent's settings to show. 'all' is the full editor the side
// panel uses; the narrower slices let a Space show just one concern over the chat.
export type ConfigSection = 'all' | 'persona' | 'tools' | 'connections';

// The agent's configuration editor, lifted out of AgentWindow so both the side
// panel and the living-chat Spaces can render it. It owns its own draft and
// re-reads the roster when it opens, because the Manager can rewrite an agent
// from a chat turn — saving a stale draft would undo that change.
export function AgentConfig({ agent, tools, skills, models, integrations, section = 'all', onSave, onDone, onNavigate }: {
  agent: Agent;
  tools: Tool[];
  skills: Skill[];
  models: ModelConfig[];
  integrations: Integration[];
  section?: ConfigSection;
  onSave: (a: Agent) => Promise<void>;
  onDone?: () => void;
  onNavigate?: (view: View) => void;
}) {
  const [draft, setDraft] = useState<Agent>(agent);
  const [error, setError] = useState<string | undefined>(undefined);
  const [newTool, setNewTool] = useState<Tool | null>(null);
  const avatarRef = useRef<HTMLInputElement>(null);
  const backdropRef = useRef<HTMLInputElement>(null);
  const chatBackdrop = useAgentChatBackdrop(agent.id);
  const setChatBackdrop = useAgentBackdrop((s) => s.setBackdrop);

  // Re-read the roster on open so a change the Manager made mid-session is the
  // record we edit, not an older snapshot.
  useEffect(() => {
    setDraft(agent);
  }, [agent.id]);
  useEffect(() => {
    void useAgentsStore.getState().loadAgents().then(() => {
      const fresh = useAgentsStore.getState().agents.find((a) => a.id === agent.id);
      if (fresh) setDraft(fresh);
    });
  }, [agent.id]);

  const toolName = (id: string) => tools.find((t) => t.id === id)?.name ?? id;
  const enabledTools = tools.filter((t) => t.enabled);
  // A suite is one row but many callable tools, so the picker says how many.
  const toolLabel = (t: Tool) => {
    const n = t.config?.actions?.length ?? 0;
    return n > 1 ? `${t.name} (${n} actions)` : t.name;
  };
  // MCP tools are grouped under their server so the picker reads by source.
  const toolOptions = [
    ...enabledTools.filter((t) => t.kind !== 'mcp').map((t) => ({ value: t.id, label: toolLabel(t) })),
    ...enabledTools.filter((t) => t.kind === 'mcp')
      .map((t) => ({ value: t.id, label: t.name, group: `mcp · ${String(t.config?.serverName ?? t.integrationId)}` }))
      .sort((a, b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label)),
  ];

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

  const onPickBackdrop = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast('that is not an image', 'error'); return; }
    try { setChatBackdrop(agent.id, await readBackgroundImage(file)); }
    catch { toast('could not read that image', 'error'); }
  };

  const createAndAttachTool = async (t: Tool) => {
    await useToolsStore.getState().saveTool(t);
    setDraft((d) => ({ ...d, toolIds: d.toolIds.includes(t.id) ? d.toolIds : [...d.toolIds, t.id] }));
    setNewTool(null);
    toast(`${t.name} attached`, 'success');
  };

  const save = async () => {
    if (!draft.name.trim()) { setError('Agent needs a name.'); return; }
    await onSave(draft);
    setError(undefined);
    toast('agent saved', 'success');
    onDone?.();
  };

  const dirty = JSON.stringify(draft) !== JSON.stringify(agent);
  const showIdentity = section === 'all' || section === 'persona';
  const showTools = section === 'all' || section === 'tools';
  const showConnections = section === 'all' || section === 'connections';

  return (
    <div className="grid gap-4">
      {showIdentity && (
        <>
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
        </>
      )}

      {showTools && (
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

          {section === 'all' && (
            <>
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
            </>
          )}
        </Section>
      )}

      {showConnections && (
        <Section title="connections" summary={`${(draft.integrations ?? []).length} attached`}>
          {integrations.filter((i) => i.connected).length === 0 ? (
            <p className="my-0 px-2 py-1 font-mono text-[10px] leading-relaxed text-muted">
              no connected integrations — connect one from the Connections section first.
            </p>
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
      )}

      {section === 'all' && (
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
      )}

      {error && <p className="m-0 font-mono text-[10px] leading-relaxed text-danger">{error}</p>}

      <div className="flex items-center gap-2">
        <Button variant="primary" icon={<Check size={13} />} onClick={() => void save()} disabled={!isComplete(draft) || (section === 'all' && !dirty)}>
          save
        </Button>
        {section !== 'all' && !dirty && <span className="font-mono text-[10px] text-muted">saved</span>}
      </div>

      {newTool && (
        <ToolFormDrawer
          editing={newTool}
          isNew
          integrations={integrations}
          onClose={() => setNewTool(null)}
          onSave={createAndAttachTool}
        />
      )}
    </div>
  );
}
