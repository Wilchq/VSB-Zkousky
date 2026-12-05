import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, ClipboardCheck, Compass, Layers, ListChecks, Play, Trash2 } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { PageFallback } from '../components/Layout';
import { NoSubjects } from '../components/NoSubjects';
import { PageHeader } from '../components/PageHeader';
import { buttonClass, cardClass } from '../components/styles';
import { db } from '../db/db';
import { useActivePracticeRuns, useActiveSrsRun, useBooks, useCourseBooks, useDueSummary, useSubjects } from '../db/hooks';
import { discardRun, EXAM_RUN_ID, finishQuiz } from '../db/repo/practice';
import { formatClock, remainingMs } from '../lib/practice';
import { finishSrsRun } from '../db/repo/review';
import { subjectColorStyle } from '../lib/palette';
import { plural, WORDS } from '../lib/plural';
import { confirmDialog } from '../store/dialog';
import { useToday } from '../store/settings';
import { currentTime } from '../components/clock';

export default function LearnPage() {
  const today = useToday();
  const subjects = useSubjects('all');
  const due = useDueSummary(today);
  const activeRun = useActiveSrsRun(today);
  const practice = useActivePracticeRuns();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const highlight = params.get('subject');

  if (!subjects || !due || activeRun === undefined || !practice) return <PageFallback />;
  if (subjects.length === 0) {
    return (
      <>
        <PageHeader title="Učit se" />
        <NoSubjects />
      </>
    );
  }

  const activeSubject = activeRun?.subjectId ? subjects.find((s) => s.id === activeRun.subjectId) : undefined;

  async function discard() {
    if (!activeRun) return;
    const ok = await confirmDialog({
      title: 'Zahodit rozpracované sezení?',
      message: 'Hodnocení, která jsi už udělal, zůstanou uložená. Zahodí se jen zbytek fronty.',
      confirmLabel: 'Zahodit',
    });
    if (ok) await finishSrsRun(db, activeRun, currentTime());
  }

  const quizRun = practice.quiz;
  const examRun = practice.exam;
  const subjectName = (id: string) => subjects?.find((s) => s.id === id)?.name ?? '';

  async function discardQuiz() {
    if (!quizRun) return;
    const ok = await confirmDialog({ title: 'Zahodit rozpracovaný kvíz?', message: 'Odpovědi už zapsané ve statistikách zůstanou.', confirmLabel: 'Zahodit' });
    if (ok) await finishQuiz(db, quizRun, currentTime());
  }

  async function discardExam() {
    const ok = await confirmDialog({ title: 'Zahodit rozpracovaný test?', message: 'Test se neuloží do historie.', confirmLabel: 'Zahodit', danger: true });
    if (ok) await discardRun(db, EXAM_RUN_ID);
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Učit se" />

      {examRun && (
        <section className={`${cardClass} mb-5 border-accent p-5`} aria-labelledby="active-exam">
          <h2 id="active-exam" className="text-lg font-bold">
            Rozpracovaný zkušební test
          </h2>
          <p className="mt-1 text-muted">
            {subjectName(examRun.subjectId)} ·{' '}
            {examRun.phase === 'selfEval'
              ? 'čeká na vyhodnocení otevřených otázek'
              : remainingMs(examRun.deadline, currentTime()) > 0
                ? `zbývá ${formatClock(remainingMs(examRun.deadline, currentTime()))}`
                : 'čas vypršel – po otevření se odevzdá'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={buttonClass('primary')} onClick={() => navigate('/learn/exam/run')}>
              <Play size={18} aria-hidden="true" />
              Pokračovat
            </button>
            <button type="button" className={buttonClass('secondary')} onClick={() => void discardExam()}>
              <Trash2 size={18} aria-hidden="true" />
              Zahodit
            </button>
          </div>
        </section>
      )}

      {quizRun && (
        <section className={`${cardClass} mb-5 border-accent p-5`} aria-labelledby="active-quiz">
          <h2 id="active-quiz" className="text-lg font-bold">
            Rozpracovaný kvíz
          </h2>
          <p className="mt-1 text-muted">
            {subjectName(quizRun.subjectId)} · otázka {quizRun.index + 1} z {quizRun.questions.length}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={buttonClass('primary')} onClick={() => navigate('/learn/quiz/run')}>
              <Play size={18} aria-hidden="true" />
              Pokračovat
            </button>
            <button type="button" className={buttonClass('secondary')} onClick={() => void discardQuiz()}>
              <Trash2 size={18} aria-hidden="true" />
              Zahodit
            </button>
          </div>
        </section>
      )}

      {activeRun && (
        <section className={`${cardClass} mb-5 border-accent p-5`} aria-labelledby="active-run">
          <h2 id="active-run" className="text-lg font-bold">
            Rozpracované opakování
          </h2>
          <p className="mt-1 text-muted">
            {activeSubject ? activeSubject.name : 'Všechny předměty'} · hotovo {activeRun.position} z {activeRun.queue.length}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={buttonClass('primary')} onClick={() => navigate('/learn/review?resume=1')}>
              <Play size={18} aria-hidden="true" />
              Pokračovat
            </button>
            <button type="button" className={buttonClass('secondary')} onClick={() => void discard()}>
              <Trash2 size={18} aria-hidden="true" />
              Zahodit
            </button>
          </div>
        </section>
      )}

      <section aria-labelledby="today-review">
        <h2 id="today-review" className="mb-3 flex items-center gap-2 text-lg font-bold">
          <Layers size={20} aria-hidden="true" />
          Dnešní opakování
        </h2>
        {due.total === 0 ? (
          <EmptyState title="Pro dnešek máš hotovo 🎉">Další karty přijdou zítra.</EmptyState>
        ) : (
          <div className={`${cardClass} divide-y divide-border`}>
            <div className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="font-semibold">Všechno</p>
                <p className="text-sm text-muted">{plural(due.total, WORDS.card)} na dnešek</p>
              </div>
              <Link to="/learn/review" className={buttonClass('primary')}>
                Začít
              </Link>
            </div>
            {subjects.map((s) => {
              const d = due.bySubject.get(s.id) ?? { reviews: 0, news: 0 };
              const count = d.reviews + d.news;
              return (
                <div
                  key={s.id}
                  className={`subject-color flex items-center justify-between gap-3 p-4 ${highlight === s.id ? 'bg-accent-soft' : ''}`}
                  style={subjectColorStyle(s.color)}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="size-3 shrink-0 rounded-full bg-subject" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{s.name}</p>
                      <p className="text-sm text-muted">
                        {count === 0 ? 'Na dnešek hotovo' : `opakování ${d.reviews} · nové ${d.news}`}
                      </p>
                    </div>
                  </div>
                  {count > 0 && (
                    <Link to={`/learn/review?subject=${s.id}`} className={buttonClass(highlight === s.id ? 'primary' : 'secondary', 'sm')}>
                      Učit se ({count})
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Další režimy">
        <BookTile />
        <CoursesTile />
        <Link to={`/learn/quiz${highlight ? `?subject=${highlight}` : ''}`} className={`${cardClass} block p-5 hover:border-accent`}>
          <h2 className="flex items-center gap-2 font-bold">
            <ListChecks size={20} aria-hidden="true" />
            Kvíz
          </h2>
          <p className="mt-1 text-sm text-muted">Procvičení vybraných okruhů a typů otázek. Neovlivní plán opakování.</p>
        </Link>
        <Link to={`/learn/exam${highlight ? `?subject=${highlight}` : ''}`} className={`${cardClass} block p-5 hover:border-accent`}>
          <h2 className="flex items-center gap-2 font-bold">
            <ClipboardCheck size={20} aria-hidden="true" />
            Zkušební test
          </h2>
          <p className="mt-1 text-sm text-muted">Simulace zkoušky: časový limit, bez nápověd, na konci známka.</p>
        </Link>
      </section>
    </div>
  );
}

/** Dlaždice Učebnice: počet rozečtených lekcí (zadání v3, sekce 3.6). */
function BookTile() {
  const books = useBooks();
  const lessons = books?.reduce((n, b) => n + b.entries.length, 0) ?? 0;
  const reading = books?.reduce((n, b) => n + b.reading, 0) ?? 0;
  return (
    <Link to="/book" className={`${cardClass} block p-5 hover:border-accent`}>
      <h2 className="flex items-center gap-2 font-bold">
        <BookOpen size={20} aria-hidden="true" />
        Učebnice
      </h2>
      <p className="mt-1 text-sm text-muted">
        {lessons === 0
          ? 'Výklad ke čtení po lekcích. Přidáš ho importem balíčku s učebnicí.'
          : reading > 0
            ? `Rozečteno: ${plural(reading, WORDS.lesson)}. Nejdřív pochopit, pak opakovat.`
            : `${plural(lessons, WORDS.lesson)} ke čtení. Nejdřív pochopit, pak opakovat.`}
      </p>
    </Link>
  );
}

/** Dlaždice Kurzy: rozečtené lekce kurzů nebo pozvánka k prvnímu kurzu. */
function CoursesTile() {
  const books = useCourseBooks();
  const open = books?.filter((b) => b.next).length ?? 0;
  return (
    <Link to="/courses" className={`${cardClass} block p-5 hover:border-accent`}>
      <h2 className="flex items-center gap-2 font-bold">
        <Compass size={20} aria-hidden="true" />
        Kurzy
      </h2>
      <p className="mt-1 text-sm text-muted">
        {!books || books.length === 0
          ? 'Vlastní téma, které se chceš naučit – kurz ti postaví Claude ze zdrojů na webu.'
          : open > 0
            ? `Rozpracováno: ${plural(open, WORDS.course)}. Pokračuj další lekcí.`
            : `${plural(books.length, WORDS.course)}, všechny dokončené.`}
      </p>
    </Link>
  );
}
