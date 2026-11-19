import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useToastStore, type ToastKind } from '../../hooks/useToast';

// One toast shell. Only the error variant carries hue — every other kind is
// neutral chrome.
const KIND_ICON: Record<ToastKind, React.ReactNode> = {
  success: <CheckCircle2 size={13} />,
  error: <XCircle size={13} />,
  info: <Info size={13} />,
};

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-12 z-[9999] flex flex-col items-center gap-2 px-4">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`anim-rise material-strong pointer-events-auto flex max-w-[min(92vw,420px)] items-center gap-2.5 rounded-full border py-2 pr-2.5 pl-3.5 font-mono text-xs shadow-soft ${
            t.kind === 'error' ? 'border-danger/60 text-danger' : 'border-border text-foreground'
          }`}
        >
          <span className="shrink-0">{KIND_ICON[t.kind]}</span>
          <span className="min-w-0 flex-1 truncate">{t.message}</span>
          <button
            type="button"
            aria-label="dismiss"
            className="focus-ring shrink-0 cursor-pointer rounded-full border-0 bg-transparent p-0.5 opacity-60 transition-opacity hover:opacity-100"
            onClick={() => dismiss(t.id)}
          >
            <X size={12} />
          </button>
        </div>
      ))}
    </div>
  );
}
