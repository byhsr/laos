// The single source of truth for motion in the app.
//
// Durations and easings mirror the --dur-* / --ease-* tokens in src/index.css.
// Components import presets from here rather than writing literal durations or
// cubic-beziers, so every animation shares one vocabulary and the reduced-motion
// and reduced-transparency prefs are honoured from one place.
import { useEffect, useState } from 'react';
import type { Transition, Variants } from 'motion/react';

// One authored curve. Tweens for opacity/position, springs for scale.
export const EASE: [number, number, number, number] = [0.2, 0, 0, 1];

// The "alive" curve — the one overshooting ease the living-chat surfaces (the
// island morph, a space sliding up) use. Additive: the calm `EASE` above stays
// the default everywhere. Mirrored as --ease-alive in src/index.css.
export const EASE_ALIVE: [number, number, number, number] = [0.3, 1.4, 0.5, 1];

export const DUR = {
  fast: 0.14,
  base: 0.2,
  slow: 0.25,
} as const;

// Springs — direct-manipulation feedback only.
export const SPRING = {
  tap: { type: 'spring', stiffness: 500, damping: 20 },
  sheet: { type: 'spring', stiffness: 420, damping: 30 },
  stream: { type: 'spring', stiffness: 420, damping: 34 },
  // A slightly under-damped spring for the island's width morph and a space's
  // travel — one small overshoot so the move reads as alive, not wobbly.
  alive: { type: 'spring', stiffness: 420, damping: 26 },
} satisfies Record<string, Transition>;

// Ready-made transitions, named by intent.
export const transition = {
  fast: { duration: DUR.fast, ease: EASE },
  base: { duration: DUR.base, ease: EASE },
  slow: { duration: DUR.slow, ease: EASE },
  tap: SPRING.tap,
  sheet: SPRING.sheet,
  stream: SPRING.stream,
  alive: SPRING.alive,
} satisfies Record<string, Transition>;

// A message or surface fading up into place.
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: transition.base },
};

// A popover (or any small floating surface) popping in from its anchor.
export const popIn: Variants = {
  hidden: { opacity: 0, scale: 0.97 },
  show: { opacity: 1, scale: 1, transition: transition.fast },
};

export type MotionPrefs = { reduced: boolean; transparency: boolean };

// The user's motion/system preferences, live. `reduced` gates springs and
// translates; `transparency` lets a surface drop its material for a solid fill.
export function useMotionPrefs(): MotionPrefs {
  const query = (q: string) => typeof window !== 'undefined' && window.matchMedia(q).matches;
  const [reduced, setReduced] = useState(() => query('(prefers-reduced-motion: reduce)'));
  const [transparency, setTransparency] = useState(() => query('(prefers-reduced-transparency: reduce)'));

  useEffect(() => {
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const rt = window.matchMedia('(prefers-reduced-transparency: reduce)');
    const onRm = () => setReduced(rm.matches);
    const onRt = () => setTransparency(rt.matches);
    rm.addEventListener('change', onRm);
    rt.addEventListener('change', onRt);
    return () => {
      rm.removeEventListener('change', onRm);
      rt.removeEventListener('change', onRt);
    };
  }, []);

  return { reduced, transparency };
}
