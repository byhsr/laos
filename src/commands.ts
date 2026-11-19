import { createContext, useContext } from 'react';
import type { CreateKind, View } from './types';

// One command registry, shared by the composer's `/` menu, the `+` actions and
// the ⌘K spotlight, so the three can never drift. A command is a label (what the
// user types) and a run action bound to the app's navigation.
export type CommandContext = {
  setView: (view: View) => void;
  newChat: () => void;
  attach: () => void;
  voice: () => void;
  browser: () => void;
  pickAgent: () => void;
  create: (kind: CreateKind) => void;
};

export type Command = {
  id: string;
  label: string;
  hint?: string;
  keywords?: string;
  run: (ctx: CommandContext) => void;
};

export const COMMANDS: Command[] = [
  { id: 'agents', label: 'agents', hint: 'browse and switch agents', keywords: 'roster switch', run: (c) => c.pickAgent() },
  { id: 'new', label: 'new chat', hint: 'start a fresh conversation', keywords: 'fresh reset', run: (c) => c.newChat() },
  { id: 'memory', label: 'memory', hint: 'agent memory and self-model', keywords: 'remember recall', run: (c) => c.setView('memory') },
  { id: 'knowledge', label: 'knowledge', hint: 'shared reference docs', keywords: 'wiki specs', run: (c) => c.setView('workshop') },
  { id: 'skills', label: 'skills', hint: 'workshop skills', keywords: 'agent skills', run: (c) => c.setView('workshop') },
  { id: 'tools', label: 'tools', hint: 'tool registry', keywords: 'mcp api', run: (c) => c.setView('workshop') },
  { id: 'tasks', label: 'tasks', hint: 'background tasks', keywords: 'jobs', run: (c) => c.setView('tasks') },
  { id: 'runs', label: 'runs', hint: 'run history', keywords: 'log console', run: (c) => c.setView('runs') },
  { id: 'usage', label: 'usage', hint: 'token usage', keywords: 'tokens cost', run: (c) => c.setView('usage') },
  { id: 'items', label: 'items', hint: 'notes, todos, reminders', keywords: 'capture inbox', run: (c) => c.setView('items') },
  { id: 'connect', label: 'connect', hint: 'integrations and connections', keywords: 'oauth telegram mcp', run: (c) => c.setView('connections') },
  { id: 'settings', label: 'settings', hint: 'models, appearance, general', keywords: 'theme models config', run: (c) => c.setView('settings') },
  { id: 'browser', label: 'browser', hint: 'open the in-app browser', keywords: 'web', run: (c) => c.browser() },
  { id: 'voice', label: 'voice', hint: 'toggle live voice', keywords: 'mic speak', run: (c) => c.voice() },
  { id: 'attach', label: 'attach', hint: 'add a file to this turn', keywords: 'file image upload', run: (c) => c.attach() },
  { id: 'new-agent', label: 'new agent', hint: 'create an agent', keywords: 'create', run: (c) => c.create('agent') },
  { id: 'new-workflow', label: 'new workflow', hint: 'create a workflow', keywords: 'create canvas', run: (c) => c.create('workflow') },
  { id: 'new-skill', label: 'new skill', hint: 'create a skill', keywords: 'create', run: (c) => c.create('skill') },
  { id: 'new-app', label: 'new app', hint: 'create a script/app', keywords: 'create script', run: (c) => c.create('script') },
  { id: 'new-project', label: 'new project', hint: 'create a project', keywords: 'create', run: (c) => c.create('project') },
];

// Filter by label or keywords. An empty query returns everything, in order.
export function matchCommands(query: string): Command[] {
  const q = query.replace(/^\//, '').trim().toLowerCase();
  if (!q) return COMMANDS;
  return COMMANDS.filter((c) => c.label.includes(q) || (c.keywords ?? '').includes(q));
}

// Provided once at the app root so any summon surface — the composer's `/` menu,
// its `+` menu, the ⌘K spotlight — runs against the same navigation without
// prop-drilling through the chat views.
export const CommandCtx = createContext<CommandContext | null>(null);
export const useCommands = () => useContext(CommandCtx);
