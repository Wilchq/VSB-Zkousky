import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, BookOpenText, CalendarClock, ClipboardCheck, GraduationCap, ListChecks, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { BackLink } from '../components/BackLink';
import { EmptyState } from '../components/EmptyState';
import { PageFallback } from '../components/Layout';
import { ProgressBar } from '../components/ProgressBar';
import { SubjectFormDialog } from '../components/SubjectFormDialog';
import { TextPromptDialog } from '../components/TextPromptDialog';
import { buttonClass, cardClass } from '../components/styles';
import { db } from '../db/db';
import { useExamAttempts, useSubject, useSubjectBook, useSubjectOverviews, useTopicCounts, useTopics } from '../db/hooks';
import { ContinueButton } from '../components/book/ContinueButton';
import { StyleBadge } from '../components/book/bits';
import { countSubjectContent, createTopic, deleteSubject, moveTopic } from '../db/repo/content';
import { examCountdown, formatDateTime, formatDay } from '../lib/format';
import { subjectColorStyle } from '../lib/palette';
import { isCourse } from '../lib/course/kind';
import { plural, WORDS } from '../lib/plural';
import { confirmDialog } from '../store/dialog';
import { useToday } from '../store/settings';
import { toast } from '../store/toast';

const iconBtn = 'grid size-11 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-text disabled:opacity-30 disabled:hover:bg-transparent';

