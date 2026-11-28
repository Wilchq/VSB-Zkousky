import { Link } from 'react-router-dom';
import { CalendarClock } from 'lucide-react';
import type { SubjectOverview } from '../lib/overview';
import { examCountdown } from '../lib/format';
import { subjectColorStyle } from '../lib/palette';
import { plural, WORDS } from '../lib/plural';
import { ProgressBar } from './ProgressBar';

interface SubjectCardProps {
  overview: SubjectOverview;
  today: string;
  to: string;
  /** Doplňkový obsah vpravo dole (např. tlačítko „Učit se“). */
  footer?: React.ReactNode;
  /** Počet karet k opakování dnes (opakování + nové). */
  dueToday?: number;
}

export function SubjectCard({ overview, today, to, footer, dueToday }: SubjectCardProps) {
  const { subject, breakdown, readiness } = overview;
  const examPassed = subject.examDate ? subject.examDate < today : false;
  return (
    <article
      className="subject-color relative overflow-hidden rounded-2xl border border-border bg-surface transition-shadow hover:border-subject/50 hover:shadow-md"
      style={subjectColorStyle(subject.color)}
    >
      <div className="absolute inset-y-0 left-0 w-1.5 bg-subject" aria-hidden="true" />
      <div className="p-4 pl-6">
        <div className="flex items-start justify-between gap-3">
          <h2 className="min-w-0 text-lg font-bold">
            <Link to={to} className="after:absolute after:inset-0 hover:underline">
              {subject.name}
            </Link>
          </h2>
          <span className="shrink-0 text-2xl font-bold tabular-nums text-subject" aria-label={`Připravenost ${readiness} %`}>
            {readiness} %
          </span>
        </div>
        {subject.examDate && (
          <p className={`mt-0.5 flex items-center gap-1.5 text-sm ${examPassed ? 'text-muted' : 'font-medium'}`}>
            <CalendarClock size={16} aria-hidden="true" />
            {examCountdown(subject.examDate, today)}
          </p>
        )}
        <ProgressBar value={readiness} label={`Připravenost na ${subject.name}`} className="mt-3" />
        <p className="mt-2 text-sm text-muted">
          {breakdown.total === 0 ? (
            'Zatím žádné karty'
          ) : (
            <>
              {plural(breakdown.total, WORDS.card)} · nové {breakdown.new} · rozpracované {breakdown.learning} · naučené{' '}
              {breakdown.learned}
            </>
          )}
        </p>
        {(footer || dueToday !== undefined) && (
          <div className="relative z-10 mt-3 flex flex-wrap items-center justify-between gap-2">
            {dueToday !== undefined && (
              <p className={`text-sm font-semibold ${dueToday > 0 ? '' : 'text-muted'}`}>
                {dueToday > 0 ? `K opakování dnes: ${dueToday}` : 'Na dnešek hotovo ✓'}
              </p>
            )}
            {footer}
          </div>
        )}
      </div>
    </article>
  );
}
