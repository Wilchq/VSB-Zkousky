import { EDGE_TYPE_HINTS, EDGE_TYPE_LABELS, MAP_EDGE_TYPES } from '../../lib/map/graph';
import { EDGE_COLORS, edgeDash } from './edgeStyle';

/** Legenda typů vazeb (sbalitelná, v rohu plátna). */
export function MapLegend() {
  return (
    <details className="absolute bottom-3 left-3 max-w-[16rem] rounded-xl border border-border bg-surface/95 text-sm shadow-sm print:hidden">
      <summary className="cursor-pointer rounded-xl px-3 py-2 font-semibold hover:bg-surface-2">Legenda vazeb</summary>
      <ul className="space-y-1 px-3 pb-3">
        {MAP_EDGE_TYPES.map((t) => (
          <li key={t} className="flex items-center gap-2" title={EDGE_TYPE_HINTS[t]}>
            <svg width="34" height="10" aria-hidden="true" className="shrink-0">
              <line x1="1" y1="5" x2="33" y2="5" stroke={EDGE_COLORS[t]} strokeWidth="2" strokeDasharray={edgeDash(t)} />
            </svg>
            <span>
              <span className="font-medium">{EDGE_TYPE_LABELS[t]}</span> <span className="text-muted">– {EDGE_TYPE_HINTS[t]}</span>
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
