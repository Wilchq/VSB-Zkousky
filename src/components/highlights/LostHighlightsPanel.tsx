import { EyeOff, Trash2 } from 'lucide-react';
import { db } from '../../db/db';
import { ignoreLostHighlight } from '../../db/repo/highlights';
import { highlightColorInfo, quoteWithContext } from '../../lib/highlights';
import type { Highlight } from '../../lib/model';
import { currentTime } from '../clock';
import { Modal } from '../Modal';
import { buttonClass } from '../styles';
import { removeHighlight } from './actions';

/** Zvýraznění, jejichž text se po úpravě poznámky už nenašel – nic se nemaže samo, rozhodne uživatel. */
export default function LostHighlightsPanel({
  highlights,
  noteTitle,
  onClose,
}: {
  highlights: readonly Highlight[];
  noteTitle: (noteId: string) => string;
  onClose: () => void;
}) {
  return (
    <Modal open title="Zvýraznění, která už nesedí" onClose={onClose} wide>
      <p className="mb-4 text-sm text-muted">
        Text těchto zvýraznění se po úpravě poznámky nenašel. Zvýraznění zůstávají uložená – když se text do poznámky vrátí, znovu se
        ukážou. Můžeš je smazat, nebo skrýt z tohoto seznamu.
      </p>
      {highlights.length === 0 ? (
        <p>Všechna zvýraznění sedí.</p>
      ) : (
        <ul className="space-y-3">
          {highlights.map((h) => {
            const q = quoteWithContext(h);
            return (
              <li key={h.id} className="rounded-xl border border-border p-3">
                <p className="mb-1 flex items-center gap-2 text-xs text-muted">
                  <span aria-hidden="true" className={`hl-swatch hl-swatch-${h.color} inline-block h-3 w-3 rounded-full`} />
                  {highlightColorInfo(h.color).meaning} · {noteTitle(h.noteId)}
                </p>
                <blockquote className="text-sm">
                  <span className="text-muted">{q.before}</span>
                  <mark className={`hl-swatch-${h.color} rounded-sm px-0.5 text-text`}>{q.quote}</mark>
                  <span className="text-muted">{q.after}</span>
                </blockquote>
                {h.comment && <p className="mt-1 text-sm text-muted">Poznámka: {h.comment}</p>}
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" className={buttonClass('secondary', 'sm')} onClick={() => void removeHighlight(h.id)}>
                    <Trash2 size={14} aria-hidden="true" />
                    Smazat
                  </button>
                  <button type="button" className={buttonClass('ghost', 'sm')} onClick={() => void ignoreLostHighlight(db, h.id, currentTime())}>
                    <EyeOff size={14} aria-hidden="true" />
                    Ignorovat
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
