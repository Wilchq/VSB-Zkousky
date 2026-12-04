import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useParams } from 'react-router-dom';
import { BookmarkCheck, ChevronDown, ChevronRight, ListTree, Pencil, Printer, Upload } from 'lucide-react';
import { db } from '../db/db';
import { useSubject, useSubjectNotes } from '../db/hooks';
import { setScriptPosition } from '../db/repo/content';
import { BackLink } from '../components/BackLink';
import { EmptyState } from '../components/EmptyState';
import { PageFallback } from '../components/Layout';
import { Markdown } from '../components/Markdown';
import { BookViewToggle } from '../components/book/BookViewToggle';
import { buttonClass } from '../components/styles';
import { useActiveSection } from '../components/useActiveSection';
import type { Note } from '../lib/model';
import { subjectColorStyle } from '../lib/palette';
import { plural, WORDS } from '../lib/plural';
import {
  buildScript,
  continueTarget,
  estimateSectionHeight,
  positionLabel,
  scriptToc,
  type ScriptChapter,
  type ScriptSection,
  type ScriptTocEntry,
} from '../lib/script';
import NotFoundPage from './NotFoundPage';

/** Jak dlouho po zastavení na sekci se uloží pozice čtení. */
const SAVE_DELAY_MS = 1200;

/**
 * Skripta: všechny poznámky předmětu jako jeden souvislý text (okruh = kapitola, poznámka = podkapitola).
 * Markdown se vykresluje líně po poznámkách, obsah vlevo funguje i pro nevykreslené části.
 */
