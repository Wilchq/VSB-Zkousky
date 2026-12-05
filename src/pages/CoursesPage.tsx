import { Link } from 'react-router-dom';
import { ClipboardPaste, Compass, Plus } from 'lucide-react';
import { useCourseBooks } from '../db/hooks';
import { PageFallback } from '../components/Layout';
import { PageHeader } from '../components/PageHeader';
import { ProgressBar } from '../components/ProgressBar';
import { ContinueButton } from '../components/book/ContinueButton';
import { usePasteToImport } from '../components/course/usePasteToImport';
import { buttonClass, cardClass } from '../components/styles';
import type { SubjectBook } from '../lib/lesson/book';
import { formatMinutes } from '../lib/lesson/estimate';
import { subjectColorStyle } from '../lib/palette';
import { plural, WORDS } from '../lib/plural';
import { percent } from '../lib/duration';

const STEPS: [string, string][] = [
  ['Popiš, co se chceš naučit', 'Vyplň krátký formulář – téma, proč, co už umíš a kolik času tomu dáš. Aplikace z něj složí prompt.'],
  ['Pošli prompt Claudovi', 'Se zapnutým vyhledáváním na webu najde kvalitní zdroje a navrhne 2–3 varianty kurzu. Vybereš si jednu.'],
  ['Vlož JSON sem', 'Zkopíruj JSON z odpovědi a stiskni Ctrl+V kdekoli na této stránce. Po kontrole náhledu je kurz tu.'],
];

/** Přehled kurzů vlastních témat (mřížka, pokračování, nový kurz). */
export default function CoursesPage() {
  const books = useCourseBooks();
  usePasteToImport();
  if (!books) return <PageFallback />;

  return (
    <>
      <PageHeader
        title="Kurzy"
        description="Vlastní témata, která se chceš naučit – kurz ti postaví Claude z ověřených zdrojů na webu."
        actions={
          <Link to="/courses/new" className={buttonClass('primary', 'lg')}>
            <Plus size={20} aria-hidden="true" />
            Nový kurz
          </Link>
        }
      />

      {books.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-border bg-surface px-6 py-8" aria-labelledby="courses-empty">
          <div className="text-center">
            <Compass size={36} className="mx-auto text-accent" aria-hidden="true" />
            <h2 id="courses-empty" className="mt-2 text-lg font-semibold">
              Zatím tu není žádný kurz.
            </h2>
            <p className="mt-1 text-muted">Kurz vznikne ve třech krocích:</p>
          </div>
          <ol className="mx-auto mt-5 grid max-w-4xl gap-3 md:grid-cols-3">
            {STEPS.map(([title, text], i) => (
              <li key={title} className={`${cardClass} p-4`}>
                <span className="grid size-8 place-items-center rounded-full bg-accent font-bold text-accent-contrast" aria-hidden="true">
                  {i + 1}
                </span>
                <p className="mt-2 font-semibold">{title}</p>
                <p className="text-sm text-muted">{text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex justify-center">
            <Link to="/courses/new" className={buttonClass('primary', 'lg')}>
              <Plus size={20} aria-hidden="true" />
              Nový kurz
            </Link>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {books.map((book) => (
            <CourseTile key={book.subject.id} book={book} />
          ))}
        </div>
      )}

      <p className="mt-6 flex items-center gap-2 text-sm text-muted">
        <ClipboardPaste size={16} aria-hidden="true" className="shrink-0" />
        JSON kurzu od Clauda vložíš klávesami Ctrl+V kdekoli na této stránce (nebo na stránce Import).
      </p>
    </>
  );
}

function CourseTile({ book }: { book: SubjectBook }) {
  const { subject, entries } = book;
  const total = entries.length;
  const modules = new Set(entries.map((e) => e.lesson.topicId)).size;
  return (
    <article
      className="subject-color relative flex flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-shadow hover:border-subject/50 hover:shadow-md"
      style={subjectColorStyle(subject.color)}
    >
      <div className="absolute inset-y-0 left-0 w-1.5 bg-subject" aria-hidden="true" />
      <div className="flex flex-1 flex-col p-4 pl-6">
        <h2 className="text-lg font-bold">
          <Link to={`/courses/${subject.id}`} className="hover:underline">
            {subject.name}
          </Link>
        </h2>
        {subject.course?.variant && <p className="text-sm text-muted">Varianta: {subject.course.variant}</p>}
        <p className="mt-2 text-sm">
          {plural(modules, WORDS.module)} · {plural(total, WORDS.lesson)}
        </p>
        {total > 0 && (
          <>
            <p className="mt-1 text-sm">
              Dokončeno {book.done} z {total}
              {book.next && <span className="text-muted"> · zbývá asi {formatMinutes(book.remainingMinutes)}</span>}
            </p>
            <ProgressBar value={percent(book.done, total)} label={`Postup kurzem ${subject.name}`} className="mt-2" />
          </>
        )}
        <div className="mt-4 flex flex-1 items-end">
          {book.next ? (
            <ContinueButton book={book} className="w-full" />
          ) : (
            <Link to={`/courses/${subject.id}`} className={buttonClass('secondary', 'md', 'w-full')}>
              {total > 0 ? 'Kurz je dokončený 🎉' : 'Otevřít kurz'}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
