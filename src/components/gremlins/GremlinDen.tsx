import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { createDen, type GremlinDen as Den } from '../../gremlins/den';
import { useGremlins } from '../../hooks/useGremlins';
import { useMotionPrefs } from '../../motion';
import { Slider } from '../ui/Slider';

// The Gremlin Den: small mascots that bounce, follow the pointer and jump on a
// click. three.js is loaded lazily, only once the den is first shown, and the
// render loop pauses while the pane is hidden or the window is blurred. Under
// reduced motion the den stays off (the wander is exactly what the pref drops).
export function GremlinDen({ active }: { active: boolean }) {
  const { reduced } = useMotionPrefs();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const denRef = useRef<Den | null>(null);
  const lastSpawn = useRef(0);
  const lastClear = useRef(0);
  const [ready, setReady] = useState(false);

  const energy = useGremlins((s) => s.energy);
  const spawnSeq = useGremlins((s) => s.spawnSeq);
  const clearSeq = useGremlins((s) => s.clearSeq);
  const count = useGremlins((s) => s.count);
  const setCount = useGremlins((s) => s.setCount);

  // Load three (its own chunk) the first time the den is shown.
  useEffect(() => {
    if (reduced || !active) return;
    let disposed = false;
    void import('three').then((mod) => {
      if (disposed || !canvasRef.current) return;
      const den = createDen(mod, canvasRef.current);
      denRef.current = den;
      den.setEnergy(useGremlins.getState().energy);
      lastSpawn.current = useGremlins.getState().spawnSeq;
      lastClear.current = useGremlins.getState().clearSeq;
      for (let i = 0; i < 3; i++) den.spawn();
      setCount(den.count());
      setReady(true);
    });
    return () => {
      disposed = true;
      denRef.current?.dispose();
      denRef.current = null;
      setReady(false);
    };
  }, [active, reduced, setCount]);

  // Pause while the pane is hidden or the window loses focus; resume on return.
  useEffect(() => {
    if (!ready) return;
    const onVis = () => { if (document.hidden) denRef.current?.pause(); else denRef.current?.resume(); };
    const onBlur = () => denRef.current?.pause();
    const onFocus = () => denRef.current?.resume();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, [ready]);

  // Honour a paused pane (tab switched away) without unmounting the scene.
  useEffect(() => {
    if (!ready) return;
    if (active) denRef.current?.resume(); else denRef.current?.pause();
  }, [active, ready]);

  useEffect(() => {
    if (!ready) return;
    denRef.current?.setEnergy(energy);
  }, [energy, ready]);

  useEffect(() => {
    if (!ready) return;
    const den = denRef.current; if (!den) return;
    const n = spawnSeq - lastSpawn.current; lastSpawn.current = spawnSeq;
    for (let i = 0; i < n; i++) den.spawn();
    setCount(den.count());
  }, [spawnSeq, ready, setCount]);

  useEffect(() => {
    if (!ready) return;
    const den = denRef.current; if (!den) return;
    const n = clearSeq - lastClear.current; lastClear.current = clearSeq;
    if (n > 0) { den.clear(); setCount(0); }
  }, [clearSeq, ready, setCount]);

  return (
    <div className="flex min-h-0 flex-col gap-2">
      <div className="flex items-center gap-1">
        <span className="font-mono text-[9px] tracking-wider text-muted uppercase">gremlin den</span>
        <span className="ml-auto font-mono text-[10px] text-muted">{count}</span>
        <button
          type="button"
          onClick={() => useGremlins.getState().requestSpawn()}
          className="focus-ring ml-1 inline-flex cursor-pointer items-center gap-1 rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted transition-colors hover:text-foreground"
        >
          <Plus size={10} /> spawn
        </button>
        <button
          type="button"
          aria-label="clear the den"
          onClick={() => useGremlins.getState().requestClear()}
          className="focus-ring grid h-5 w-5 cursor-pointer place-items-center rounded border border-border bg-surface text-muted transition-colors hover:text-danger"
        >
          <Trash2 size={10} />
        </button>
      </div>

      <div className="relative h-44 shrink-0 overflow-hidden rounded-xl border border-border bg-background">
        {reduced ? (
          <div className="grid h-full place-items-center px-4 text-center font-mono text-[10px] text-muted">
            reduced motion is on — the gremlins are resting
          </div>
        ) : (
          <canvas ref={canvasRef} className="h-full w-full" />
        )}
      </div>

      <div>
        <span className="mb-1 block font-mono text-[10px] text-muted">gremlin energy</span>
        <Slider percent value={Math.round(energy * 100)} ariaLabel="gremlin energy" onChange={(v) => useGremlins.getState().setEnergy(v / 100)} />
      </div>
    </div>
  );
}
