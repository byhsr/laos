import { create } from 'zustand';

// A widget pinned from a reply, kept per chat so the canvas tab can show it beside
// the thread. In-memory only — a pin is a working view, not a saved artifact.
export type PinnedWidget = { id: string; agentId: string; title?: string; html: string; at: number };

type WidgetsState = {
  // Whether live widgets render at all (mirrors the app setting; falls back to
  // plain code when off).
  liveEnabled: boolean;
  setLiveEnabled: (v: boolean) => void;
  pinned: Record<string, PinnedWidget[]>;
  pin: (agentId: string, w: { title?: string; html: string }) => void;
  unpin: (agentId: string, id: string) => void;
  clearAgent: (agentId: string) => void;
};

export const useWidgets = create<WidgetsState>((set) => ({
  liveEnabled: true,
  setLiveEnabled: (v) => set({ liveEnabled: v }),

  pinned: {},
  pin: (agentId, w) => set((s) => {
    const item: PinnedWidget = { id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, agentId, html: w.html, title: w.title, at: Date.now() };
    return { pinned: { ...s.pinned, [agentId]: [item, ...(s.pinned[agentId] ?? [])].slice(0, 12) } };
  }),
  unpin: (agentId, id) => set((s) => ({
    pinned: { ...s.pinned, [agentId]: (s.pinned[agentId] ?? []).filter((w) => w.id !== id) },
  })),
  clearAgent: (agentId) => set((s) => ({ pinned: { ...s.pinned, [agentId]: [] } })),
}));
