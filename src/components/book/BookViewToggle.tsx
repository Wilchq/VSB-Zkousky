import { useNavigate } from 'react-router-dom';
import { BookOpenText, Network, Route } from 'lucide-react';
import { db } from '../../db/db';
import { setSubjectBookView } from '../../db/repo/content';
import type { BookView } from '../../lib/model';

type ToggleView = BookView | 'map';

const OPTIONS: { view: ToggleView; label: string; hint: string; icon: typeof Route }[] = [
  { view: 'lessons', label: 'Lekce', hint: 'Cesta učení po lekcích', icon: Route },
  { view: 'script', label: 'Skripta', hint: 'Všechny poznámky předmětu jako jeden souvislý text', icon: BookOpenText },
  { view: 'map', label: 'Mapa', hint: 'Myšlenková mapa – co kam patří a jak co navazuje', icon: Network },
];

/** Přepínač „Lekce | Skripta | Mapa“ v Učebnici; volbu lekce / skripta si předmět pamatuje. */
export function BookViewToggle({ subjectId, view, className = '' }: { subjectId: string; view: ToggleView; className?: string }) {
  const navigate = useNavigate();
  async function choose(next: ToggleView) {
    if (next === view) return;
    if (next === 'map') {
      navigate(`/book/${subjectId}/mapa`);
      return;
    }
    await setSubjectBookView(db, subjectId, next);
    navigate(next === 'script' ? `/book/${subjectId}/skripta` : `/book/${subjectId}?view=lekce`);
  }
  return (
    <div role="group" aria-label="Zobrazení předmětu" className={`inline-flex rounded-xl border border-border bg-surface-2 p-1 print:hidden ${className}`}>
      {OPTIONS.map(({ view: v, label, hint, icon: Icon }) => (
        <button
          key={v}
          type="button"
          title={hint}
          aria-pressed={v === view}
          onClick={() => void choose(v)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
            v === view ? 'bg-surface text-text shadow-sm' : 'text-muted hover:text-text'
          }`}
        >
          <Icon size={16} aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}
