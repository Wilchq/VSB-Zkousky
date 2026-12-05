import { Link } from 'react-router-dom';
import { BookOpen, CalendarCheck, CalendarClock, Compass, Flame, GraduationCap, ListChecks, TriangleAlert } from 'lucide-react';
import { BackupBanner } from '../components/BackupBanner';
import { PageHeader } from '../components/PageHeader';
import { PageFallback } from '../components/Layout';
import { NoSubjects } from '../components/NoSubjects';
import { SubjectCard } from '../components/SubjectCard';
import { askDeleteSampleData } from '../components/actions';
import { buttonClass, cardClass } from '../components/styles';
import { useBooks, useCourseBooks, useDashboardStats, useDueSummary, useStreak, useSubjectOverviews } from '../db/hooks';
import { ContinueButton } from '../components/book/ContinueButton';
import { formatMinutes } from '../lib/lesson/estimate';
import type { StudyDay } from '../lib/model';
import { sortByExamDate } from '../lib/dashboard';
import { examCountdown, formatDay } from '../lib/format';
import { subjectColorStyle } from '../lib/palette';
import { plural, WORDS } from '../lib/plural';
import { useToday } from '../store/settings';

const EXAMS_SHOWN = 5;
const BOOKS_SHOWN = 3;

function Tile({ icon: Icon, label, value, sub }: { icon: typeof Flame; label: string; value: string; sub: string }) {
  return (
    <div className={`${cardClass} p-4`}>
      <p className="flex items-center gap-1.5 text-sm text-muted">
        <Icon size={16} aria-hidden="true" />
        {label}
      </p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      <p className="text-xs text-muted">{sub}</p>
    </div>
  );
}

