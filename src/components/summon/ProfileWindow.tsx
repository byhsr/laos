import { useState } from 'react';
import type { Agent, Integration, ModelConfig, Run, Skill, Tool, View } from '../../types';
import { Modal } from '../ui/Modal';
import { AgentAvatar } from '../ui/AgentAvatar';
import { PROFILE_SECTIONS } from './Island';
import { SpaceBody, SPACE_TITLES, type SpaceSection } from './Space';

const NAV_ROW = (active: boolean) =>
  `focus-ring mb-0.5 flex w-full cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left font-mono text-[11px] lowercase transition-colors ${
    active ? 'border-border bg-background text-foreground' : 'border-transparent text-muted hover:bg-background hover:text-foreground'
  }`;

// The agent profile window: a floating sheet opened from the chat's agent chip.
// Its left side is a side pane of everything about the agent — memory, tools,
// connections, persona, tasks, runs, workflows — and the right shows the one you
// pick, reusing the exact Space panels. It never replaces the chat behind it.
export function ProfileWindow({ agent, agents, tools, skills, models, integrations, runs, onSave, onClose, onNavigate }: {
  agent: Agent;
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
  const [section, setSection] = useState<SpaceSection>('memory');

  return (
    <Modal title={`${agent.name} · profile`} onClose={onClose} bare width="min(92vw, 860px)" height="min(85vh, 640px)">
      <div className="flex h-full min-h-0">
        <nav aria-label="agent sections" className="flex w-[176px] shrink-0 flex-col overflow-y-auto overscroll-contain border-r border-border px-2 py-2">
          <div className="mb-2 flex items-center gap-2 px-1.5">
            <AgentAvatar agent={agent} size={22} />
            <span className="min-w-0 truncate font-mono text-[11px] text-foreground">{agent.name}</span>
          </div>
          {PROFILE_SECTIONS.map((s) => (
            <button key={s.section} type="button" className={`${NAV_ROW(section === s.section)} cursor-pointer`} onClick={() => setSection(s.section)}>
              <span className="shrink-0 text-muted/70">{s.icon}</span>
              <span className="min-w-0 flex-1 truncate">{s.label}</span>
            </button>
          ))}
        </nav>

        <div className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain p-4">
          <h2 className="m-0 mb-3 font-mono text-xs lowercase text-foreground">{SPACE_TITLES[section]}</h2>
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
      </div>
    </Modal>
  );
}
