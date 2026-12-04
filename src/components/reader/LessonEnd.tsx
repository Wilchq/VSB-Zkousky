import { Link } from 'react-router-dom';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import { db } from '../../db/db';
import type { LessonView } from '../../db/hooks';
import { setLessonCompleted } from '../../db/repo/lessons';
import type { LearningStyle } from '../../lib/model';
import { orderPath, recommendNext } from '../../lib/lesson/path';
import { formatDuration } from '../../lib/duration';
import { plural, WORDS } from '../../lib/plural';
import { toast } from '../../store/toast';
import { currentTime } from '../clock';
import { Markdown } from '../Markdown';
import { buttonClass } from '../styles';
import { lessonUrl } from '../book/links';

/** Stránka „Konec lekce“: shrnutí, dokončení lekce a další doporučená lekce (zadání v3, sekce 5.6). */
export function LessonEnd({ view, style, cardCount }: { view: LessonView; style: LearningStyle; cardCount: number }) {
  const { lesson, subject, progress } = view;
  const done = progress?.completedAt !== undefined;
  const path = orderPath(view.subjectLessons, new Map(view.subjectTopics.map((t) => [t.id, t.order])));
  // Další lekce, jako by tahle už byla hotová.
  const assumed = new Map(view.subjectProgress);
  assumed.set(lesson.id, { ...(progress ?? { lessonId: lesson.id, subjectId: subject.id, startedAt: 0, lastOpenedAt: 0, readingMs: 0 }), completedAt: 1 });
  const next = recommendNext(path, assumed);

  async function complete(value: boolean) {
    await setLessonCompleted(db, lesson, value, currentTime());
    toast(value ? 'Lekce je dokončená.' : 'Lekce je zase nedokončená.', 'success');
  }

  return (
    <div className="space-y-6">
      {done ? (
        <p className="flex items-center gap-2 text-xl font-bold text-success" role="status">
          <CheckCircle2 size={26} aria-hidden="true" />
          Lekce dokončena
        </p>
      ) : (
        <p>Jsi na konci lekce. Projdi si ještě jednou, co teď umíš:</p>
      )}

      <ul className="list-disc space-y-1 pl-5">
        {lesson.goals.map((g, i) => (
          <li key={i}>
            <Markdown inline>{g}</Markdown>
          </li>
        ))}
      </ul>

      <p className="font-sans text-base text-muted">
        Čas čtení: {formatDuration(progress?.readingMs ?? 0)}
        {cardCount > 0 && <> · k lekci patří {plural(cardCount, WORDS.card)}</>}
      </p>
      {style === 'pamet' && cardCount > 0 && <p className="font-sans text-base">U tohoto předmětu je hlavní práce v opakování karet.</p>}

      <div className="flex flex-wrap gap-3 font-sans">
        {!done ? (
          <button type="button" className={buttonClass('primary', 'lg')} onClick={() => void complete(true)}>
            <CheckCircle2 size={20} aria-hidden="true" />
            Dokončit lekci
          </button>
        ) : (
          <button type="button" className={buttonClass('ghost', 'md')} onClick={() => void complete(false)}>
            <RotateCcw size={18} aria-hidden="true" />
            Označit jako nedokončené
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-3 border-t border-border pt-6 font-sans">
        {next && next.lesson.id !== lesson.id && (
          <Link to={lessonUrl(subject.id, next.lesson.id)} className={buttonClass(done ? 'primary' : 'secondary', 'md')}>
            Další lekce: {next.lesson.title}
          </Link>
        )}
        <Link to={`/book/${subject.id}`} className={buttonClass('secondary', 'md')}>
          Zpět na cestu učení
        </Link>
      </div>
    </div>
  );
}
