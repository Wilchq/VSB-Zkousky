import { Link } from 'react-router-dom';
import { Clock } from 'lucide-react';
import type { BookEntry } from '../../lib/lesson/book';
import { cardClass } from '../styles';
import { DifficultyDots, LessonStatusLabel } from './bits';
import { lessonUrl } from './links';

/** Lekce okruhu (záložka Lekce v okruhu) s odkazy do čtečky. */
export function TopicLessons({ entries, subjectId }: { entries: BookEntry[]; subjectId: string }) {
  return (
    <div>
      <ol className="space-y-2">
        {entries.map((e) => (
          <li key={e.lesson.id} className={`${cardClass} relative flex items-start gap-3 p-4 hover:border-subject/50`}>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-2 text-sm font-bold tabular-nums" aria-hidden="true">
              {e.number}
            </span>
            <div className="min-w-0 flex-1">
              <Link to={lessonUrl(subjectId, e.lesson.id)} className="font-semibold after:absolute after:inset-0 hover:underline">
                {e.lesson.title}
              </Link>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                <LessonStatusLabel status={e.status} />
                <span className="inline-flex items-center gap-1 text-xs text-muted">
                  <Clock size={13} aria-hidden="true" />
                  {e.minutes} min
                </span>
                <DifficultyDots value={e.lesson.difficulty} />
              </p>
            </div>
          </li>
        ))}
      </ol>
      <Link to={`/book/${subjectId}`} className="mt-3 inline-block text-sm font-medium text-accent hover:underline">
        Celá cesta učení předmětu
      </Link>
    </div>
  );
}
