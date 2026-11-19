// The mist at a scroll edge: content fades under the topbar and above the
// composer instead of being clipped by a hard line. The gradient mask carries
// the fade; `progressive-edge` carries the frost (and drops it under reduced
// transparency).
export function ProgressiveEdge({ side = 'bottom', className = '' }: {
  side?: 'top' | 'bottom';
  className?: string;
}) {
  const to = side === 'bottom' ? 'to bottom' : 'to top';
  const mask = `linear-gradient(${to}, black, transparent)`;
  return (
    <div
      aria-hidden
      className={`progressive-edge pointer-events-none absolute inset-x-0 z-20 h-14 ${side === 'bottom' ? 'bottom-0' : 'top-0'} ${className}`}
      style={{
        background: `linear-gradient(${to}, var(--color-background), transparent)`,
        maskImage: mask,
        WebkitMaskImage: mask,
      }}
    />
  );
}