export default function SubjectDetailPage() {
  const { subjectId } = useParams();
  const subject = useSubject(subjectId);
  const book = useSubjectBook(subjectId);
  const topics = useTopics(subjectId);
  const counts = useTopicCounts(subjectId);
  const noteTotal = counts ? [...counts.values()].reduce((sum, c) => sum + c.notes, 0) : 0;
  const overview = useSubjectOverviews()?.find((o) => o.subject.id === subjectId);
  const today = useToday();
  const attempts = useExamAttempts(subjectId);
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [addingTopic, setAddingTopic] = useState(false);

  if (subject === undefined || topics === undefined) return <PageFallback />;
  if (subject === null) {
    return (
      <EmptyState title="Předmět nenalezen">
        <Link to="/subjects" className="font-semibold text-accent underline">
          Zpět na předměty
        </Link>
      </EmptyState>
    );
  }
  // Kurz má vlastní detail (zpětné odkazy z okruhu vedou sem).
  if (isCourse(subject)) return <Navigate to={`/courses/${subject.id}`} replace />;

  async function onDeleteSubject() {
    if (!subject) return;
    const c = await countSubjectContent(db, subject.id);
    const ok = await confirmDialog({
      title: `Smazat předmět ${subject.name}?`,
      message: `Smaže se ${plural(c.topics, WORDS.topic)}, ${plural(c.notes, WORDS.note)}${c.lessons ? `, ${plural(c.lessons, WORDS.lesson)}` : ''} a ${plural(c.cards, WORDS.card)} včetně postupu učení a historie testů. Tuto akci nelze vrátit.`,
      confirmLabel: 'Smazat předmět',
      danger: true,
    });
    if (!ok) return;
    await deleteSubject(db, subject.id);
    toast(`Předmět „${subject.name}“ byl smazán.`, 'success');
    navigate('/subjects');
  }

  return (
    <div className="subject-color" style={subjectColorStyle(subject.color)}>
      <BackLink to="/subjects" label="Předměty" />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
      <header className={`${cardClass} relative overflow-hidden p-5 pl-7`}>
        <div className="absolute inset-y-0 left-0 w-1.5 bg-subject" aria-hidden="true" />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight">{subject.name}</h1>
            {subject.examDate && (
              <p className="mt-1 flex items-center gap-1.5 font-medium">
                <CalendarClock size={18} aria-hidden="true" />
                {examCountdown(subject.examDate, today)}
                <span className="font-normal text-muted">({formatDay(subject.examDate)})</span>
              </p>
            )}
            {subject.examNote && <p className="mt-1 text-muted">{subject.examNote}</p>}
          </div>
          <div className="flex gap-1">
            <button type="button" className={iconBtn} aria-label="Upravit předmět" title="Upravit předmět" onClick={() => setEditing(true)}>
              <Pencil size={20} aria-hidden="true" />
            </button>
            <button type="button" className={iconBtn} aria-label="Smazat předmět" title="Smazat předmět" onClick={() => void onDeleteSubject()}>
              <Trash2 size={20} aria-hidden="true" />
            </button>
          </div>
        </div>
        {overview && (
          <div className="mt-4">
            <div className="mb-1.5 flex justify-between text-sm">
              <span className="text-muted">Připravenost</span>
              <span className="font-semibold">{overview.readiness} %</span>
            </div>
            <ProgressBar value={overview.readiness} label={`Připravenost na ${subject.name}`} />
            <p className="mt-2 text-sm text-muted">
              {plural(overview.breakdown.total, WORDS.card)} · nové {overview.breakdown.new} · rozpracované{' '}
              {overview.breakdown.learning} · naučené {overview.breakdown.learned}
            </p>
          </div>
        )}
      </header>

      <section className="mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Okruhy</h2>
          <div className="flex gap-2">
            <Link to={`/import?subject=${subject.id}`} className={buttonClass('secondary', 'sm')}>
              <Upload size={16} aria-hidden="true" />
              Importovat
            </Link>
            <button type="button" className={buttonClass('primary', 'sm')} onClick={() => setAddingTopic(true)}>
              <Plus size={16} aria-hidden="true" />
              Přidat okruh
            </button>
          </div>
        </div>

        {topics.length === 0 ? (
          <EmptyState title="Zatím tu nejsou žádné okruhy">
            Okruh je téma v rámci předmětu (např. „Derivace“). Přidej ho ručně, nebo importuj materiály.
          </EmptyState>
        ) : (
          <ul className={`${cardClass} divide-y divide-border`}>
            {topics.map((topic, i) => {
              const c = counts?.get(topic.id);
              return (
                <li key={topic.id} className="flex items-center gap-1 p-2 pl-4">
                  <Link to={`/subjects/${subject.id}/topics/${topic.id}`} className="group flex min-w-0 flex-1 items-center gap-2 py-1.5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold group-hover:underline">{topic.name}</span>
                      {c && (
                        <span className="block text-sm text-muted">
                          {plural(c.cards, WORDS.card)} · {plural(c.notes, WORDS.note)}
                        </span>
                      )}
                    </span>
                  </Link>
                  <button
                    type="button"
                    className={iconBtn}
                    aria-label={`Posunout okruh ${topic.name} nahoru`}
                    title="Posunout nahoru"
                    disabled={i === 0}
                    onClick={() => void moveTopic(db, topic.id, -1)}
                  >
                    <ArrowUp size={18} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={iconBtn}
                    aria-label={`Posunout okruh ${topic.name} dolů`}
                    title="Posunout dolů"
                    disabled={i === topics.length - 1}
                    onClick={() => void moveTopic(db, topic.id, 1)}
                  >
                    <ArrowDown size={18} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

        </div>
        <aside className="space-y-6">
      {book && book.entries.length > 0 && (
        <section className={`${cardClass} p-4`} aria-labelledby="book-title">
          <h2 id="book-title" className="flex flex-wrap items-center gap-2 font-bold">
            <Link to={`/book/${subject.id}`} className="hover:underline">
              Učebnice
            </Link>
            <StyleBadge style={book.style} />
          </h2>
          <p className="mt-1 text-sm text-muted">
            Dokončeno {book.done} z {plural(book.entries.length, WORDS.lesson)}
          </p>
          {book.next ? (
            <ContinueButton book={book} size="sm" className="mt-3 w-full" />
          ) : (
            <Link to={`/book/${subject.id}`} className="mt-2 inline-block text-sm font-medium text-accent hover:underline">
              Cesta je dokončená 🎉
            </Link>
          )}
        </section>
      )}
      <div className="grid grid-cols-3 gap-2">
        <Link to={`/learn/review?subject=${subject.id}`} className={buttonClass('primary', 'md', 'flex-col !gap-0.5 py-2 text-sm')}>
          <GraduationCap size={20} aria-hidden="true" />
          Opakovat
        </Link>
        <Link to={`/learn/quiz?subject=${subject.id}`} className={buttonClass('secondary', 'md', 'flex-col !gap-0.5 py-2 text-sm')}>
          <ListChecks size={20} aria-hidden="true" />
          Kvíz
        </Link>
        <Link to={`/learn/exam?subject=${subject.id}`} className={buttonClass('secondary', 'md', 'flex-col !gap-0.5 py-2 text-sm')}>
          <ClipboardCheck size={20} aria-hidden="true" />
          Test
        </Link>
      </div>
      {noteTotal > 0 && (
        <Link to={`/book/${subject.id}/skripta`} className={buttonClass('secondary', 'md', 'w-full')} title="Všechny poznámky předmětu jako jeden souvislý text">
          <BookOpenText size={18} aria-hidden="true" />
          Číst skripta
          <span className="font-normal text-muted">· {plural(noteTotal, WORDS.note)}</span>
        </Link>
      )}

      <section aria-labelledby="exam-history">
        <h2 id="exam-history" className="mb-3 text-lg font-bold">
          Historie zkušebních testů
        </h2>
        {!attempts || attempts.length === 0 ? (
          <p className="text-muted">Zatím žádný test. Vyzkoušej si nanečisto, jak bys u zkoušky dopadl.</p>
        ) : (
          <ul className={`${cardClass} divide-y divide-border`}>
            {attempts.map((a) => (
              <li key={a.id} className="flex items-center gap-4 px-4 py-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface-2 text-xl font-bold" aria-label={`Známka ${a.grade}`}>
                  {a.grade}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold tabular-nums">
                    {a.percent} % <span className="font-normal text-muted">({a.correctCount}/{a.questionCount})</span>
                  </p>
                  <p className="text-sm text-muted">{formatDateTime(a.finishedAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

        </aside>
      </div>

      <SubjectFormDialog open={editing} onClose={() => setEditing(false)} subject={subject} />
      <TextPromptDialog
        open={addingTopic}
        title="Nový okruh"
        label="Název okruhu"
        submitLabel="Přidat"
        onClose={() => setAddingTopic(false)}
        onSubmit={async (name) => {
          await createTopic(db, subject.id, name);
        }}
      />
    </div>
  );
}
