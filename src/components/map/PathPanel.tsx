import { ArrowLeftRight, X } from 'lucide-react';
import type { GraphNode } from '../../lib/map/graph';
import { inputClass, labelClass } from '../styles';

/** „Jak souvisí A a B“: výběr dvou uzlů a cesta mezi nimi větou. */
export function PathPanel({
  nodes,
  a,
  b,
  sentence,
  steps,
  onChange,
  onClose,
}: {
  nodes: readonly GraphNode[];
  a: string;
  b: string;
  sentence: string | null;
  steps: number | null;
  onChange: (a: string, b: string) => void;
  onClose: () => void;
}) {
  const sorted = [...nodes].sort((x, y) => x.title.localeCompare(y.title, 'cs'));
  const select = (id: string, value: string, set: (v: string) => void, label: string) => (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <select id={id} className={`${inputClass} py-2 text-sm`} value={value} onChange={(e) => set(e.target.value)}>
        <option value="">Vyber uzel…</option>
        {sorted.map((n) => (
          <option key={n.id} value={n.id}>
            {n.title}
          </option>
        ))}
      </select>
    </div>
  );
  return (
    <aside aria-label="Jak souvisí" className="rounded-2xl border border-border bg-surface p-4 shadow-lg">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Jak souvisí…</h2>
        <button type="button" title="Zavřít" aria-label="Zavřít Jak souvisí" onClick={onClose} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-text">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="flex items-end gap-2">
        {select('path-a', a, (v) => onChange(v, b), 'Uzel A')}
        <button
          type="button"
          title="Prohodit A a B"
          aria-label="Prohodit A a B"
          onClick={() => onChange(b, a)}
          className="mb-1 grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-text"
        >
          <ArrowLeftRight size={16} aria-hidden="true" />
        </button>
        {select('path-b', b, (v) => onChange(a, v), 'Uzel B')}
      </div>
      <p className="mt-2 text-xs text-muted">Tip: klikni na uzel v mapě – doplní se do prázdného pole.</p>
      {sentence && (
        <p className="mt-3 rounded-xl bg-surface-2 p-3 leading-relaxed" aria-live="polite" data-testid="path-sentence">
          {sentence}
          {steps !== null && steps > 0 && <span className="mt-1 block text-xs text-muted">Cesta je v mapě zvýrazněná.</span>}
        </p>
      )}
    </aside>
  );
}
