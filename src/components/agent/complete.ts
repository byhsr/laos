import type { Agent } from '../../types';

// An agent is "complete" once it has a name, a model and a prompt — before that
// its window shows the setup prompt instead of a chat. Shared by the window and
// the config editor so the two never disagree.
export const isComplete = (a: Agent) => !!a.name.trim() && a.name.trim() !== 'New Agent' && !!a.model.trim() && !!a.objective.trim();
