import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { db } from '../db/db';
import { useSubjectBook } from '../db/hooks';
import { setSubjectStyle } from '../db/repo/content';
import { PageFallback } from '../components/Layout';
import { BackLink } from '../components/BackLink';
import { EmptyState } from '../components/EmptyState';
import { ProgressBar } from '../components/ProgressBar';
import { StyleBadge } from '../components/book/bits';
import { LessonPath } from '../components/book/LessonPath';
import { LEARNING_STYLE_HINTS } from '../components/book/links';
import { ContinueButton } from '../components/book/ContinueButton';
import { BookViewToggle } from '../components/book/BookViewToggle';
import { buttonClass, cardClass, inputClass, labelClass } from '../components/styles';
import { toast } from '../store/toast';
import type { SubjectBook } from '../lib/lesson/book';
import { isCourse } from '../lib/course/kind';
import { formatMinutes } from '../lib/lesson/estimate';
import { LEARNING_STYLE_LABELS, type LearningStyle } from '../lib/model';
import { subjectColorStyle } from '../lib/palette';
import { plural, WORDS } from '../lib/plural';
import { percent } from '../lib/duration';
import NotFoundPage from './NotFoundPage';

const STYLES: LearningStyle[] = ['porozumeni', 'pamet', 'mix'];

/** Cesta učení předmětu (zadání v3, sekce 3.3). Lekce se nezamykají – aplikace jen doporučuje. */
export default function BookSubjectPage() {
  const { subjectId } = useParams();
  const book = useSubjectBook(subjectId);
  const [params] = useSearchParams();

  if (book === undefined) return <PageFallback />;
  if (book === null) return <NotFoundPage />;
  // Kurz má vlastní stránku (odkazy „Cesta učení“ ze čtečky a z okruhu vedou sem).
  if (isCourse(book.subject)) return <Navigate to={`/courses/${book.subject.id}`} replace />;
  // Zapamatovaná volba „Skripta“ (odkaz s ?view=lekce ji přebije – po přepnutí ještě nemusí být uložená).
  if (book.subject.bookView === 'script' && !params.has('view')) return <Navigate to={`/book/${book.subject.id}/skripta`} replace />;

  const { subject, entries } = book;

  return (
    <div className="subject-color" style={subjectColorStyle(subject.color)}>
      <BackLink to="/book" label="Učebnice" />
      <PathHeader book={book} />

      {entries.length === 0 ? (
        <EmptyState title="Tento předmět zatím nemá žádné lekce.">
          <p>Lekce přidáš importem balíčku s učebnicí, nebo si je napíšeš v editoru.</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <Link to={`/book/${subject.id}/new-lesson`} className={buttonClass('primary', 'md')}>
              <Plus size={18} aria-hidden="true" />
              Přidat lekci
            </Link>
            <Link to="/import/help?tab=ucebnice" className={buttonClass('secondary', 'md')}>
              Jak přidat lekce
            </Link>
          </div>
        </EmptyState>
      ) : (
        <LessonPath book={book} />
      )}
    </div>
  );
}

function PathHeader({ book }: { book: SubjectBook }) {
  const { subject, entries } = book;
  async function changeStyle(style: LearningStyle) {
    await setSubjectStyle(db, subject.id, style);
    toast(`Styl učení: ${LEARNING_STYLE_LABELS[style]}.`, 'success');
  }
  return (
    <header className={`${cardClass} mb-6 p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold tracking-tight">
            {subject.name}
            <StyleBadge style={book.style} />
          </h1>
          <BookViewToggle subjectId={subject.id} view="lessons" className="mt-2" />
          {entries.length > 0 && (
            <p className="mt-1 text-muted">
              {book.done} / {plural(entries.length, WORDS.lesson)} dokončeno
              {book.next && <> · zbývá asi {formatMinutes(book.remainingMinutes)}</>}
            </p>
          )}
        </div>
        <div className="w-full sm:w-64">
          <label htmlFor="path-style" className={labelClass}>
            Styl učení předmětu
          </label>
          <select id="path-style" className={inputClass} value={subject.style ?? 'mix'} onChange={(e) => void changeStyle(e.target.value as LearningStyle)}>
            {STYLES.map((s) => (
              <option key={s} value={s}>
                {LEARNING_STYLE_LABELS[s]}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-muted">{LEARNING_STYLE_HINTS[book.style]}</p>
        </div>
      </div>
      {entries.length > 0 && (
        <>
          <ProgressBar value={percent(book.done, entries.length)} label={`Postup cestou učení ${subject.name}`} className="mt-4" />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            {book.next ? (
              <ContinueButton book={book} size="lg" className="w-full sm:w-auto" />
            ) : (
              <p className="text-lg font-semibold">Cesta je dokončená 🎉</p>
            )}
            <Link to={`/book/${subject.id}/new-lesson`} className={buttonClass('secondary', 'md')}>
              <Plus size={18} aria-hidden="true" />
              Přidat lekci
            </Link>
          </div>
        </>
      )}
    </header>
  );
}
