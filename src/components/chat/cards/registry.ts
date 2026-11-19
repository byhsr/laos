import type { ActivityItem } from '../../../hooks/useActivity';

// The one place a runtime/event signal is mapped to the card that represents it in
// the thread. Anything that produces a card names its source here, so the mapping
// can be read (and changed) in a single spot.
export type CardKind = 'task' | 'run' | 'memory' | 'source' | 'result';

export const CARD_REGISTRY: Record<string, CardKind> = {
  'task-started': 'task',
  'task-finished': 'task',
  'run': 'run',
  'brain-notice': 'memory',
  'document-changed': 'source',
  'attachment': 'result',
};

// A turn's live steps are shown by the streaming line, not a card; a background
// task gets one.
export const activityCardKind = (item: ActivityItem): CardKind | null =>
  item.kind === 'task' ? CARD_REGISTRY['task-started'] : null;
