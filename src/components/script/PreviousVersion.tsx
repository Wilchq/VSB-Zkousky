import { History } from 'lucide-react';
import { Markdown } from '../Markdown';
import type { Note } from '../../lib/model';

const DATE_FORMAT = new Intl.DateTimeFormat('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric' });

/** Přepínač „Původní znění“ u poznámky, která má uložené znění před přepracováním importem. */
export function PreviousToggle({ note, on, onToggle }: { note: Pick<Note, 'title'>; on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm hover:bg-surface-2 hover:text-text print:hidden ${on ? 'bg-surface-2 text-text' : 'text-muted'}`}
      aria-pressed={on}
      title="Původní znění před přepracováním"
      aria-label={`Původní znění poznámky ${note.title}`}
      onClick={onToggle}
    >
      <History size={14} aria-hidden="true" />
      <span className="hidden sm:inline">Původní znění</span>
    </button>
  );
}

/** Původní znění poznámky jen ke čtení (bez zvýraznění a zakrývání). */
export function PreviousContent({ note }: { note: Pick<Note, 'previousContent' | 'previousAt'> }) {
  return (
    <div className="mb-4 rounded-xl border border-dashed border-border bg-surface-2/60 p-4" data-testid="note-previous">
      <p className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">
        Původní znění{note.previousAt ? ` · do ${DATE_FORMAT.format(note.previousAt)}` : ''} · jen ke čtení
      </p>
      <Markdown className="text-[17px]">{note.previousContent ?? ''}</Markdown>
    </div>
  );
}
