import { memo } from 'react';
import { MessageSquare } from 'lucide-react';
import { highlightColorInfo, quoteWithContext } from '../../lib/highlights';
import type { Highlight, Note } from '../../lib/model';
import type { ScriptChapter } from '../../lib/script';
import { EmptyState } from '../EmptyState';

interface Group {
  heading: string;
  items: Highlight[];
}

/** Zvýraznění poznámky seskupená podle sekce (v pořadí podle pozice v textu). */
function groupByHeading(items: readonly Highlight[]): Group[] {
  const sorted = [...items].sort((a, b) => a.start - b.start);
  const groups: Group[] = [];
  for (const h of sorted) {
    const heading = h.heading ?? '';
    const last = groups[groups.length - 1];
    if (last && last.heading === heading) last.items.push(h);
    else groups.push({ heading, items: [h] });
  }
  return groups;
}

/**
 * Filtr „Jen zvýrazněné“: úryvky s kontextem a nadpisem sekce v pořadí skript; klik skočí na místo v textu.
 */
export const HighlightedList = memo(function HighlightedList({
  chapters,
  highlights,
  onJump,
}: {
  chapters: ScriptChapter<Note>[];
  highlights: readonly Highlight[];
  onJump: (noteId: string, highlightId: string) => void;
}) {
  const byNote = new Map<string, Highlight[]>();
  for (const h of highlights) if (!h.lost) byNote.set(h.noteId, [...(byNote.get(h.noteId) ?? []), h]);
  const visible = chapters.filter((ch) => ch.sections.some((s) => byNote.has(s.note.id)));
  if (visible.length === 0) {
    return (
      <EmptyState title="Zatím tu nic není zvýrazněné.">
        <p>Označ ve skriptech text myší (na mobilu dlouhým stiskem) a vyber barvu – zvýraznění se tu sejdou na jednom místě.</p>
      </EmptyState>
    );
  }
  return (
    <div className="space-y-10">
      {visible.map((ch) => (
        <section key={ch.topic.id} aria-label={ch.topic.name}>
          <h2 className="mb-4 border-b-2 border-subject pb-2 text-2xl font-bold tracking-tight">{ch.topic.name}</h2>
          {ch.sections
            .filter((s) => byNote.has(s.note.id))
            .map((s) => (
              <div key={s.note.id} className="mb-6">
                <h3 className="mb-2 text-lg font-bold">{s.note.title}</h3>
                {groupByHeading(byNote.get(s.note.id) ?? []).map((g, gi) => (
                  <div key={`${g.heading}-${gi}`} className="mb-3">
                    {g.heading && <p className="mb-1 text-sm font-semibold text-muted">{g.heading}</p>}
                    <ul className="space-y-2">
                      {g.items.map((h) => {
                        const q = quoteWithContext(h, 60);
                        return (
                          <li key={h.id}>
                            <button
                              type="button"
                              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-left hover:bg-surface-2"
                              title="Přejít na místo ve skriptech"
                              onClick={() => onJump(h.noteId, h.id)}
                            >
                              <span className="sr-only">{highlightColorInfo(h.color).meaning}: </span>
                              <span className="text-muted">{q.before}</span>
                              <mark className={`hl-swatch-${h.color} rounded-sm px-0.5 text-text print:underline`}>{q.quote}</mark>
                              <span className="text-muted">{q.after}</span>
                              {h.comment && (
                                <span className="mt-1 flex items-start gap-1.5 text-sm text-muted">
                                  <MessageSquare size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                                  {h.comment}
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            ))}
        </section>
      ))}
    </div>
  );
});
