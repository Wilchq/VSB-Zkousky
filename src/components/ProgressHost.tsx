import { useProgressStore } from '../store/progress';

/** Plovoucí ukazatel průběhu (záloha, import). */
export function ProgressHost() {
  const { label, value } = useProgressStore();
  if (!label) return null;
  const pct = value === null ? null : Math.round(value * 100);
  return (
    <div role="status" aria-live="polite" className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[55] w-72 rounded-xl border border-border bg-surface p-3 shadow-lg lg:bottom-4">
      <p className="text-sm font-medium">
        {label}
        {pct !== null && ` ${pct} %`}
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
        <div className={`h-full rounded-full bg-accent ${pct === null ? 'w-1/3 animate-pulse' : 'transition-[width]'}`} style={pct === null ? undefined : { width: `${pct}%` }} />
      </div>
    </div>
  );
}
