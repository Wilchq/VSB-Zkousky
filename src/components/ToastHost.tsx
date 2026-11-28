import { X } from 'lucide-react';
import { useToastStore } from '../store/toast';

export function ToastHost() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);
  return (
    <div
      aria-live="polite"
      role="status"
      className="pointer-events-none fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[60] mx-auto flex max-w-md flex-col gap-2"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-start gap-2 rounded-xl border bg-surface p-3 text-sm shadow-lg ${
            t.tone === 'error' ? 'border-danger' : t.tone === 'success' ? 'border-success' : 'border-border'
          }`}
        >
          <p className="flex-1">{t.message}</p>
          {t.action && (
            <button
              type="button"
              className="shrink-0 rounded-lg px-2 py-1 font-semibold text-accent hover:bg-accent-soft"
              onClick={() => {
                t.action?.onClick();
                dismiss(t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
          <button type="button" aria-label="Zavřít oznámení" title="Zavřít" onClick={() => dismiss(t.id)} className="-m-1 rounded p-1 text-muted">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
