import { cardFront } from '../lib/cloze';
import { useState } from 'react';
import type { ItemAction, MergePlan, PlanCounts } from '../lib/import/merge';
import { CARD_TYPE_LABELS, DIFFICULTY_LABELS, LEARNING_STYLE_LABELS } from '../lib/model';
import { plural, WORDS } from '../lib/plural';
import { Markdown } from './Markdown';
import { cardClass } from './styles';
import { StoredImage } from './images/StoredImage';
import { openImageViewer } from '../store/viewer';
import { describeMapPlan } from '../lib/import/summary';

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
  const lessons = counts.newLessons + counts.updatedLessons + counts.unchangedLessons;
  return (
    <p className="text-xs text-muted">
      {lessons > 0 && (
        <>
          Lekce: nové {counts.newLessons} · aktualizované {counts.updatedLessons} · beze změny {counts.unchangedLessons}
          <br />
        </>
      )}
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
export function ImportPreview({ plan, lostHighlights }: { plan: MergePlan; lostHighlights?: number }) {
  const [selected, setSelected] = useState(0);
  const t = plan.totals;
  const topic = plan.topics[Math.min(selected, plan.topics.length - 1)];

  return (
    <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div className="space-y-3">
        <div className={`${cardClass} p-4`}>
          <p className="text-sm text-muted">{plan.subject.kind === 'course' ? 'Kurz' : 'Předmět'}</p>
          <p className="flex flex-wrap items-center gap-2 text-lg font-bold">
            {plan.subject.name}
            <StatusBadge isNew={!plan.subject.existingId} newLabel="nový" oldLabel={plan.subject.kind === 'course' ? 'doplnění' : 'existující'} />
          </p>
          {plan.course && (
            <div className="mt-2 text-sm">
              <p>
                Varianta: <span className="font-semibold">{plan.course.info.variant}</span>
              </p>
              <p className="mt-0.5 text-muted">{plan.course.info.description}</p>
              <p className="mt-0.5">
                Zdroje: {plural(plan.course.info.sources.length, WORDS.source)}
                {plan.subject.existingId && plan.course.newSources > 0 && <span className="text-muted"> (nové {plan.course.newSources})</span>}
              </p>
            </div>
          )}
          {plan.style && (
            <div className="mt-2 text-sm">
              <p>
                Styl učení: <span className="font-semibold">{LEARNING_STYLE_LABELS[plan.style.value]}</span>
                {!plan.style.apply && <span className="text-muted"> (předmět už styl má – nezmění se)</span>}
              </p>
              {plan.style.reason && <p className="mt-0.5 text-muted">{plan.style.reason}</p>}
            </div>
          )}
          {t.newLessons + t.updatedLessons + t.unchangedLessons > 0 && (
            <p className="mt-2 text-sm font-medium">
              Lekce: nové {t.newLessons} · aktualizované {t.updatedLessons} · beze změny {t.unchangedLessons}
            </p>
          )}
          <p className={`${t.newLessons + t.updatedLessons + t.unchangedLessons > 0 ? '' : 'mt-2 '}text-sm font-medium`}>
            Karty: nové {t.newCards} · aktualizované {t.updatedCards} · beze změny {t.unchangedCards}
          </p>
          {t.newNotes + t.updatedNotes + t.unchangedNotes > 0 && (
            <p className="text-sm font-medium">
              Poznámky: nové {t.newNotes} · aktualizované {t.updatedNotes} · beze změny {t.unchangedNotes}
            </p>
          )}
          {t.updatedNotes > 0 && (
            <p className="text-xs text-muted" data-testid="notes-previous">
              Původní znění aktualizovaných poznámek se uloží (přepínač „Původní znění“ ve skriptech).
              {lostHighlights !== undefined && lostHighlights > 0 && (
                <span className="font-medium text-warning" data-testid="lost-highlights">
                  {' '}
                  Zvýraznění, která nejspíš přestanou sedět: {lostHighlights} (nesmažou se, ukážou se v panelu „Zvýraznění, která už nesedí“).
                </span>
              )}
            </p>
          )}
          {t.newGallery + t.updatedGallery + t.unchangedGallery > 0 && (
            <p className="text-sm font-medium">
              Galerie: nové {t.newGallery} · aktualizované {t.updatedGallery} · beze změny {t.unchangedGallery}
            </p>
          )}
          {plan.map && (
            <p className="text-sm font-medium" data-testid="map-plan">
              Myšlenková mapa: {describeMapPlan(plan.map.counts)}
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
            {topic.lessons.map((l, j) => {
              const blocks = l.content.pages.reduce((n, p) => n + p.blocks.length, 0);
              return (
                <li key={`l${j}`} className="flex items-start gap-2 px-4 py-2 text-sm">
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${ACTION_STYLE[l.action]}`}>{ACTION_LABEL[l.action]}</span>
                  <span className="min-w-0 flex-1">
                    <span className="text-muted">Lekce:</span> <span className="font-medium">{l.content.title}</span>
                    <span className="block text-xs text-muted">
                      {plural(l.content.pages.length, WORDS.page)} · {plural(blocks, WORDS.block)} · {DIFFICULTY_LABELS[l.content.difficulty]}
                      {l.content.style && ` · styl ${LEARNING_STYLE_LABELS[l.content.style].toLowerCase()}`}
                      {l.prerequisiteKeys.length > 0 && ` · předpoklady: ${l.prerequisiteKeys.join(', ')}`}
                    </span>
                  </span>
                </li>
              );
            })}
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
                  <Markdown inline>{cardFront(c.content)}</Markdown>
                  <span className="ml-1 text-xs text-muted">
                    ({CARD_TYPE_LABELS[c.content.type]}
                    {c.lessonLink && `, lekce ${c.lessonLink.key}`})
                  </span>
                </span>
              </li>
            ))}
            {topic.cards.length + topic.notes.length + topic.lessons.length === 0 && (
              <li className="px-4 py-3 text-sm text-muted">Okruh je bez lekcí, karet a poznámek.</li>
            )}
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
