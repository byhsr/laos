// The dimmed, blurred backdrop behind every overlay. One recipe, so a sheet and
// a modal never dim the app differently.
export function Scrim({ onClick, className = '' }: { onClick?: () => void; className?: string }) {
  return (
    <div
      aria-hidden
      onClick={onClick}
      className={`anim-fade fixed inset-0 z-[9998] bg-black/40 backdrop-blur-sm ${className}`}
    />
  );
}
