import { useRegisterSW } from 'virtual:pwa-register/react';

/** Lišta „Je k dispozici nová verze“ – service worker s registerType: 'prompt'. */
export function UpdateBanner() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-xl border border-border bg-surface p-3 shadow-lg lg:bottom-4"
    >
      <p className="flex-1 text-sm">Je k dispozici nová verze.</p>
      <button
        type="button"
        onClick={() => setNeedRefresh(false)}
        className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-surface-2"
      >
        Později
      </button>
      <button
        type="button"
        onClick={() => void updateServiceWorker(true)}
        className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-contrast"
      >
        Aktualizovat
      </button>
    </div>
  );
}