export default function ScriptPage() {
  const { subjectId } = useParams();
  const subject = useSubject(subjectId);
  const data = useSubjectNotes(subjectId);

  const chapters = useMemo(() => (data ? buildScript<Note>(data.topics, data.notes) : []), [data]);
  const toc = useMemo(() => scriptToc(chapters), [chapters]);
  const ids = useMemo(() => toc.map((e) => e.id), [toc]);
  const active = useActiveSection(ids);

  // Aktuální položka obsahu vlevo zůstává vidět (posouvá se jen panel obsahu, ne stránka).
  const tocRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = tocRef.current;
    const item = nav?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!nav || !item) return;
    const top = item.getBoundingClientRect().top - nav.getBoundingClientRect().top;
    if (top < 0 || top > nav.clientHeight - item.offsetHeight) nav.scrollTop += top - nav.clientHeight / 3;
  }, [active]);

  // Líné vykreslování: poznámky vynucené skokem z obsahu, nebo všechny (tisk).
  const [forced, setForced] = useState<ReadonlySet<string>>(() => new Set());
  const [renderAll, setRenderAll] = useState(false);
  const [pendingJump, setPendingJump] = useState<string | null>(null);

  const jumpTo = useCallback((entry: ScriptTocEntry) => {
    if (entry.noteId) setForced((prev) => (prev.has(entry.noteId!) ? prev : new Set(prev).add(entry.noteId!)));
    setPendingJump(entry.id);
  }, []);

  // Skok na nadpis, který se teprve vykresluje (Markdown se načítá asynchronně).
  useEffect(() => {
    if (!pendingJump) return;
    let frame = 0;
    let tries = 0;
    const attempt = () => {
      const el = document.getElementById(pendingJump);
      if (el) {
        el.scrollIntoView({ block: 'start' });
        setPendingJump(null);
      } else if (++tries < 300) frame = requestAnimationFrame(attempt);
      else setPendingJump(null);
    };
    attempt();
    return () => cancelAnimationFrame(frame);
  }, [pendingJump]);

  // Tisk (i přes Ctrl+P): vykreslit všechny poznámky.
  useEffect(() => {
    const onBeforePrint = () => flushSync(() => setRenderAll(true));
    window.addEventListener('beforeprint', onBeforePrint);
    return () => window.removeEventListener('beforeprint', onBeforePrint);
  }, []);
  async function print() {
    setRenderAll(true);
    // Čas na načtení Markdownu, vzorců a obrázků.
    await new Promise((r) => setTimeout(r, 800));
    window.print();
  }

  // Pozice čtení: uloží se po chvíli na sekci, jen když čtenář sjel pod začátek stránky.
  const stored = subject?.scriptPosition;
  const pending = useRef<{ subjectId: string; id: string } | null>(null);
  useEffect(() => {
    if (!subjectId || !active || active === stored || window.scrollY < 200) return;
    pending.current = { subjectId, id: active };
    const timer = setTimeout(() => {
      pending.current = null;
      void setScriptPosition(db, subjectId, active);
    }, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [active, stored, subjectId]);
  useEffect(
    () => () => {
      if (pending.current) void setScriptPosition(db, pending.current.subjectId, pending.current.id);
    },
    [],
  );

  // „Pokračovat“ se počítá z pozice při otevření stránky, ne z právě ukládané.
  const [initialPosition, setInitialPosition] = useState<string | undefined | null>(null);
  if (initialPosition === null && subject !== undefined) setInitialPosition(subject?.scriptPosition);
  const resume = initialPosition ? continueTarget(initialPosition, toc) : null;

  if (subject === undefined || !data) return <PageFallback />;
  if (!subject) return <NotFoundPage />;

  const noteCount = chapters.reduce((sum, ch) => sum + ch.sections.length, 0);

  return (
    <div className="subject-color" style={subjectColorStyle(subject.color)}>
      <div className="print:hidden">
        <BackLink to="/book" label="Učebnice" />
      </div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5 print:border-0">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted">Skripta</p>
          <h1 className="text-3xl font-bold tracking-tight">{subject.name}</h1>
          {noteCount > 0 && (
            <p className="mt-1 text-muted print:hidden">
              {plural(chapters.length, WORDS.topic)} · {plural(noteCount, WORDS.note)}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <BookViewToggle subjectId={subject.id} view="script" />
          {noteCount > 0 && (
            <button type="button" className={buttonClass('secondary', 'md')} onClick={() => void print()} title="Vytisknout skripta nebo je uložit jako PDF">
              <Printer size={18} aria-hidden="true" />
              Tisk / PDF
            </button>
          )}
        </div>
      </header>

      {noteCount === 0 ? (
        <EmptyState title="Tento předmět zatím nemá žádné poznámky.">
          <p>Skripta se skládají z poznámek všech okruhů předmětu. Přidej je importem, nebo je napiš v okruhu.</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <Link to={`/import?subject=${subject.id}`} className={buttonClass('primary', 'md')}>
              <Upload size={18} aria-hidden="true" />
              Importovat
            </Link>
            <Link to="/import/help?tab=skripta" className={buttonClass('secondary', 'md')}>
              Prompt „Skripta z prezentace“
            </Link>
          </div>
        </EmptyState>
      ) : (
        <div className="flex gap-10">
          <nav ref={tocRef} aria-label="Obsah skript" className="sticky top-8 hidden max-h-[calc(100dvh-4rem)] w-72 shrink-0 self-start overflow-y-auto pb-4 xl:block print:!hidden">
            <ScriptToc chapters={chapters} active={active} onJump={jumpTo} />
          </nav>

          <article className="prose-width min-w-0 flex-1">
            {resume && (
              <button
                type="button"
                className={buttonClass('primary', 'md', 'mb-6 w-full justify-start text-left sm:w-auto print:hidden')}
                onClick={() => {
                  jumpTo(resume);
                  setInitialPosition(undefined);
                }}
              >
                <BookmarkCheck size={18} aria-hidden="true" />
                <span className="min-w-0">
                  Pokračovat ve čtení
                  <span className="block truncate text-sm font-normal opacity-90">{positionLabel(resume, toc)}</span>
                </span>
              </button>
            )}

            <details className="mb-6 rounded-xl border border-border bg-surface p-3 xl:hidden print:hidden">
              <summary className="flex cursor-pointer items-center gap-2 font-semibold">
                <ListTree size={18} aria-hidden="true" />
                Obsah
              </summary>
              <div className="mt-2">
                <ScriptToc chapters={chapters} active={active} onJump={jumpTo} />
              </div>
            </details>

            {chapters.map((ch) => (
              <section key={ch.topic.id} className="script-chapter mb-12" aria-labelledby={ch.anchor}>
                <h2 id={ch.anchor} className="mb-5 scroll-mt-6 border-b-2 border-subject pb-2 text-2xl font-bold tracking-tight">
                  {ch.topic.name}
                </h2>
                {ch.sections.map((s) => (
                  <NoteSection key={s.note.id} section={s} subjectId={subject.id} topicId={ch.topic.id} forced={renderAll || forced.has(s.note.id)} />
                ))}
              </section>
            ))}
          </article>
        </div>
      )}
    </div>
  );
}

/** Poznámka jako podkapitola; Markdown se vykreslí, až se přiblíží k obrazovce. */
function NoteSection({ section, subjectId, topicId, forced }: { section: ScriptSection<Note>; subjectId: string; topicId: string; forced: boolean }) {
  const { note } = section;
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  // Bez IntersectionObserveru (starý prohlížeč) se vykreslí rovnou.
  const visible = seen || forced || typeof IntersectionObserver === 'undefined';

  useEffect(() => {
    const el = ref.current;
    if (visible || !el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: '1500px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  return (
    <section className="mb-10" aria-labelledby={section.anchor}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 id={section.anchor} className="scroll-mt-6 text-xl font-bold">
          {note.title}
        </h3>
        <Link
          to={`/subjects/${subjectId}/topics/${topicId}/notes/${note.id}`}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-sm text-muted hover:bg-surface-2 hover:text-text print:hidden"
          aria-label={`Upravit poznámku ${note.title}`}
          title="Upravit poznámku"
        >
          <Pencil size={14} aria-hidden="true" />
        </Link>
      </div>
      <div ref={ref} style={visible ? undefined : { minHeight: estimateSectionHeight(note.content) }}>
        {visible && (
          <Markdown className="text-[17px]" headingIdPrefix={section.headingPrefix}>
            {note.content}
          </Markdown>
        )}
      </div>
      {note.source && <p className="mt-3 text-sm text-muted">Zdroj: {note.source}</p>}
    </section>
  );
}

/** Obsah skript sbalitelný po okruzích; okruh s aktuální sekcí je rozbalený, dokud ho čtenář nesbalí. */
function ScriptToc({ chapters, active, onJump }: { chapters: ScriptChapter<Note>[]; active: string | null; onJump: (e: ScriptTocEntry) => void }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const toc = useMemo(() => scriptToc(chapters), [chapters]);
  const activeEntry = toc.find((e) => e.id === active);
  const activeTopic = activeEntry?.topicId;
  // Poznámka s aktuální sekcí (zvýrazní se i při čtení nadpisu uvnitř).
  const activeNote = activeEntry?.noteId;
  const isOpen = (topicId: string) => open[topicId] ?? topicId === activeTopic;
  const setAll = (value: boolean) => setOpen(Object.fromEntries(chapters.map((c) => [c.topic.id, value])));

  const link = (e: ScriptTocEntry, className: string) => (
    <a
      href={`#${e.id}`}
      onClick={(ev) => {
        ev.preventDefault();
        onJump(e);
      }}
      aria-current={active === e.id ? 'location' : undefined}
      className={`-ml-px block border-l-2 py-1 pr-2 hover:text-text ${className} ${
        active === e.id ? 'border-accent text-accent' : e.level === 1 && activeNote === e.noteId ? 'border-border text-text' : 'border-transparent text-muted'
      }`}
    >
      {e.text}
    </a>
  );

  return (
    <div className="text-sm">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">Obsah</p>
        <div className="flex gap-1 text-xs">
          <button type="button" className="rounded px-1.5 py-0.5 text-muted hover:bg-surface-2 hover:text-text" onClick={() => setAll(true)}>
            Rozbalit vše
          </button>
          <button type="button" className="rounded px-1.5 py-0.5 text-muted hover:bg-surface-2 hover:text-text" onClick={() => setAll(false)}>
            Sbalit vše
          </button>
        </div>
      </div>
      <ul className="space-y-1">
        {chapters.map((ch) => {
          const expanded = isOpen(ch.topic.id);
          const Chevron = expanded ? ChevronDown : ChevronRight;
          const listId = `toc-${ch.anchor}`;
          return (
            <li key={ch.topic.id}>
              <div className="flex items-start gap-0.5">
                <button
                  type="button"
                  className="mt-0.5 rounded p-0.5 text-muted hover:bg-surface-2 hover:text-text"
                  aria-expanded={expanded}
                  aria-controls={listId}
                  aria-label={`${expanded ? 'Sbalit' : 'Rozbalit'} okruh ${ch.topic.name}`}
                  title={expanded ? 'Sbalit okruh' : 'Rozbalit okruh'}
                  onClick={() => setOpen((o) => ({ ...o, [ch.topic.id]: !expanded }))}
                >
                  <Chevron size={16} aria-hidden="true" />
                </button>
                <a
                  href={`#${ch.anchor}`}
                  onClick={(ev) => {
                    ev.preventDefault();
                    onJump({ id: ch.anchor, text: ch.topic.name, level: 0, topicId: ch.topic.id });
                  }}
                  aria-current={active === ch.anchor ? 'location' : undefined}
                  className={`min-w-0 flex-1 rounded py-0.5 font-semibold hover:text-accent ${activeTopic === ch.topic.id ? 'text-text' : 'text-muted'}`}
                >
                  {ch.topic.name}
                </a>
              </div>
              {expanded && (
                <ul id={listId} className="mt-0.5 mb-2 ml-2.5 space-y-0.5 border-l border-border">
                  {ch.sections.map((s) => (
                    <li key={s.note.id}>
                      {link({ id: s.anchor, text: s.note.title, level: 1, topicId: ch.topic.id, noteId: s.note.id }, 'pl-3 font-medium')}
                      {s.headings.length > 0 && (
                        <ul>
                          {s.headings.map((h) => (
                            <li key={h.id}>{link(h, h.level === 2 ? 'pl-6' : 'pl-8 text-[13px]')}</li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
