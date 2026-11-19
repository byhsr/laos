import { create } from 'zustand';

// Recent "noticed a pattern" announcements from the learning layer. Kept in
// memory so the thread can surface them as cards (the toast is transient; the
// card is the recoverable record).
export type MemoryNotice = { id: string; kind: string; title: string; count: number; at: number };

type State = {
  notices: MemoryNotice[];
  push: (n: { kind: string; title: string; count: number }) => void;
  dismiss: (id: string) => void;
};

export const useMemoryNotices = create<State>((set) => ({
  notices: [],
  push: (n) => set((s) => ({
    notices: [
      { id: `mn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, kind: n.kind, title: n.title, count: n.count, at: Date.now() },
      ...s.notices,
    ].slice(0, 8),
  })),
  dismiss: (id) => set((s) => ({ notices: s.notices.filter((x) => x.id !== id) })),
}));