export default function DashboardPage() {
  const overviews = useSubjectOverviews();
  const today = useToday();
  const due = useDueSummary(today);
  const streak = useStreak(today);
  const stats = useDashboardStats(today);

  if (!overviews || !due) return <PageFallback />;

  const exams = sortByExamDate(
    overviews.map((o) => o.subject),
    today,
  );

  return (
    <>
      <PageHeader title="Nástěnka" />
      <BackupBanner />
      {overviews.length === 0 ? (
        <>
          <NoSubjects />
          {/* Kurzy nejsou předměty – kdo má jen kurzy, vidí je i tak. */}
          <div className="mt-6">
            <CourseSection />
          </div>
        </>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
            <Link
              to="/learn/review"
              className={buttonClass(due.total > 0 ? 'primary' : 'secondary', 'lg', 'h-full min-h-24 flex-col !gap-0 py-3 sm:col-span-3 lg:col-span-1')}
            >
              <span className="flex items-center gap-2 text-lg">
                <GraduationCap size={22} aria-hidden="true" />
                Začít dnešní učení
              </span>
              <span className="text-sm font-medium opacity-90">
                {due.total > 0 ? `${plural(due.total, WORDS.card)} k opakování` : 'Pro dnešek máš hotovo 🎉'}
              </span>
            </Link>
            <Tile
              icon={ListChecks}
              label="K opakování dnes"
              value={String(due.total)}
              sub={due.total > 0 ? plural(due.total, WORDS.card) : 'hotovo'}
            />
            <Tile
              icon={Flame}
              label="Série dní"
              value={String(streak?.current ?? 0)}
              sub={streak && streak.longest > 0 ? `nejdelší ${plural(streak.longest, WORDS.day)}` : 'začni dnes'}
            />
            <Tile
              icon={CalendarCheck}
              label="Zopakováno dnes"
              value={String(stats?.reviewedToday ?? 0)}
              sub={plural(stats?.reviewedToday ?? 0, WORDS.card)}
            />
          </div>

          <BookSection today={today} />
          <CourseSection />

          <div className={`grid gap-4 ${stats && stats.weak.length > 0 ? 'lg:grid-cols-2' : ''}`}>
            <section className={`${cardClass} p-4`} aria-labelledby="exams-title">
              <h2 id="exams-title" className="mb-2 flex items-center gap-2 font-bold">
                <CalendarClock size={18} aria-hidden="true" />
                Nejbližší zkoušky
              </h2>
              <ul className="divide-y divide-border">
                {exams.slice(0, EXAMS_SHOWN).map((s) => (
                  <li key={s.id} className="subject-color flex items-center justify-between gap-3 py-2" style={subjectColorStyle(s.color)}>
                    <Link to={`/subjects/${s.id}`} className="flex min-w-0 items-center gap-2 font-medium hover:underline">
                      <span className="size-2.5 shrink-0 rounded-full bg-subject" aria-hidden="true" />
                      <span className="truncate">{s.name}</span>
                    </Link>
                    <span className={`shrink-0 text-right text-sm ${!s.examDate || s.examDate < today ? 'text-muted' : ''}`}>
                      {s.examDate ? (
                        <>
                          {examCountdown(s.examDate, today)}
                          <span className="block text-xs text-muted">{formatDay(s.examDate)}</span>
                        </>
                      ) : (
                        'bez data zkoušky'
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              {exams.length > EXAMS_SHOWN && (
                <Link to="/subjects" className="mt-2 inline-block text-sm font-medium text-accent hover:underline">
                  Všechny předměty ({exams.length})
                </Link>
              )}
            </section>

            {stats && stats.weak.length > 0 && (
              <section className={`${cardClass} p-4`} aria-labelledby="weak-title">
                <h2 id="weak-title" className="flex items-center gap-2 font-bold">
                  <TriangleAlert size={18} aria-hidden="true" />
                  Slabá místa
                </h2>
                <p className="mb-2 text-sm text-muted">Nejslabší okruhy za posledních 30 dní.</p>
                <ul className="divide-y divide-border">
                  {stats.weak.map((w) => (
                    <li key={w.topicId} className="flex items-center justify-between gap-3 py-2">
                      <span className="min-w-0">
                        <Link to={`/subjects/${w.subjectId}/topics/${w.topicId}`} className="block truncate font-medium hover:underline">
                          {w.topicName}
                        </Link>
                        <span className="block truncate text-xs text-muted">
                          {w.subjectName} · {plural(w.answers, WORDS.answer)}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-3">
                        <span className={`font-semibold tabular-nums ${w.percent !== null && w.percent < 60 ? 'text-danger' : ''}`}>{w.percent} %</span>
                        <Link to={`/learn/quiz?subject=${w.subjectId}&topic=${w.topicId}`} className={buttonClass('secondary', 'sm')}>
                          Procvičit
                        </Link>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <section aria-labelledby="subjects-title">
            <h2 id="subjects-title" className="mb-3 text-lg font-bold">
              Předměty
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {overviews.map((o) => {
                const d = due.bySubject.get(o.subject.id);
                const count = d ? d.reviews + d.news : 0;
                return (
                  <SubjectCard
                    key={o.subject.id}
                    overview={o}
                    today={today}
                    to={`/subjects/${o.subject.id}`}
                    dueToday={count}
                    footer={
                      count > 0 && (
                        <Link to={`/learn/review?subject=${o.subject.id}`} className={buttonClass('secondary', 'sm')}>
                          Učit se
                        </Link>
                      )
                    }
                  />
                );
              })}
            </div>
          </section>
          {overviews.some((o) => o.subject.isSample) && (
            <div className="text-center">
              <button type="button" className={buttonClass('ghost', 'sm', 'text-muted')} onClick={() => void askDeleteSampleData()}>
                Smazat ukázková data
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

/** Učebnice na Nástěnce: nejvýš 3 předměty s nedokončenou cestou, podle data zkoušky (zadání v3). */
function BookSection({ today }: { today: StudyDay }) {
  const books = useBooks();
  if (!books || books.length === 0) return null;
  const open = sortByExamDate(
    books.filter((b) => b.next).map((b) => ({ name: b.subject.name, examDate: b.subject.examDate, book: b })),
    today,
  ).slice(0, BOOKS_SHOWN);
  if (open.length === 0) return null;
  return (
    <section className={`${cardClass} p-4`} aria-labelledby="book-dash-title">
      <h2 id="book-dash-title" className="mb-2 flex items-center gap-2 font-bold">
        <BookOpen size={18} aria-hidden="true" />
        <Link to="/book" className="hover:underline">
          Učebnice
        </Link>
      </h2>
      <ul className="divide-y divide-border">
        {open.map(({ book }) => {
          const entry = book.next!.lesson;
          return (
            <li key={book.subject.id} className="subject-color flex flex-wrap items-center justify-between gap-3 py-2" style={subjectColorStyle(book.subject.color)}>
              <span className="flex min-w-0 items-center gap-2">
                <span className="size-2.5 shrink-0 rounded-full bg-subject" aria-hidden="true" />
                <span className="min-w-0">
                  <Link to={`/book/${book.subject.id}`} className="block truncate font-medium hover:underline">
                    {book.subject.name}: {entry.lesson.title}
                  </Link>
                  <span className="block text-xs text-muted">
                    {formatMinutes(entry.remainingMinutes)} · dokončeno {book.done} z {book.entries.length}
                  </span>
                </span>
              </span>
              <ContinueButton book={book} size="sm" label="short" />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Kurzy na Nástěnce: nejvýš 3 nedokončené kurzy s další lekcí. */
function CourseSection() {
  const books = useCourseBooks();
  const open = books?.filter((b) => b.next).slice(0, BOOKS_SHOWN) ?? [];
  if (open.length === 0) return null;
  return (
    <section className={`${cardClass} p-4`} aria-labelledby="course-dash-title">
      <h2 id="course-dash-title" className="mb-2 flex items-center gap-2 font-bold">
        <Compass size={18} aria-hidden="true" />
        <Link to="/courses" className="hover:underline">
          Kurzy
        </Link>
      </h2>
      <ul className="divide-y divide-border">
        {open.map((book) => {
          const entry = book.next!.lesson;
          return (
            <li key={book.subject.id} className="subject-color flex flex-wrap items-center justify-between gap-3 py-2" style={subjectColorStyle(book.subject.color)}>
              <span className="flex min-w-0 items-center gap-2">
                <span className="size-2.5 shrink-0 rounded-full bg-subject" aria-hidden="true" />
                <span className="min-w-0">
                  <Link to={`/courses/${book.subject.id}`} className="block truncate font-medium hover:underline">
                    {book.subject.name}: {entry.lesson.title}
                  </Link>
                  <span className="block text-xs text-muted">
                    {formatMinutes(entry.remainingMinutes)} · dokončeno {book.done} z {book.entries.length}
                  </span>
                </span>
              </span>
              <ContinueButton book={book} size="sm" label="short" />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
