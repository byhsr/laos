import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { useActivity } from '../../hooks/useActivity';
import { useRunsStore } from '../../hooks/useRuns';
import { useMemoryNotices } from '../../hooks/useMemoryNotices';
import { useCommands } from '../../commands';
import { listDocuments, onDocumentChanged, type ChatDocument } from '../../runtime';
import { fadeUp } from '../../motion';
import { MemoryCard, RunCard, SourceCard, TaskCard } from './cards/Cards';
import { activityCardKind } from './cards/registry';

// The in-thread card lane: things that happened *in* this chat (a background task,
// a run, a memory the learning layer saved, an artifact) surface here as cards you
// can open, rather than as destinations you navigate to. Only recent activity
// shows, so the thread stays calm at rest.
const RECENT_MS = 10 * 60 * 1000;

export function CardLane({ agentId, sessionId }: { agentId: string; sessionId: string | null }) {
  const ctx = useCommands();
  const items = useActivity((s) => s.items);
  const runs = useRunsStore((s) => s.runs);
  const notices = useMemoryNotices((s) => s.notices);
  const dismiss = useMemoryNotices((s) => s.dismiss);
  const [docs, setDocs] = useState<ChatDocument[]>([]);

  useEffect(() => {
    if (!sessionId) { setDocs([]); return; }
    const sid = sessionId;
    let alive = true;
    const load = () => { void listDocuments(agentId, sid).then((d) => { if (alive) setDocs(d); }); };
    load();
    const off = onDocumentChanged((e) => { if (e.agentId === agentId && e.sessionId === sid) load(); });
    return () => { alive = false; off(); };
  }, [agentId, sessionId]);

  const open = (view: 'tasks' | 'runs' | 'memory' | 'workshop') => ctx?.setView(view);
  const now = Date.now();

  const tasks = items
    .filter((i) => activityCardKind(i) === 'task' && (i.agentId === agentId || i.assignedAgent === agentId))
    .filter((i) => i.status === 'running' || (i.endedAt ?? 0) > now - RECENT_MS)
    .slice(0, 2);
  const run = runs
    .filter((r) => r.agentId === agentId && new Date(r.startedAt).getTime() > now - RECENT_MS)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())[0];
  const notice = notices.find((n) => n.at > now - RECENT_MS);
  const doc = docs[0];

  if (!tasks.length && !run && !notice && !doc) return null;

  const card = (key: string, node: React.ReactNode) => (
    <motion.div key={key} variants={fadeUp} initial="hidden" animate="show">{node}</motion.div>
  );

  return (
    <div className="flex flex-col gap-2 pt-1">
      {notice && card(notice.id, <MemoryCard notice={notice} onOpen={() => open('memory')} onDismiss={() => dismiss(notice.id)} />)}
      {tasks.map((i) => card(i.id, <TaskCard item={i} onOpen={() => open('tasks')} />))}
      {run && card(`run-${run.id}`, <RunCard run={run} onOpen={() => open('runs')} />)}
      {doc && card(`doc-${doc.id}`, <SourceCard title={doc.title} kind={doc.kind} onOpen={() => open('workshop')} />)}
    </div>
  );
}
