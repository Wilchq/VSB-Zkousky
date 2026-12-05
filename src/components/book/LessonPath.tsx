import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, BookOpen, Clock, Layers, Pencil } from 'lucide-react';
import { db } from '../../db/db';
import { moveLesson } from '../../db/repo/lessons';
import { Markdown } from '../Markdown';
import { SourceText } from '../SourceText';
import { buttonClass, cardClass } from '../styles';
import { DifficultyDots, LessonStatusLabel, StyleBadge } from './bits';
import { lessonUrl } from './links';
import { ReleaseCardsButton } from './ReleaseCardsButton';
import { scorePercent } from '../../lib/lesson/blocks';
import type { BookEntry, SubjectBook } from '../../lib/lesson/book';
import { plural, WORDS } from '../../lib/plural';

/**
 * Cesta učení: lekce po okruzích (u kurzu po modulech) a detail vybrané lekce vedle.
 * Sdílí ji Učebnice předmětu i detail kurzu.
 */
export function LessonPath({ book, groupLabel = 'Okruh' }: { book: SubjectBook; groupLabel?: string }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { entries } = book;
  const selected = entries.find((e) => e.lesson.id === selectedId) ?? book.next?.lesson ?? entries[0];
  const groups: { topicId: string; name: string; entries: BookEntry[] }[] = [];
  for (const e of entries) {
    const last = groups[groups.length - 1];
    if (last && last.topicId === e.lesson.topicId) last.entries.push(e);
    else groups.push({ topicId: e.lesson.topicId, name: e.topic?.name ?? `Bez ${groupLabel === 'Modul' ? 'modulu' : 'okruhu'}`, entries: [e] });
  }
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <ol className="space-y-6" aria-label="Cesta učení">
        {groups.map((g, gi) => (
          <li key={`${g.topicId}-${gi}`}>
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-muted uppercase">{g.name}</h2>
            <ol className="space-y-2">
              {g.entries.map((e, i) => (
                <LessonRow
                  key={e.lesson.id}
                  entry={e}
                  book={book}
                  selected={selected?.lesson.id === e.lesson.id}
                  onSelect={() => setSelectedId(e.lesson.id)}
                  first={i === 0}
                  last={i === g.entries.length - 1}
                />
              ))}
            </ol>
          </li>
        ))}
      </ol>
      {selected && (
        <aside className="hidden xl:block" aria-label="Detail lekce">
          <div className="sticky top-6">
            <LessonDetail entry={selected} book={book} />
          </div>
        </aside>
      )}
    </div>
  );
}

