import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Pencil, Plus, Target, Trash2, X } from 'lucide-react';
import type { GraphEdge, GraphNode } from '../../lib/map/graph';
import { EDGE_TYPE_LABELS } from '../../lib/map/graph';
import type { Neighbor } from '../../lib/map/query';
import { buttonClass } from '../styles';

export interface PanelCard {
  id: string;
  topicId: string;
  front: string;
}

const KIND_NAMES: Record<GraphNode['kind'], string> = {
  subject: 'Předmět',
  topic: 'Okruh',
  lesson: 'Lekce',
  term: 'Pojem',
  note: 'Poznámka ve skriptech',
  heading: 'Sekce skript',
  custom: 'Vlastní uzel',
};

/** Panel vybraného uzlu: popis, sousedé s typem vazby, odkaz na výklad, karty k pojmu. */
export function MapPanel({
  node,
  subjectId,
  neighbors,
  explainUrl,
  cards,
  exam,
  onClose,
  onSelect,
  onEdit,
  onDelete,
  onAddChild,
  onEditEdge,
}: {
  node: GraphNode;
  subjectId: string;
  neighbors: readonly Neighbor[];
  explainUrl: string | null;
  cards: readonly PanelCard[];
  exam: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
  onEdit: () => void;
  onDelete: () => void;
  onAddChild: () => void;
  onEditEdge: (edge: GraphEdge) => void;
}) {
  return (
    <aside aria-label={`Uzel ${node.title}`} className="flex max-h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-lg">
      <div className="flex items-start gap-2 border-b border-border p-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold tracking-wide text-muted uppercase">{KIND_NAMES[node.kind]}</p>
          <h2 className="text-lg leading-snug font-bold break-words">{node.title}</h2>
          {exam && (
            <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold text-warning">
              <Target size={13} aria-hidden="true" /> Na zkoušku
            </p>
          )}
        </div>
        <button type="button" title="Zavřít panel" aria-label="Zavřít panel" onClick={onClose} className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-text">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 text-[15px]">
        {node.description ? <p className="leading-relaxed">{node.description}</p> : <p className="text-muted">Bez popisu.</p>}
        <div className="flex flex-wrap gap-2">
          {explainUrl && (
            <Link to={explainUrl} className={buttonClass('primary', 'sm')}>
              <BookOpen size={16} aria-hidden="true" /> Otevřít výklad
            </Link>
          )}
          <button type="button" className={buttonClass('secondary', 'sm')} onClick={onEdit}>
            <Pencil size={15} aria-hidden="true" /> Upravit
          </button>
          <button type="button" className={buttonClass('secondary', 'sm')} onClick={onAddChild} title="Přidat nový uzel propojený s tímto">
            <Plus size={16} aria-hidden="true" /> Navázat uzel
          </button>
          {node.kind !== 'subject' && (
            <button type="button" className={buttonClass('ghost', 'sm', 'text-muted hover:text-danger')} onClick={onDelete} title="Smazat uzel z mapy" aria-label={`Smazat uzel ${node.title}`}>
              <Trash2 size={16} aria-hidden="true" />
            </button>
          )}
        </div>

        <section>
          <h3 className="mb-1.5 text-sm font-semibold text-muted">Souvislosti</h3>
          {neighbors.length === 0 ? (
            <p className="text-sm text-muted">Zatím žádné. Propoj uzel tažením z úchytu vpravo na jiný uzel.</p>
          ) : (
            <ul className="space-y-1">
              {neighbors.map(({ node: other, edge, direction }) => (
                <li key={`${edge.id}-${direction}`} className="group flex items-center gap-1 rounded-lg hover:bg-surface-2">
                  <button type="button" className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-sm" onClick={() => onSelect(other.id)}>
                    {direction === 'out' ? <ArrowRight size={14} className="shrink-0 text-muted" aria-label="vede do" /> : <ArrowLeft size={14} className="shrink-0 text-muted" aria-label="vede z" />}
                    <span className="shrink-0 rounded bg-surface-2 px-1.5 py-0.5 text-xs text-muted group-hover:bg-surface">{edge.label || EDGE_TYPE_LABELS[edge.type]}</span>
                    <span className="truncate">{other.title}</span>
                  </button>
                  <button
                    type="button"
                    title="Upravit vazbu"
                    aria-label={`Upravit vazbu s uzlem ${other.title}`}
                    onClick={() => onEditEdge(edge)}
                    className="grid size-8 shrink-0 place-items-center rounded-lg text-muted opacity-60 group-hover:opacity-100 hover:text-text"
                  >
                    <Pencil size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {cards.length > 0 && (
          <section>
            <h3 className="mb-1.5 text-sm font-semibold text-muted">Karty k pojmu</h3>
            <ul className="space-y-1">
              {cards.map((c) => (
                <li key={c.id}>
                  <Link to={`/subjects/${subjectId}/topics/${c.topicId}/cards/${c.id}`} className="block truncate rounded-lg px-2 py-1.5 text-sm hover:bg-surface-2">
                    {c.front}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </aside>
  );
}
