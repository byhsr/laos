import { create } from 'zustand';

// The gremlin den's shared controls. The den itself lives in GremlinDen; this store
// lets the island, the composer, or a running task ask for a spawn and carries the
// energy slider + live count for the UI.
type GremlinsState = {
  energy: number;
  setEnergy: (v: number) => void;
  // Bumped to request a spawn; the den watches it and adds one gremlin per tick.
  spawnSeq: number;
  requestSpawn: (n?: number) => void;
  // Bumped to request a clear.
  clearSeq: number;
  requestClear: () => void;
  // The den reports its live count back for display.
  count: number;
  setCount: (n: number) => void;
};

export const useGremlins = create<GremlinsState>((set, get) => ({
  energy: 1,
  setEnergy: (energy) => set({ energy }),
  spawnSeq: 0,
  requestSpawn: (n = 1) => set({ spawnSeq: get().spawnSeq + n }),
  clearSeq: 0,
  requestClear: () => set({ clearSeq: get().clearSeq + 1 }),
  count: 0,
  setCount: (count) => set({ count }),
}));
