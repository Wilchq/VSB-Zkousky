import { Link } from 'react-router-dom';
import { BookOpenText, CircleHelp, Upload } from 'lucide-react';
import { useBooks } from '../db/hooks';
import { PageFallback } from '../components/Layout';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { ProgressBar } from '../components/ProgressBar';
import { StyleBadge } from '../components/book/bits';
import { ContinueButton } from '../components/book/ContinueButton';
import { buttonClass, cardClass } from '../components/styles';
import { formatMinutes } from '../lib/lesson/estimate';
import { subjectColorStyle } from '../lib/palette';
import { plural, WORDS } from '../lib/plural';
import { percent } from '../lib/duration';

/** Přehled Učebnice: předměty s lekcemi a jejich postup (zadání v3, sekce 3.2). */
export default function BookPage() {
  const books = useBooks();
  if (!books) return <PageFallback />;
  const withLessons = books.filter((b) => b.entries.length > 0);
  const without = books.filter((b) => b.entries.length === 0);

  return (
    <>
      <PageHeader title="Učebnice" description="Výklad ke čtení po lekcích, nebo celý předmět jako skripta – nejdřív pochopit, pak opakovat." />
      {withLessons.length === 0 ? (
        <EmptyState title="Zatím tu nejsou žádné lekce.">
          <p>Lekce přidáš importem balíčku s učebnicí.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link to="/import" className={buttonClass('primary')}>
              <Upload size={18} aria-hidden="true" />
              Import
            </Link>
            <Link to="/import/help" className={buttonClass('secondary')}>
              <CircleHelp size={18} aria-hidden="true" />
              Nápověda
            </Link>
          </div>
        </EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {withLessons.map((book) => {
            const total = book.entries.length;
            return (
              <article
                key={book.subject.id}
                className="subject-color relative flex flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-shadow hover:border-subject/50 hover:shadow-md"
                style={subjectColorStyle(book.subject.color)}
              >
                <div className="absolute inset-y-0 left-0 w-1.5 bg-subject" aria-hidden="true" />
                <div className="flex flex-1 flex-col p-4 pl-6">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="min-w-0 text-lg font-bold">
                      <Link to={`/book/${book.subject.id}`} className="hover:underline">
                        {book.subject.name}
                      </Link>
                    </h2>
                    <StyleBadge style={book.style} className="shrink-0" />
                  </div>
                  <p className="mt-1 text-sm">
                    Dokončeno {book.done} z {plural(total, WORDS.lesson)}
                    {book.next && <span className="text-muted"> · zbývá asi {formatMinutes(book.remainingMinutes)}</span>}
                  </p>
                  <ProgressBar value={percent(book.done, total)} label={`Postup učebnicí ${book.subject.name}`} className="mt-2" />
                  <div className="mt-4 flex flex-1 items-end">
                    {book.next ? (
                      <ContinueButton book={book} className="w-full" />
                    ) : (
                      <Link to={`/book/${book.subject.id}`} className={buttonClass('secondary', 'md', 'w-full')}>
                        Cesta je dokončená 🎉
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {without.length > 0 && (
        <section className={`${cardClass} mt-8 p-4`} aria-labelledby="without-title">
          <h2 id="without-title" className="font-bold">
            Předměty bez lekcí
          </h2>
          <p className="mt-1 text-sm text-muted">Jejich poznámky si můžeš přečíst jako skripta – celý předmět jako jeden souvislý text.</p>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {without.map((b) => (
              <li key={b.subject.id}>
                <Link to={`/book/${b.subject.id}/skripta`} className="inline-flex items-center gap-1 font-medium hover:underline">
                  <BookOpenText size={14} aria-hidden="true" />
                  {b.subject.name}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
            <Link to="/import/help?tab=ucebnice" className="text-accent hover:underline">
              Jak přidat lekce
            </Link>
            <Link to="/import/help?tab=skripta" className="text-accent hover:underline">
              Prompt „Skripta z prezentace“
            </Link>
          </div>
        </section>
      )}
    </>
  );
}
