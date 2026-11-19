import { motion } from 'motion/react';
import { Chip } from '../ui/Chip';

// The thread's empty state: a greeting and a few suggestions that start a turn.
// Suggestions fold in the useful entry points that used to sit on the home
// dashboard, so the chat is a sufficient starting surface.
function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export const DEFAULT_SUGGESTIONS = [
  'what should I work on today?',
  'summarize my recent runs',
  'draft a plan for a new workflow',
  'what did I capture recently?',
];

export function EmptyChat({ name, suggestions = DEFAULT_SUGGESTIONS, onPick }: {
  name: string;
  suggestions?: string[];
  onPick: (text: string) => void;
}) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6 px-6 text-center">
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">{greeting()}, {name}</h2>
        <p className="text-[13px] text-muted">Ask anything, or start with one of these.</p>
      </div>
      <div className="flex max-w-[var(--chat-max)] flex-wrap justify-center gap-2">
        {suggestions.map((s, i) => (
          <motion.div
            key={s}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1], delay: i * 0.04 }}
          >
            <Chip onClick={() => onPick(s)}>{s}</Chip>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
