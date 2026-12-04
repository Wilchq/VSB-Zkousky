import { lazy, Suspense, useMemo, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { lostHighlights } from '../../lib/highlights';
import type { Highlight } from '../../lib/model';
import { plural, WORDS } from '../../lib/plural';

// Lišta výběru, nabídka zvýraznění a panel „už nesedí“ se načítají líně.
const HighlightOverlay = lazy(() => import('./HighlightOverlay'));
const LostHighlightsPanel = lazy(() => import('./LostHighlightsPanel'));

/** Ovládání zvýrazňování pro stránku (skripta, čtení okruhu) a upozornění na zvýraznění, která už nesedí. */
export function HighlightTools({
  highlights,
  noteTitle,
  cardLink,
}: {
  highlights: readonly Highlight[];
  noteTitle: (noteId: string) => string;
  /** Odkaz na editor nové karty předvyplněné ze zvýraznění („Udělat kartu“). */
  cardLink?: (highlight: Highlight) => string | null;
}) {
  const lost = useMemo(() => lostHighlights(highlights), [highlights]);
  const [panel, setPanel] = useState(false);
  return (
    <>
      <Suspense fallback={null}>
        <HighlightOverlay cardLink={cardLink} />
        {panel && <LostHighlightsPanel highlights={lost} noteTitle={noteTitle} onClose={() => setPanel(false)} />}
      </Suspense>
      {lost.length > 0 && (
        <button
          type="button"
          className="mb-6 flex w-full items-center gap-2 rounded-xl border border-warning/50 bg-surface px-3 py-2 text-left text-sm hover:bg-surface-2 print:hidden"
          onClick={() => setPanel(true)}
        >
          <TriangleAlert size={16} className="shrink-0 text-warning" aria-hidden="true" />
          <span>
            {plural(lost.length, WORDS.highlight)} už nesedí – text se po úpravě poznámky nenašel. <span className="underline">Zobrazit</span>
          </span>
        </button>
      )}
    </>
  );
}
