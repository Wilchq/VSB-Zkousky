import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ExternalLink, GraduationCap, Network, PackagePlus, Plus, Trash2 } from 'lucide-react';
import { db } from '../db/db';
import { useSubjectBook } from '../db/hooks';
import { countSubjectContent, deleteSubject } from '../db/repo/content';
import { loadCourseOutline, setCourseInReview } from '../db/repo/course';
import { PageFallback } from '../components/Layout';
import { BackLink } from '../components/BackLink';
import { EmptyState } from '../components/EmptyState';
import { Markdown } from '../components/Markdown';
import { Modal } from '../components/Modal';
import { ProgressBar } from '../components/ProgressBar';
import { StyleBadge } from '../components/book/bits';
import { ContinueButton } from '../components/book/ContinueButton';
import { LessonPath } from '../components/book/LessonPath';
import { PromptOutput } from '../components/course/PromptOutput';
import { usePasteToImport } from '../components/course/usePasteToImport';
import { buttonClass, cardClass, inputClass, labelClass } from '../components/styles';
import { isCourse } from '../lib/course/kind';
import { buildModulePrompt, type CourseOutline } from '../lib/course/prompt';
import { safeLinkUrl, shortUrl } from '../lib/course/url';
import type { SubjectBook } from '../lib/lesson/book';
import { formatMinutes } from '../lib/lesson/estimate';
import type { CourseInfo } from '../lib/model';
import { subjectColorStyle } from '../lib/palette';
import { plural, WORDS } from '../lib/plural';
import { percent } from '../lib/duration';
import { confirmDialog } from '../store/dialog';
import { toast } from '../store/toast';
import NotFoundPage from './NotFoundPage';

/** Detail kurzu: popis a cíle, cesta učení po modulech, zdroje, Doplnit modul. */
export default function CourseDetailPage() {
  const { courseId } = useParams();
  const book = useSubjectBook(courseId);
  const [outline, setOutline] = useState<CourseOutline | null>(null);
  usePasteToImport();
  // Osnova se načte při otevření dialogu (aktuální moduly a id).
  const openModule = async () => {
    if (courseId) setOutline(await loadCourseOutline(db, courseId));
  };

  if (book === undefined) return <PageFallback />;
  if (book === null) return <NotFoundPage />;
  if (!isCourse(book.subject)) return <Navigate to={`/book/${book.subject.id}`} replace />;
  const { subject, entries } = book;
  const info = subject.course;

  return (
    <div className="subject-color" style={subjectColorStyle(subject.color)}>
      <BackLink to="/courses" label="Kurzy" />
      <CourseHeader book={book} onAddModule={() => void openModule()} />

      {entries.length === 0 ? (
        <EmptyState title="Kurz zatím nemá žádné lekce.">
          <p>Vlož další část JSON od Clauda (Ctrl+V), doplň modul, nebo napiš lekci v editoru.</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button type="button" className={buttonClass('primary', 'md')} onClick={() => void openModule()}>
              <PackagePlus size={18} aria-hidden="true" />
              Doplnit modul
            </button>
            <Link to={`/book/${subject.id}/new-lesson`} className={buttonClass('secondary', 'md')}>
              <Plus size={18} aria-hidden="true" />
              Přidat lekci
            </Link>
          </div>
        </EmptyState>
      ) : (
        <LessonPath book={book} groupLabel="Modul" />
      )}

      {info && info.sources.length > 0 && <CourseSources sources={info.sources} />}

      <ModuleDialog outline={outline} onClose={() => setOutline(null)} />
    </div>
  );
}

