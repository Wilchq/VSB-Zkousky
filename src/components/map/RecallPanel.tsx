import { Link } from 'react-router-dom';
import { BookOpen, Check, RotateCcw, X } from 'lucide-react';
import type { GraphNode } from '../../lib/map/graph';
import { buttonClass } from '../styles';

/** „Vybav si“: názvy uzlů větve jsou skryté, klik odkryje, pak sebehodnocení Vím / Nevím. */
export function RecallPanel({
  rootTitle,
  total,
  rated,
  known,
  current,
  currentRating,
  explainUrl,
  score,
  previousScore,
  onRate,
  onRestart,
  onExit,
}: {
  rootTitle: string;
  total: number;
  rated: number;
  known: number;
  /** Právě odkrytý uzel. */
  current: GraphNode | null;
  currentRating: 'know' | 'dont' | undefined;
  explainUrl: string | null;
  /** Skóre po ohodnocení všech uzlů (0–100), jinak null. */
  score: number | null;
  previousScore: number | null;
  onRate: (known: boolean) => void;
  onRestart: () => void;
  onExit: () => void;
}) {
  return (
    <aside aria-label="Vybav si" className="rounded-2xl border border-border bg-surface p-4 shadow-lg">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold tracking-wide text-muted uppercase">Vybav si</p>
          <h2 className="text-lg font-bold">{rootTitle}</h2>
        </div>
        <button type="button" title="Ukončit cvičení" aria-label="Ukončit cvičení" onClick={onExit} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-text">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <p className="mt-1 text-sm text-muted" aria-live="polite">
        Ohodnoceno {rated} z {total} · vím {known}
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
        <div className="h-full bg-accent transition-[width]" style={{ width: `${total ? (rated / total) * 100 : 0}%` }} />
      </div>
      {score !== null ? (
        <>
          <p className="mt-3 text-3xl font-bold" data-testid="recall-score">
            {score} %
          </p>
          {previousScore !== null && <p className="text-sm text-muted">Minule: {previousScore} %</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={buttonClass('primary', 'sm')} onClick={onRestart}>
              <RotateCcw size={15} aria-hidden="true" /> Znovu
            </button>
            <button type="button" className={buttonClass('secondary', 'sm')} onClick={onExit}>
              Zpět na mapu
            </button>
          </div>
        </>
      ) : current ? (
        <div className="mt-3">
          <p className="font-semibold">{current.title}</p>
          {current.description && <p className="mt-1 text-sm leading-relaxed">{current.description}</p>}
          {currentRating === undefined ? (
            <>
              <p className="mt-3 text-sm text-muted">Věděl/a jsi, co tu je?</p>
              <div className="mt-1 flex gap-2">
                <button type="button" className={buttonClass('primary', 'sm')} onClick={() => onRate(true)}>
                  <Check size={16} aria-hidden="true" /> Vím
                </button>
                <button type="button" className={buttonClass('secondary', 'sm')} onClick={() => onRate(false)}>
                  Nevím
                </button>
              </div>
            </>
          ) : (
            <p className="mt-3 text-sm text-muted">{currentRating === 'know' ? 'Ohodnoceno: vím.' : 'Ohodnoceno: nevím.'}</p>
          )}
          {currentRating === 'dont' && explainUrl && (
            <Link to={explainUrl} className={buttonClass('secondary', 'sm', 'mt-2')}>
              <BookOpen size={16} aria-hidden="true" /> Otevřít výklad
            </Link>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm">Vybav si, co je pod otazníky, a pak uzel odkryj kliknutím.</p>
      )}
    </aside>
  );
}
