import { useState } from 'react';
import type { ItemAction, MergePlan, PlanCounts } from '../lib/import/merge';
import { CARD_TYPE_LABELS } from '../lib/model';
import { plural, WORDS } from '../lib/plural';
import { Markdown } from './Markdown';
import { cardClass } from './styles';
import { StoredImage } from './images/StoredImage';
import { openImageViewer } from '../store/viewer';

const ACTION_LABEL: Record<ItemAction, string> = { new: 'nová', update: 'aktualizace', unchanged: 'beze změny' };
const ACTION_STYLE: Record<ItemAction, string> = {
  new: 'bg-accent-soft text-accent',
  update: 'bg-warning/15 text-warning',
  unchanged: 'bg-surface-2 text-muted',
};

function CountsLine({ counts }: { counts: PlanCounts }) {
  const parts = [`nové ${counts.newCards}`, `aktualizované ${counts.updatedCards}`, `beze změny ${counts.unchangedCards}`];
  const notes = counts.newNotes + counts.updatedNotes + counts.unchangedNotes;
  const gallery = counts.newGallery + counts.updatedGallery + counts.unchangedGallery;
  return (
    <p className="text-xs text-muted">
      Karty: {parts.join(' · ')}
      {notes > 0 && (
        <>
          <br />
          Poznámky: nové {counts.newNotes} · aktualizované {counts.updatedNotes}
        </>
      )}
      {gallery > 0 && (
        <>
          <br />
          Galerie: nové {counts.newGallery} · aktualizované {counts.updatedGallery} · beze změny {counts.unchangedGallery}
        </>
      )}
    </p>
  );
}

function StatusBadge({ isNew, newLabel, oldLabel }: { isNew: boolean; newLabel: string; oldLabel: string }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${isNew ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-muted'}`}>
      {isNew ? newLabel : oldLabel}
    </span>
  );
}

/**
 * Náhled importu: vlevo předmět a strom okruhů s počty, vpravo detail vybraného okruhu.
 * Na úzké obrazovce pod sebou.
 */
export function ImportPreview({ plan }: { plan: MergePlan }) {
  const [selected, setSelected] = useState(0);
  const t = plan.totals;
  const topic = plan.topics[Math.min(selected, plan.topics.length - 1)];

  return (
    <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div className="space-y-3">
        <div className={`${cardClass} p-4`}>
          <p className="text-sm text-muted">Předmět</p>
          <p className="flex flex-wrap items-center gap-2 text-lg font-bold">
            {plan.subject.name}
            <StatusBadge isNew={!plan.subject.existingId} newLabel="nový" oldLabel="existující" />
          </p>
          <p className="mt-2 text-sm font-medium">
            Karty: nové {t.newCards} · aktualizované {t.updatedCards} · beze změny {t.unchangedCards}
          </p>
          {t.newNotes + t.updatedNotes + t.unchangedNotes > 0 && (
            <p className="text-sm font-medium">
              Poznámky: nové {t.newNotes} · aktualizované {t.updatedNotes} · beze změny {t.unchangedNotes}
            </p>
          )}
          {t.newGallery + t.updatedGallery + t.unchangedGallery > 0 && (
            <p className="text-sm font-medium">
              Galerie: nové {t.newGallery} · aktualizované {t.updatedGallery} · beze změny {t.unchangedGallery}
            </p>
          )}
          <p className="mt-1 text-xs text-muted">
            Celkem {plural(t.newCards + t.updatedCards + t.unchangedCards, WORDS.card)} v souboru. Import nic nemaže.
          </p>
        </div>

        <nav aria-label="Okruhy v importu" className={`${cardClass} overflow-hidden`}>
          <ul className="divide-y divide-border">
            {plan.topics.map((tp, i) => (
              <li key={i}>
                <button
                  type="button"
                  aria-current={topic === tp ? 'true' : undefined}
                  onClick={() => setSelected(i)}
                  className={`block w-full px-4 py-3 text-left hover:bg-surface-2 ${topic === tp ? 'bg-accent-soft' : ''}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate font-semibold">{tp.name}</span>
                    <StatusBadge isNew={!tp.existingId} newLabel="nový" oldLabel="existující" />
                  </span>
                  <CountsLine counts={tp.counts} />
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {topic && (
        <section className={`${cardClass} min-w-0`} aria-label={`Detail okruhu ${topic.name}`}>
          <h3 className="border-b border-border px-4 py-3 font-bold">{topic.name}</h3>
          {topic.gallery.length > 0 && (
            <div className="border-b border-border p-4">
              <p className="mb-2 text-sm font-semibold">Obrázky v galerii</p>
              <ul className="flex flex-wrap gap-3">
                {topic.gallery.map((g, i) => (
                  <li key={g.sourceKey} className="w-32 text-xs">
                    <div className="flex h-24 items-center justify-center rounded-lg bg-surface-2/60 p-1">
                      <StoredImage
                        imageId={g.imageId}
                        alt={g.caption}
                        variant="thumb"
                        maxHeight="5.5rem"
                        onOpen={(el) =>
                          openImageViewer(
                            topic.gallery.map((x) => ({ imageId: x.imageId, caption: x.caption, source: x.source })),
                            i,
                            el,
                          )
                        }
                      />
                    </div>
                    <p className="mt-1 line-clamp-2">{g.caption}</p>
                    <span className={`mt-0.5 inline-block rounded-full px-1.5 py-0.5 font-semibold ${ACTION_STYLE[g.action]}`}>{ACTION_LABEL[g.action]}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <ul className="max-h-[70dvh] divide-y divide-border overflow-y-auto">
            {topic.notes.map((n, j) => (
              <li key={`n${j}`} className="px-4 py-2 text-sm">
                <details>
                  <summary className="flex cursor-pointer items-start gap-2">
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${ACTION_STYLE[n.action]}`}>{ACTION_LABEL[n.action]}</span>
                    <span className="text-muted">Poznámka:</span> <span className="font-medium">{n.title}</span>
                  </summary>
                  <div className="prose-width mt-2 rounded-lg bg-surface-2/60 p-3">
                    <Markdown>{n.content}</Markdown>
                  </div>
                </details>
              </li>
            ))}
            {topic.cards.map((c, j) => (
              <li key={`c${j}`} className="flex items-start gap-2 px-4 py-2 text-sm">
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${ACTION_STYLE[c.action]}`}>{ACTION_LABEL[c.action]}</span>
                <span className="min-w-0 flex-1">
                  <Markdown inline>{c.content.question}</Markdown>
                  <span className="ml-1 text-xs text-muted">({CARD_TYPE_LABELS[c.content.type]})</span>
                </span>
              </li>
            ))}
            {topic.cards.length + topic.notes.length === 0 && <li className="px-4 py-3 text-sm text-muted">Okruh je bez karet a poznámek.</li>}
          </ul>
        </section>
      )}
    </div>
  );
}

export function MessageList({ title, items, tone }: { title: string; items: string[]; tone: 'error' | 'warning' }) {
  if (items.length === 0) return null;
  const color = tone === 'error' ? 'border-danger text-danger' : 'border-warning text-warning';
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl border p-4 ${color}`}>
      <p className="mb-2 font-semibold">
        {title} ({items.length})
      </p>
      <ul className="max-h-80 list-disc space-y-1 overflow-y-auto pl-5 text-sm text-text">
        {items.map((m, i) => (
          <li key={i}>{m}</li>
        ))}
      </ul>
    </div>
  );
}