function CourseHeader({ book, onAddModule }: { book: SubjectBook; onAddModule: () => void }) {
  const { subject, entries } = book;
  const info = subject.course;
  const navigate = useNavigate();
  const modules = new Set(entries.map((e) => e.lesson.topicId)).size;
  const inReview = info?.inReview !== false;

  async function toggleReview(value: boolean) {
    await setCourseInReview(db, subject.id, value);
    toast(value ? 'Karty kurzu jdou do denního opakování.' : 'Karty kurzu jsou mimo denní opakování – opakuješ je jen tady.', 'success');
  }

  async function onDelete() {
    const c = await countSubjectContent(db, subject.id);
    const ok = await confirmDialog({
      title: `Smazat kurz ${subject.name}?`,
      message: `Smaže se ${plural(c.topics, WORDS.module)}, ${plural(c.lessons, WORDS.lesson)} a ${plural(c.cards, WORDS.card)} včetně postupu učení. Tuto akci nelze vrátit.`,
      confirmLabel: 'Smazat kurz',
      danger: true,
    });
    if (!ok) return;
    await deleteSubject(db, subject.id);
    toast(`Kurz „${subject.name}“ byl smazán.`, 'success');
    navigate('/courses');
  }

  return (
    <header className={`${cardClass} relative mb-6 overflow-hidden p-5 pl-7`}>
      <div className="absolute inset-y-0 left-0 w-1.5 bg-subject" aria-hidden="true" />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold tracking-tight">
            {subject.name}
            <StyleBadge style={book.style} />
          </h1>
          <p className="mt-1 text-sm text-muted">
            {info?.variant && <>Varianta: {info.variant} · </>}
            {plural(modules, WORDS.module)} · {plural(entries.length, WORDS.lesson)}
          </p>
          {info?.description && (
            <div className="mt-3 max-w-[72ch]">
              <Markdown>{info.description}</Markdown>
            </div>
          )}
          {info && info.goals.length > 0 && (
            <>
              <p className="mt-3 text-sm font-semibold">Po kurzu budeš umět:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
                {info.goals.map((g, i) => (
                  <li key={i}>
                    <Markdown inline>{g}</Markdown>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <button type="button" className={buttonClass('ghost', 'sm', 'px-2 text-muted hover:text-danger')} onClick={() => void onDelete()} title="Smazat kurz" aria-label={`Smazat kurz ${subject.name}`}>
          <Trash2 size={18} aria-hidden="true" />
        </button>
      </div>

      {entries.length > 0 && (
        <>
          <p className="mt-4 text-sm">
            {book.done} / {plural(entries.length, WORDS.lesson)} dokončeno
            {book.next && <span className="text-muted"> · zbývá asi {formatMinutes(book.remainingMinutes)}</span>}
          </p>
          <ProgressBar value={percent(book.done, entries.length)} label={`Postup kurzem ${subject.name}`} className="mt-2" />
        </>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {book.next ? <ContinueButton book={book} size="lg" className="w-full sm:w-auto" /> : entries.length > 0 && <p className="mr-2 text-lg font-semibold">Kurz je dokončený 🎉</p>}
        <button type="button" className={buttonClass('secondary', 'md')} onClick={onAddModule}>
          <PackagePlus size={18} aria-hidden="true" />
          Doplnit modul
        </button>
        <Link to={`/learn/review?subject=${subject.id}`} className={buttonClass('secondary', 'md')}>
          <GraduationCap size={18} aria-hidden="true" />
          Opakovat karty kurzu
        </Link>
        <Link to={`/book/${subject.id}/mapa`} className={buttonClass('secondary', 'md')} title="Myšlenková mapa – co kam patří a jak co navazuje">
          <Network size={18} aria-hidden="true" />
          Mapa
        </Link>
        <Link to={`/book/${subject.id}/new-lesson`} className={buttonClass('ghost', 'md')}>
          <Plus size={18} aria-hidden="true" />
          Přidat lekci
        </Link>
      </div>

      <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl bg-surface-2 p-3 text-sm">
        <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]" checked={inReview} onChange={(e) => void toggleReview(e.target.checked)} />
        <span>
          <span className="font-semibold">Karty v denním opakování</span>
          <span className="block text-muted">
            {inReview ? 'Karty kurzu se opakují spolu s předměty.' : 'Karty kurzu se neobjeví v denním opakování – opakuješ je tlačítkem „Opakovat karty kurzu“.'}
          </span>
        </span>
      </label>
    </header>
  );
}

function CourseSources({ sources }: { sources: CourseInfo['sources'] }) {
  return (
    <section className={`${cardClass} mt-8 p-5`} aria-labelledby="course-sources">
      <h2 id="course-sources" className="text-lg font-bold">
        Zdroje kurzu
      </h2>
      <p className="text-sm text-muted">Z čeho kurz vychází – {plural(sources.length, WORDS.source)}.</p>
      <ul className="mt-3 grid gap-3 md:grid-cols-2">
        {sources.map((s) => {
          const href = safeLinkUrl(s.url);
          return (
            <li key={s.url} className="rounded-xl border border-border p-3">
              {href ? (
                <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1.5 font-semibold text-accent hover:underline">
                  {s.name}
                  <ExternalLink size={14} aria-hidden="true" className="mt-1 shrink-0" />
                </a>
              ) : (
                <span className="font-semibold">{s.name}</span>
              )}
              <p className="truncate text-xs text-muted">{shortUrl(s.url)}</p>
              {s.description && <p className="mt-1 text-sm">{s.description}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ModuleDialog({ outline, onClose }: { outline: CourseOutline | null; onClose: () => void }) {
  const [about, setAbout] = useState('');
  const ready = !!outline && about.trim().length > 0;
  const prompt = ready ? buildModulePrompt(outline, about) : '';
  return (
    <Modal open={outline !== null} onClose={onClose} title="Doplnit modul" wide>
      <label htmlFor="module-about" className={labelClass}>
        O čem má modul být
      </label>
      <textarea
        id="module-about"
        rows={3}
        className={inputClass}
        value={about}
        onChange={(e) => setAbout(e.target.value)}
        placeholder="Např. práce se soubory CSV a Excel"
      />
      <p className="mt-1 mb-4 text-xs text-muted">Prompt obsahuje název a variantu kurzu, stávající moduly a lekce s id, aby se nic nezdvojilo.</p>
      <PromptOutput prompt={prompt} ready={ready} notReadyText="Napiš, o čem má modul být – prompt se tu objeví." rows={8} />
    </Modal>
  );
}
