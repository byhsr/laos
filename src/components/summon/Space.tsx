import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import type { Agent, Integration, ModelConfig, Run, Skill, Tool, View } from '../../types';
import { useMotionPrefs, transition } from '../../motion';
import { AgentConfig } from '../agent/AgentConfig';
import { AgentRuns } from '../agent/AgentRuns';
import { MemoryView } from '../views/MemoryView';
import { TasksView } from '../views/TasksView';
import { Section } from '../ui/Section';

// A Space is a full-pane view that rises over the chat, entered from the island or
// the Controls tab. It shows one concern for one agent, reusing the app's real
// settings surfaces rather than a second copy of them.
export type SpaceSection = 'connections' | 'memory' | 'tools' | 'persona' | 'tasks' | 'runs' | 'workflows';

export const SPACE_TITLES: Record<SpaceSection, string> = {
  connections: 'connections',
  memory: 'memory',
  tools: 'tools',
  persona: 'persona',
  tasks: 'tasks',
  runs: 'runs',
  workflows: 'workflows',
};

// The body for one section — shared by the full-pane Space and the floating agent
// window, so both surfaces render the exact same settings panels.
export function SpaceBody({ agent, section, agents, tools, skills, models, integrations, runs, onSave, onClose, onNavigate }: {
  agent: Agent;
  section: SpaceSection;
  agents: Agent[];
  tools: Tool[];
  skills: Skill[];
  models: ModelConfig[];
  integrations: Integration[];
  runs: Run[];
  onSave: (a: Agent) => Promise<void>;
  onClose: () => void;
  onNavigate: (view: View) => void;
}) {
  return (
    <div className="mx-auto w-full max-w-[var(--chat-max)]">
      {(section === 'persona' || section === 'tools' || section === 'connections') && (
        <AgentConfig
          agent={agent}
          tools={tools}
          skills={skills}
          models={models}
          integrations={integrations}
          section={section}
          onSave={onSave}
          onNavigate={(v) => { onNavigate(v); onClose(); }}
        />
      )}
      {section === 'memory' && <MemoryView initialAgentId={agent.id} />}
      {section === 'tasks' && <TasksView agents={agents} filterAgentId={agent.id} />}
      {section === 'runs' && (
        <Section title="runs" summary={`${runs.filter((r) => r.agentId === agent.id).length}`}>
          <AgentRuns runs={runs.filter((r) => r.agentId === agent.id)} />
        </Section>
      )}
      {section === 'workflows' && (
        <div className="flex flex-col items-start gap-3">
          <p className="m-0 text-[13px] text-muted">Workflows live on the canvas — open it to build or run one.</p>
          <button
            type="button"
            onClick={() => { onNavigate('workflows'); onClose(); }}
            className="focus-ring cursor-pointer rounded-lg border border-border bg-surface px-3 py-1.5 font-mono text-[11px] text-foreground transition-colors hover:bg-background"
          >
            open workflows
          </button>
        </div>
      )}
    </div>
  );
}

export function Space({ agent, section, agents, tools, skills, models, integrations, runs, onSave, onClose, onNavigate }: {
  agent: Agent;
  section: SpaceSection;
  agents: Agent[];
  tools: Tool[];
  skills: Skill[];
  models: ModelConfig[];
  integrations: Integration[];
  runs: Run[];
  onSave: (a: Agent) => Promise<void>;
  onClose: () => void;
  onNavigate: (view: View) => void;
}) {
  const { reduced } = useMotionPrefs();

  // Esc goes back, matching the island.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="absolute inset-0 z-30">
      <AnimatePresence>
        <motion.div
          initial={reduced ? { opacity: 0 } : { y: '105%' }}
          animate={reduced ? { opacity: 1 } : { y: 0 }}
          transition={reduced ? transition.fast : transition.alive}
          className="flex h-full min-h-0 flex-col overflow-hidden border-t border-border bg-background"
        >
          <header className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2">
            <button
              type="button"
              onClick={onClose}
              className="focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1 font-mono text-[11px] text-muted transition-colors hover:text-foreground"
            >
              <ArrowLeft size={12} /> back to chat
            </button>
            <span className="min-w-0 flex-1 truncate text-right font-mono text-[11px] text-muted">
              <span className="text-foreground">{agent.name}</span> / {SPACE_TITLES[section]}
            </span>
          </header>

          <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-4">
            <SpaceBody
              agent={agent}
              section={section}
              agents={agents}
              tools={tools}
              skills={skills}
              models={models}
              integrations={integrations}
              runs={runs}
              onSave={onSave}
              onClose={onClose}
              onNavigate={onNavigate}
            />
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
