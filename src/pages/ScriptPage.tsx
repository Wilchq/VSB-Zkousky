import { lazy, memo, Suspense, type CSSProperties, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { BookmarkCheck, Brain, ChevronDown, ChevronRight, ListTree, Pencil, Printer, Target, Upload, WandSparkles } from 'lucide-react';
import { db } from '../db/db';
import { useNoteHighlights, useSectionMarks, useSectionStates, useSubject, useSubjectNotes } from '../db/hooks';
import { applySectionMarkUpdates } from '../db/repo/sectionMarks';
import { applySectionStateUpdates } from '../db/repo/sectionStates';
import { CoverLayer } from '../components/cover/CoverLayer';
import { CoverToggle } from '../components/cover/CoverToggle';
import { useCoverShortcut } from '../components/cover/useCoverShortcut';
import { RecallDecorations } from '../components/script/RecallDecorations';
import { PreviousContent, PreviousToggle } from '../components/script/PreviousVersion';
import { useCoverStore } from '../store/cover';
import { placeSectionStates, recallSummary, recallUnits } from '../lib/recall';
import { currentTime } from '../components/clock';
import { scrollToHighlight } from '../components/highlights/jump';
import { HighlightedList } from '../components/script/HighlightedList';
import { PriorityControl } from '../components/script/PriorityControl';
import { SectionDecorations } from '../components/script/SectionDecorations';
import { setScriptPosition } from '../db/repo/content';
import { BackLink } from '../components/BackLink';
import { EmptyState } from '../components/EmptyState';
import { PageFallback } from '../components/Layout';
import { Markdown } from '../components/Markdown';
import { BookViewToggle } from '../components/book/BookViewToggle';
import { HighlightLayer } from '../components/highlights/HighlightLayer';
import { HighlightTools } from '../components/highlights/HighlightTools';
import { primeImageMeta } from '../components/images/imageUrls';
import { buttonClass } from '../components/styles';
import type { Highlight, Note, SectionMark, SectionPriority, SectionRecall, SectionState } from '../lib/model';
import { effectivePriorities, examSummary, noteSections, placeSectionMarks, type NoteSectionInfo, type SectionMarkUpdate } from '../lib/sections';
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
import { SourceText } from '../components/SourceText';

/** Jak dlouho po zastavení na sekci se uloží pozice čtení. */
const SAVE_DELAY_MS = 1200;
/** S jakým předstihem se poznámka vykreslí, než doputuje na obrazovku. */
const RENDER_MARGIN = '2500px 0px';
/** Kolik poznámek za / před místem čtení se v nečinnosti vykreslí předem. */
const PREFILL_AHEAD = 25;
const PREFILL_BEHIND = 8;
const IO_SUPPORTED = typeof IntersectionObserver !== 'undefined';
const NO_HIGHLIGHTS: readonly Highlight[] = [];
const ReworkDialog = lazy(() => import('../components/script/ReworkDialog'));

type ScriptFilter = 'all' | 'exam' | 'notYet' | 'highlights';
const FILTERS: { value: ScriptFilter; label: string }[] = [
  { value: 'all', label: 'Vše' },
  { value: 'exam', label: 'Jen na zkoušku' },
  { value: 'notYet', label: 'Jen ještě neumím' },
  { value: 'highlights', label: 'Jen zvýrazněné' },
];

/** Stav vybavování sekcí jedné poznámky (režim zakrytí); `sig` pro memo sekce. */
interface NoteRecall {
  sig: string;
  units: NoteSectionInfo[];
  status: Map<string, SectionRecall>;
  /** Všechny jednotky poznámky jsou „Umím“ (filtr „Jen ještě neumím“ ji skryje). */
  allKnown: boolean;
}

/** Stavy sekcí všech poznámek: ukotvení podle nadpisu, jednotky Umím / Ještě ne, změny k uložení. */
function computeRecall(perNote: ReadonlyMap<string, NoteMarks>, states: readonly SectionState[]) {
  const byNote = new Map<string, SectionState[]>();
  for (const s of states) byNote.set(s.noteId, [...(byNote.get(s.noteId) ?? []), s]);
  const notes = new Map<string, NoteRecall>();
  const updates: SectionMarkUpdate[] = [];
  const allUnits: NoteSectionInfo[] = [];
  const allStatus = new Map<string, SectionRecall>();
  for (const [noteId, marks] of perNote) {
    const placed = placeSectionStates(marks.sections, byNote.get(noteId) ?? []);
    updates.push(...placed.updates);
    const units = recallUnits(marks.sections);
    allUnits.push(...units);
    placed.status.forEach((v, k) => allStatus.set(k, v));
    const sig = units.map((u) => `${u.key}:${placed.status.get(u.key) ?? ''}`).join('|');
    notes.set(noteId, { sig, units, status: placed.status, allKnown: units.length > 0 && units.every((u) => placed.status.get(u.key) === 'known') });
  }
  return { notes, updates, allUnits, allStatus };
}

/** Priority sekcí jedné poznámky; `sig` se mění jen se změnou priorit této poznámky (memo sekcí). */
interface NoteMarks {
  sig: string;
  sections: NoteSectionInfo[];
  own: Map<string, SectionPriority>;
  effective: Map<string, SectionPriority | null>;
  hasExam: boolean;
}

/** Priority všech sekcí skript: ukotvení uložených priorit, dědění a změny k uložení. */
function computePriorities(notes: readonly Note[], marks: readonly SectionMark[]) {
  const marksByNote = new Map<string, SectionMark[]>();
  for (const m of marks) marksByNote.set(m.noteId, [...(marksByNote.get(m.noteId) ?? []), m]);
  const perNote = new Map<string, NoteMarks>();
  const updates: SectionMarkUpdate[] = [];
  const all: NoteSectionInfo[] = [];
  const allEffective = new Map<string, SectionPriority | null>();
  for (const note of notes) {
    const sections = noteSections(note);
    const placed = placeSectionMarks(sections, marksByNote.get(note.id) ?? []);
    updates.push(...placed.updates);
    const effective = effectivePriorities(sections, placed.own);
    effective.forEach((v, k) => allEffective.set(k, v));
    all.push(...sections);
    const sig = sections.map((x) => `${x.key}:${placed.own.get(x.key) ?? ''}:${effective.get(x.key) ?? ''}`).join('|');
    perNote.set(note.id, { sig, sections, own: placed.own, effective, hasExam: sections.some((x) => effective.get(x.key) === 'exam') });
  }
  return { perNote, updates, all, effective: allEffective };
}

/**
 * Aktuální sekce mimo stav stránky: při posouvání se překreslí jen obsah vlevo, ne celý text skript.
 */
interface ActiveStore {
  get: () => string | null;
  set: (id: string | null) => void;
  subscribe: (listener: () => void) => () => void;
}

function createActiveStore(): ActiveStore {
  let value: string | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (id) => {
      if (id === value) return;
      value = id;
      listeners.forEach((l) => l());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const useActive = (store: ActiveStore) => useSyncExternalStore(store.subscribe, store.get);

/** Množina vykreslených poznámek doplněná o další (stejný objekt, když nepřibylo nic). */
function withNotes(prev: ReadonlySet<string>, noteIds: string[]): ReadonlySet<string> {
  const add = noteIds.filter((id) => !prev.has(id));
  if (add.length === 0) return prev;
  const next = new Set(prev);
  add.forEach((id) => next.add(id));
  return next;
}

type IdleHandle = { cancel: () => void };
/** requestIdleCallback s náhradou pro prohlížeče bez něj. */
function whenIdle(fn: () => void): IdleHandle {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(fn, { timeout: 1500 });
    return { cancel: () => window.cancelIdleCallback(id) };
  }
  const id = window.setTimeout(fn, 120);
  return { cancel: () => window.clearTimeout(id) };
}

/**
 * Skripta: všechny poznámky předmětu jako jeden souvislý text (okruh = kapitola, poznámka = podkapitola).
 * Markdown se vykresluje líně po poznámkách (na obrazovce, s předstihem a postupně v nečinnosti),
 * obsah vlevo funguje i pro nevykreslené části.
 */
export default function ScriptPage() {
  const { subjectId } = useParams();
  const subject = useSubject(subjectId);
  const data = useSubjectNotes(subjectId);

  const chapters = useMemo(() => (data ? buildScript<Note>(data.topics, data.notes) : []), [data]);
  const toc = useMemo(() => scriptToc(chapters), [chapters]);
  const noteOrder = useMemo(() => chapters.flatMap((ch) => ch.sections.map((s) => s.note.id)), [chapters]);
  const [store] = useState(createActiveStore);
  const highlights = useNoteHighlights(noteOrder);
  const allNotes = useMemo(() => chapters.flatMap((ch) => ch.sections.map((s) => s.note)), [chapters]);
  const noteTitle = useCallback((noteId: string) => allNotes.find((n) => n.id === noteId)?.title ?? '', [allNotes]);
  const topicOfNote = useMemo(() => new Map(allNotes.map((n) => [n.id, n.topicId])), [allNotes]);
  // „Přepracovat do nové podoby“: okruh, pro který je otevřený dialog s promptem.
  const [rework, setRework] = useState<ScriptChapter<Note> | null>(null);
  const reworkNotes = useMemo(() => rework?.sections.map((s) => s.note) ?? [], [rework]);

  // Vymezení na zkoušku: priority sekcí, dědění, souhrn.
  const marks = useSectionMarks(noteOrder);
  const priorities = useMemo(() => computePriorities(allNotes, marks ?? []), [allNotes, marks]);
  useEffect(() => {
    if (priorities.updates.length > 0) void applySectionMarkUpdates(db, priorities.updates, currentTime());
  }, [priorities.updates]);
  const summary = useMemo(() => examSummary(priorities.all, priorities.effective), [priorities]);
  // Režim zakrytí: stavy sekcí Umím / Ještě ne a souhrn.
  useCoverShortcut();
  const coverOn = useCoverStore((s) => s.on);
  const states = useSectionStates(noteOrder);
  const recall = useMemo(() => computeRecall(priorities.perNote, states ?? []), [priorities.perNote, states]);
  useEffect(() => {
    if (recall.updates.length > 0) void applySectionStateUpdates(db, recall.updates, currentTime());
  }, [recall.updates]);
  const recallSum = useMemo(() => recallSummary(recall.allUnits, recall.allStatus, priorities.effective), [recall, priorities.effective]);
  const examKeys = useMemo(() => new Set([...priorities.effective].filter(([, p]) => p === 'exam').map(([k]) => k)), [priorities]);
  const activeHighlights = useMemo(() => (highlights?.all ?? NO_HIGHLIGHTS).filter((h) => !h.lost), [highlights]);
  // Počty zvýraznění v obsahu: u poznámky všechna, u nadpisu ta ze sekce s tímto nadpisem.
  const hlCounts = useMemo(() => {
    const counts = new Map<string, number>();
    const add = (key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);
    for (const h of activeHighlights) {
      const info = priorities.perNote.get(h.noteId);
      if (!info) continue;
      add(info.sections[0].key);
      const sec = h.heading ? info.sections.find((x) => x.index >= 0 && x.heading === h.heading) : undefined;
      if (sec) add(sec.key);
    }
    return counts;
  }, [activeHighlights, priorities]);
  const [filter, setFilter] = useState<ScriptFilter>('all');

  // „Udělat kartu“ ze zvýraznění: editor karty v okruhu poznámky s odkazem zpět na místo ve skriptech.
  const cardLink = useCallback(
    (h: Highlight) => {
      const topicId = topicOfNote.get(h.noteId);
      if (!subjectId || !topicId) return null;
      const params = new URLSearchParams({
        answer: h.exact,
        question: h.comment ?? '',
        source: `Skripta – ${noteTitle(h.noteId)}`,
        back: `/book/${subjectId}/skripta?hl=${h.id}`,
        backLabel: 'Skripta',
      });
      return `/subjects/${subjectId}/topics/${topicId}/cards/new?${params}`;
    },
    [subjectId, topicOfNote, noteTitle],
  );

  // Rozměry obrázků předem – obrázek má místo rezervované hned a text pod ním neposkakuje.
  const [imagesReady, setImagesReady] = useState(false);
  useEffect(() => {
    if (!data) return;
    let cancelled = false;
    const refs = [...data.notes.values()].flat().flatMap((n) => n.imageRefs);
    void primeImageMeta(refs)
      .catch(() => undefined)
      .then(() => {
        if (!cancelled) setImagesReady(true);
      });
    // Renderer Markdownu (react-markdown + KaTeX) načíst hned, ne až u první poznámky.
    void import('../components/MarkdownRenderer');
    return () => {
      cancelled = true;
    };
  }, [data]);

  // Vykreslené poznámky (jednou vykreslená zůstává).
  const [rendered, setRendered] = useState<ReadonlySet<string>>(() => new Set());
  const [renderAll, setRenderAll] = useState(false);
  const renderNotes = useCallback((noteIds: string[]) => setRendered((prev) => withNotes(prev, noteIds)), []);

  // Jeden společný IntersectionObserver pro všechny nevykreslené poznámky.
  const [observer] = useState(() =>
    IO_SUPPORTED
      ? new IntersectionObserver(
          (entries) => {
            const hit = entries.filter((e) => e.isIntersecting).map((e) => (e.target as HTMLElement).dataset.note ?? '');
            if (hit.some(Boolean)) setRendered((prev) => withNotes(prev, hit.filter(Boolean)));
          },
          { rootMargin: RENDER_MARGIN },
        )
      : null,
  );
  useEffect(() => () => observer?.disconnect(), [observer]);

  // Poznámka, ve které se právě čte (stránka se překreslí jen při přechodu do jiné poznámky).
  const noteOfEntry = useMemo(() => new Map(toc.map((e, i) => [e.id, e.noteId ?? toc[i + 1]?.noteId ?? null])), [toc]);
  // (u kapitoly její první poznámka)
  const activeNote = useSyncExternalStore(store.subscribe, () => noteOfEntry.get(store.get() ?? '') ?? null);

  // V nečinnosti postupně vykreslit další poznámky – nejdřív ty za aktuálním místem čtení.
  useEffect(() => {
    if (!imagesReady || renderAll || rendered.size >= noteOrder.length) return;
    const handle = whenIdle(() => {
      const from = Math.max(0, activeNote ? noteOrder.indexOf(activeNote) : 0);
      // Jen okno kolem místa čtení – obrázky celého předmětu se do paměti nenačítají najednou.
      const next = [...noteOrder.slice(from, from + PREFILL_AHEAD), ...noteOrder.slice(Math.max(0, from - PREFILL_BEHIND), from).reverse()].find(
        (id) => !rendered.has(id),
      );
      if (next) renderNotes([next]);
    });
    return () => handle.cancel();
  }, [imagesReady, renderAll, rendered, noteOrder, activeNote, renderNotes]);

  // Skok z obsahu nebo „Pokračovat“: poznámku vykreslit a po vykreslení na ni přejít.
  const [pendingJump, setPendingJump] = useState<string | null>(null);
  const jumpTo = useCallback(
    (entry: ScriptTocEntry) => {
      if (entry.noteId) renderNotes([entry.noteId]);
      setPendingJump(entry.id);
    },
    [renderNotes],
  );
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

  // Skok na zvýraznění (seznam „Jen zvýrazněné“, odkaz zpět z editoru karty): poznámku vykreslit, pak posunout.
  const [pendingHighlight, setPendingHighlight] = useState<{ noteId: string; id: string } | null>(null);
  const jumpToHighlight = useCallback(
    (noteId: string, id: string) => {
      setFilter('all');
      renderNotes([noteId]);
      setPendingHighlight({ noteId, id });
    },
    [renderNotes],
  );
  useEffect(() => {
    if (!pendingHighlight) return;
    const { noteId, id } = pendingHighlight;
    return scrollToHighlight(noteId, id, () => document.getElementById(`note-${noteId}`)?.scrollIntoView({ block: 'start' }));
  }, [pendingHighlight]);
  const [searchParams, setSearchParams] = useSearchParams();
  const hlParam = searchParams.get('hl');
  // ?hl=<id> (návrat z editoru karty): skok se spustí jednou při vykreslení, parametr se pak z adresy odstraní.
  const [handledHl, setHandledHl] = useState<string | null>(null);
  if (hlParam && highlights && handledHl !== hlParam) {
    setHandledHl(hlParam);
    const target = highlights.all.find((h) => h.id === hlParam);
    if (target) jumpToHighlight(target.noteId, target.id);
  }
  useEffect(() => {
    if (hlParam && handledHl === hlParam) setSearchParams({}, { replace: true });
  }, [hlParam, handledHl, setSearchParams]);
  // ?sekce=<kotva> („Otevřít výklad“ z myšlenkové mapy): skok na poznámku nebo nadpis, jednou.
  const sectionParam = searchParams.get('sekce');
  const [handledSection, setHandledSection] = useState<string | null>(null);
  if (sectionParam && toc.length > 0 && handledSection !== sectionParam) {
    setHandledSection(sectionParam);
    const entry = toc.find((e) => e.id === sectionParam);
    if (entry) jumpTo(entry);
  }
  useEffect(() => {
    if (sectionParam && handledSection === sectionParam) setSearchParams({}, { replace: true });
  }, [sectionParam, handledSection, setSearchParams]);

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

  // „Pokračovat“ se počítá z pozice při otevření stránky, ne z právě ukládané.
  const [initialPosition, setInitialPosition] = useState<string | undefined | null>(null);
  if (initialPosition === null && subject !== undefined) setInitialPosition(subject?.scriptPosition);
  const resume = initialPosition ? continueTarget(initialPosition, toc) : null;

  if (subject === undefined || !data) return <PageFallback />;
  if (!subject) return <NotFoundPage />;

  const noteCount = noteOrder.length;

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
          {noteCount > 0 && (
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted" data-testid="exam-summary">
              <Target size={15} className="text-subject" aria-hidden="true" />
              <span>
                Na zkoušku: {summary.examSections} z {plural(summary.totalSections, WORDS.section)} · {plural(activeHighlights.length, WORDS.highlight)}
                {summary.examMinutes > 0 && <> · čtení sekcí na zkoušku asi {plural(summary.examMinutes, WORDS.minute)}</>}
              </span>
            </p>
          )}
          {noteCount > 0 && (coverOn || recallSum.known + recallSum.notYet > 0) && (
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted print:hidden" data-testid="recall-summary">
              <Brain size={15} className="text-subject" aria-hidden="true" />
              <span>
                Umím {recallSum.known} z {plural(recallSum.total, WORDS.section)}
                {recallSum.examOnly ? ' na zkoušku' : ''}
                {recallSum.notYet > 0 && <> · ještě ne {recallSum.notYet}</>}
              </span>
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <BookViewToggle subjectId={subject.id} view="script" />
          {noteCount > 0 && <CoverToggle />}
          {noteCount > 0 && (
            <div role="group" aria-label="Co zobrazit" className="inline-flex rounded-xl border border-border bg-surface-2 p-1">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={filter === f.value}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium ${filter === f.value ? 'bg-surface text-text shadow-sm' : 'text-muted hover:text-text'}`}
                  onClick={() => setFilter(f.value)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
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
          <ScrollTracker toc={toc} store={store} subjectId={subject.id} stored={subject.scriptPosition} />
          <DesktopToc chapters={chapters} toc={toc} store={store} onJump={jumpTo} examKeys={examKeys} hlCounts={hlCounts} />

          <article
            className={`prose-width min-w-0 flex-1 ${filter === 'exam' ? 'script-filter-exam' : ''} ${filter === 'notYet' ? 'script-filter-notyet' : ''}`}
          >
            <HighlightTools highlights={highlights?.all ?? NO_HIGHLIGHTS} noteTitle={noteTitle} cardLink={cardLink} />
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
                <ScriptToc chapters={chapters} toc={toc} store={store} onJump={jumpTo} examKeys={examKeys} hlCounts={hlCounts} />
              </div>
            </details>

            {filter === 'highlights' && <HighlightedList chapters={chapters} highlights={activeHighlights} onJump={jumpToHighlight} />}
            {filter === 'notYet' && recallSum.known + recallSum.notYet === 0 && (
              <p className="mb-6 rounded-xl border border-border bg-surface p-3 text-sm text-muted print:hidden">
                Zatím nemáš nic ohodnoceno. Zapni <strong>Zakrýt</strong> (klávesa Z), vybav si zakrytá slova a na konci sekce dej „Umím“ – ty sekce tady zmizí.
              </p>
            )}
            {filter === 'exam' && summary.examSections === 0 && (
              <EmptyState title="Zatím nic není označené „Na zkoušku“.">
                <p>U poznámky nebo nadpisu klikni na vlaječku na okraji a vyber „Na zkoušku“. Podsekce prioritu zdědí.</p>
              </EmptyState>
            )}
            {filter !== 'highlights' && chapters.map((ch) => (
              <section
                key={ch.topic.id}
                className="script-chapter mb-12"
                aria-labelledby={ch.anchor}
                hidden={
                  (filter === 'exam' && !ch.sections.some((s) => priorities.perNote.get(s.note.id)?.hasExam)) ||
                  (filter === 'notYet' && ch.sections.every((s) => recall.notes.get(s.note.id)?.allKnown))
                }
              >
                <div className="mb-5 flex items-end justify-between gap-3 border-b-2 border-subject pb-2">
                  <h2 id={ch.anchor} className="scroll-mt-6 text-2xl font-bold tracking-tight">
                    {ch.topic.name}
                  </h2>
                  <button
                    type="button"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-sm text-muted hover:bg-surface-2 hover:text-text print:hidden"
                    title="Přepracovat do nové podoby (prompt pro Clauda)"
                    aria-label={`Přepracovat okruh ${ch.topic.name} do nové podoby`}
                    onClick={() => setRework(ch)}
                  >
                    <WandSparkles size={15} aria-hidden="true" />
                    <span className="hidden sm:inline">Přepracovat do nové podoby</span>
                  </button>
                </div>
                {ch.sections.map((s) => (
                  <NoteSection
                    key={s.note.id}
                    section={s}
                    subjectId={subject.id}
                    topicId={ch.topic.id}
                    highlights={highlights?.get(s.note.id) ?? NO_HIGHLIGHTS}
                    marks={priorities.perNote.get(s.note.id)}
                    recall={recall.notes.get(s.note.id)}
                    examOnly={filter === 'exam'}
                    notYetOnly={filter === 'notYet'}
                    visible={renderAll || !IO_SUPPORTED || (imagesReady && rendered.has(s.note.id))}
                    observer={observer}
                  />
                ))}
              </section>
            ))}
          </article>
        </div>
      )}
      {rework && (
        <Suspense fallback={null}>
          <ReworkDialog subjectName={subject.name} topicName={rework.topic.name} notes={reworkNotes} onClose={() => setRework(null)} />
        </Suspense>
      )}
    </div>
  );
}

/** Kde se počítá „aktuální“ sekce: nadpis nad touto čarou (px od horního okraje okna). */
const ACTIVE_OFFSET = 120;

/**
 * Aktuální sekce skript. Kapitoly a poznámky se hledají půlením (jejich nadpisy jsou vždy v dokumentu),
 * nadpisy z Markdownu jen uvnitř nalezené poznámky – při posouvání se neměří stovky prvků
 * a nevynucuje se výpočet rozvržení poznámek mimo obrazovku (content-visibility).
 */
function useScriptActive(toc: ScriptTocEntry[]): string | null {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const outline = toc.filter((e) => e.level <= 1);
    const headingsOf = new Map<string, ScriptTocEntry[]>();
    for (const e of toc) if (e.level >= 2 && e.noteId) headingsOf.set(e.noteId, [...(headingsOf.get(e.noteId) ?? []), e]);
    const top = (id: string) => document.getElementById(id)?.getBoundingClientRect().top ?? Infinity;
    let frame = 0;
    const update = () => {
      frame = 0;
      // Poslední kapitola / poznámka, jejíž nadpis je nad čarou.
      let lo = 0;
      let hi = outline.length - 1;
      let found = -1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (top(outline[mid].id) <= ACTIVE_OFFSET) {
          found = mid;
          lo = mid + 1;
        } else hi = mid - 1;
      }
      let current = outline[Math.max(0, found)]?.id ?? null;
      const entry = outline[found];
      if (entry?.noteId) {
        for (const h of headingsOf.get(entry.noteId) ?? []) {
          const t = top(h.id);
          if (t > ACTIVE_OFFSET) break;
          if (t !== Infinity) current = h.id;
        }
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [toc]);
  return active;
}

/** Sleduje aktuální sekci (pro obsah) a ukládá pozici čtení; sám nic nevykresluje. */
function ScrollTracker({ toc, store, subjectId, stored }: { toc: ScriptTocEntry[]; store: ActiveStore; subjectId: string; stored: string | undefined }) {
  const active = useScriptActive(toc);
  useEffect(() => store.set(active), [active, store]);

  // Uloží se po chvíli na sekci, jen když čtenář sjel pod začátek stránky.
  const pending = useRef<string | null>(null);
  useEffect(() => {
    if (!active || active === stored || window.scrollY < 200) return;
    pending.current = active;
    const timer = setTimeout(() => {
      pending.current = null;
      void setScriptPosition(db, subjectId, active);
    }, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [active, stored, subjectId]);
  useEffect(
    () => () => {
      if (pending.current) void setScriptPosition(db, subjectId, pending.current);
    },
    [subjectId],
  );
  return null;
}

const NO_MARKS: NoteMarks = { sig: '', sections: [], own: new Map(), effective: new Map(), hasExam: false };
const NO_RECALL: NoteRecall = { sig: '', units: [], status: new Map(), allKnown: false };

/** Poznámka jako podkapitola; dokud se nevykreslí, drží odhadnutou výšku. */
const NoteSection = memo(
  function NoteSection({
    section,
    subjectId,
    topicId,
    highlights,
    marks = NO_MARKS,
    recall = NO_RECALL,
    examOnly,
    notYetOnly,
    visible,
    observer,
  }: {
    section: ScriptSection<Note>;
    subjectId: string;
    topicId: string;
    highlights: readonly Highlight[];
    marks?: NoteMarks;
    recall?: NoteRecall;
    examOnly: boolean;
    notYetOnly: boolean;
    visible: boolean;
    observer: IntersectionObserver | null;
  }) {
    const { note } = section;
    const ref = useRef<HTMLDivElement>(null);
    const [skippedOpen, setSkippedOpen] = useState(false);
    const [showPrevious, setShowPrevious] = useState(false);
    const previous = showPrevious ? note.previousContent : undefined;
    const noteInfo = marks.sections[0];
    const ownNote = noteInfo ? marks.own.get(noteInfo.key) : undefined;
    const collapsed = ownNote === 'skip' && !skippedOpen;
    const hidden = (examOnly && !marks.hasExam) || (notYetOnly && recall.allKnown);
    useEffect(() => {
      const el = ref.current;
      if (visible || collapsed || hidden || !el || !observer) return;
      observer.observe(el);
      return () => observer.unobserve(el);
    }, [visible, collapsed, hidden, observer]);

    return (
      <section
        className={`mb-10 ${ownNote === 'exam' ? 'script-exam-bar' : ''} ${ownNote === 'skip' ? 'script-skipped' : ''}`}
        aria-labelledby={section.anchor}
        data-note-eff={noteInfo && marks.effective.get(noteInfo.key) === 'exam' ? 'exam' : 'other'}
        hidden={hidden}
      >
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h3 id={section.anchor} className={`scroll-mt-6 text-xl font-bold ${ownNote === 'skip' ? 'text-muted' : ''}`}>
            {note.title}
            {ownNote === 'exam' && <span className="script-exam-label">Na zkoušku</span>}
          </h3>
          <div className="flex shrink-0 items-center gap-0.5 self-center">
            {note.previousContent !== undefined && <PreviousToggle note={note} on={showPrevious} onToggle={() => setShowPrevious((v) => !v)} />}
            {noteInfo && <PriorityControl section={noteInfo} own={ownNote} effective={marks.effective.get(noteInfo.key) ?? null} />}
            <Link
              to={`/subjects/${subjectId}/topics/${topicId}/notes/${note.id}`}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm text-muted hover:bg-surface-2 hover:text-text print:hidden"
              aria-label={`Upravit poznámku ${note.title}`}
              title="Upravit poznámku"
            >
              <Pencil size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
        {ownNote === 'skip' && (
          <button
            type="button"
            className="mb-3 inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-sm text-muted hover:bg-surface-2 hover:text-text print:hidden"
            aria-expanded={skippedOpen}
            onClick={() => setSkippedOpen((o) => !o)}
          >
            {skippedOpen ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}
            {skippedOpen ? 'Sbalit (nepotřebuju)' : 'Sbaleno – nepotřebuju. Zobrazit'}
          </button>
        )}
        {previous !== undefined && !collapsed && <PreviousContent note={note} />}
        {!collapsed && (
          <div
            ref={ref}
            hidden={previous !== undefined}
            data-note={note.id}
            className={visible ? 'script-note-body' : undefined}
            style={visible ? ({ '--script-est': `${estimateSectionHeight(note.content)}px` } as CSSProperties) : { minHeight: estimateSectionHeight(note.content) }}
          >
            {visible && (
              <SectionDecorations sections={marks.sections} own={marks.own} effective={marks.effective}>
                <RecallDecorations units={recall.units} status={recall.status}>
                  <CoverLayer content={note.content}>
                    <HighlightLayer noteId={note.id} content={note.content} highlights={highlights}>
                      <Markdown className="text-[17px]" headingIdPrefix={section.headingPrefix}>
                        {note.content}
                      </Markdown>
                    </HighlightLayer>
                  </CoverLayer>
                </RecallDecorations>
              </SectionDecorations>
            )}
          </div>
        )}
        {note.source && !collapsed && <p className="mt-3 text-sm text-muted">Zdroj: <SourceText source={note.source} /></p>}
      </section>
    );
  },
  // Priority se porovnávají podle podpisu – změna jinde ve skriptech sekci nepřekreslí.
  (prev, next) =>
    prev.section === next.section &&
    prev.subjectId === next.subjectId &&
    prev.topicId === next.topicId &&
    prev.highlights === next.highlights &&
    (prev.marks?.sig ?? '') === (next.marks?.sig ?? '') &&
    (prev.recall?.sig ?? '') === (next.recall?.sig ?? '') &&
    prev.examOnly === next.examOnly &&
    prev.notYetOnly === next.notYetOnly &&
    prev.visible === next.visible &&
    prev.observer === next.observer,
);

interface TocProps {
  chapters: ScriptChapter<Note>[];
  toc: ScriptTocEntry[];
  store: ActiveStore;
  onJump: (e: ScriptTocEntry) => void;
  /** Sekce na zkoušku (kotvy) a počty zvýraznění podle kotvy. */
  examKeys: ReadonlySet<string>;
  hlCounts: ReadonlyMap<string, number>;
}

/** Obsah vlevo (od 1280 px); aktuální položka zůstává vidět – posouvá se jen panel obsahu, ne stránka. */
const DesktopToc = memo(function DesktopToc(props: TocProps) {
  const ref = useRef<HTMLElement>(null);
  const active = useActive(props.store);
  useEffect(() => {
    const nav = ref.current;
    const item = nav?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!nav || !item || nav.offsetParent === null) return;
    const top = item.getBoundingClientRect().top - nav.getBoundingClientRect().top;
    if (top < 0 || top > nav.clientHeight - item.offsetHeight) nav.scrollTop += top - nav.clientHeight / 3;
  }, [active]);
  return (
    <nav ref={ref} aria-label="Obsah skript" className="sticky top-8 hidden max-h-[calc(100dvh-4rem)] w-72 shrink-0 self-start overflow-y-auto pb-4 xl:block print:!hidden">
      <ScriptToc {...props} />
    </nav>
  );
});

/** Obsah skript sbalitelný po okruzích; okruh s aktuální sekcí je rozbalený, dokud ho čtenář nesbalí. */
const ScriptToc = memo(function ScriptToc({ chapters, toc, store, onJump, examKeys, hlCounts }: TocProps) {
  const active = useActive(store);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const activeEntry = useMemo(() => toc.find((e) => e.id === active), [toc, active]);
  const activeTopic = activeEntry?.topicId;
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
      <span className="flex items-start gap-1.5">
        <span className="min-w-0 flex-1">{e.text}</span>
        {examKeys.has(e.id) && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-subject" title="Na zkoušku" aria-label="na zkoušku" role="img" />}
        {(hlCounts.get(e.id) ?? 0) > 0 && (
          <span className="shrink-0 rounded-full bg-surface-2 px-1.5 text-xs text-muted" title={plural(hlCounts.get(e.id) ?? 0, WORDS.highlight)}>
            <span aria-hidden="true">{hlCounts.get(e.id)}</span>
            <span className="sr-only">{plural(hlCounts.get(e.id) ?? 0, WORDS.highlight)}</span>
          </span>
        )}
      </span>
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
});