function LessonRow({
  entry,
  book,
  selected,
  onSelect,
  first,
  last,
}: {
  entry: BookEntry;
  book: SubjectBook;
  selected: boolean;
  onSelect: () => void;
  first: boolean;
  last: boolean;
}) {
  const { lesson } = entry;
  const tool = buttonClass('ghost', 'sm', 'px-2');
  return (
    <li
      className={`${cardClass} relative p-4 transition-colors hover:border-subject/50 ${selected ? 'xl:border-subject xl:ring-1 xl:ring-subject' : ''}`}
      onFocus={onSelect}
      onMouseEnter={onSelect}
    >
      <div className="flex items-start gap-3">
        <span
          className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold tabular-nums ${entry.status === 'done' ? 'bg-subject text-white' : 'bg-surface-2'}`}
          aria-hidden="true"
        >
          {entry.number}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">
            <Link to={lessonUrl(book.subject.id, lesson.id)} className="after:absolute after:inset-0 hover:underline">
              <span className="sr-only">Lekce {entry.number}: </span>
              {lesson.title}
            </Link>
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <LessonStatusLabel status={entry.status} />
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <Clock size={13} aria-hidden="true" />
              {entry.minutes} min
            </span>
            <DifficultyDots value={lesson.difficulty} />
            {entry.style !== book.style && <StyleBadge style={entry.style} />}
            {entry.score !== null && <span className="text-xs text-muted">skóre {scorePercent(entry.score)} %</span>}
            {entry.cards > 0 && (
              <span className="text-xs text-muted">
                {plural(entry.cards, WORDS.card)} k lekci{entry.progress?.cardsReleasedAt !== undefined ? ' · v opakování' : ' · zatím mimo opakování'}
              </span>
            )}
          </p>
          {lesson.reason && (
            <div className="mt-1.5 text-sm text-muted">
              <Markdown inline>{lesson.reason}</Markdown>
            </div>
          )}
          {entry.missing.length > 0 && entry.status !== 'done' && (
            <p className="relative z-10 mt-1.5 text-sm">
              <span className="text-warning">Doporučuju nejdřív: </span>
              {entry.missing.map((m, i) => (
                <span key={m.id}>
                  {i > 0 && ', '}
                  <Link to={lessonUrl(book.subject.id, m.id)} className="font-medium hover:underline">
                    {m.title}
                  </Link>
                </span>
              ))}
            </p>
          )}
        </div>
        <div className="relative z-10 flex shrink-0 items-center">
          <button type="button" className={tool} disabled={first} onClick={() => void moveLesson(db, lesson.id, -1)} title={`Posunout lekci ${lesson.title} výš`} aria-label={`Posunout lekci ${lesson.title} výš`}>
            <ArrowUp size={16} aria-hidden="true" />
          </button>
          <button type="button" className={tool} disabled={last} onClick={() => void moveLesson(db, lesson.id, 1)} title={`Posunout lekci ${lesson.title} níž`} aria-label={`Posunout lekci ${lesson.title} níž`}>
            <ArrowDown size={16} aria-hidden="true" />
          </button>
          <Link to={`/book/${book.subject.id}/lessons/${lesson.id}/edit`} className={tool} title={`Upravit lekci ${lesson.title}`} aria-label={`Upravit lekci ${lesson.title}`}>
            <Pencil size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </li>
  );
}

function LessonDetail({ entry, book }: { entry: BookEntry; book: SubjectBook }) {
  const { lesson } = entry;
  const title = (id: string) => book.entries.find((e) => e.lesson.id === id)?.lesson;
  const links = (ids: string[]) =>
    ids
      .map(title)
      .filter((l) => !!l)
      .map((l, i) => (
        <span key={l.id}>
          {i > 0 && ', '}
          <Link to={lessonUrl(book.subject.id, l.id)} className="font-medium hover:underline">
            {l.title}
          </Link>
        </span>
      ));
  return (
    <div className={`${cardClass} p-5`}>
      <p className="text-xs font-semibold text-muted uppercase">Lekce {entry.number}</p>
      <h2 className="mt-0.5 text-lg font-bold">{lesson.title}</h2>
      <p className="mt-2 text-sm font-semibold">Po této lekci budeš umět:</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
        {lesson.goals.map((g, i) => (
          <li key={i}>
            <Markdown inline>{g}</Markdown>
          </li>
        ))}
      </ul>
      {lesson.prerequisites.length > 0 && <p className="mt-3 text-sm">Potřebuješ: {links(lesson.prerequisites)}</p>}
      {lesson.followUps.length > 0 && <p className="mt-1 text-sm">Navazuje: {links(lesson.followUps)}</p>}
      <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">
        <span className="inline-flex items-center gap-1">
          <Layers size={14} aria-hidden="true" />
          {plural(lesson.pages.length, WORDS.page)}
        </span>
        <span>{plural(entry.cards, WORDS.card)} k lekci</span>
        {entry.score !== null && <span>skóre {scorePercent(entry.score)} %</span>}
        {lesson.source && <span>Zdroj: <SourceText source={lesson.source} /></span>}
      </p>
      <ReleaseCardsButton lesson={lesson} cards={entry.cards} released={entry.progress?.cardsReleasedAt !== undefined} className="mt-3 w-full" />
      <Link to={lessonUrl(book.subject.id, lesson.id)} className={buttonClass('primary', 'md', 'mt-4 w-full')}>
        <BookOpen size={18} aria-hidden="true" />
        {entry.status === 'reading' ? 'Pokračovat ve čtení' : entry.status === 'done' ? 'Číst znovu' : 'Číst'}
      </Link>
      <Link to={`/book/${book.subject.id}/lessons/${lesson.id}/edit`} className={buttonClass('ghost', 'sm', 'mt-2 w-full')}>
        <Pencil size={16} aria-hidden="true" />
        Upravit lekci
      </Link>
    </div>
  );
}
