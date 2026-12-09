import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { BackLink } from '../components/BackLink';
import { EmptyState } from '../components/EmptyState';
import { PageFallback } from '../components/Layout';
import { Markdown } from '../components/Markdown';
import { useNoteHighlights, useNotes, useSectionStates, useSubject, useTopic } from '../db/hooks';
import { db } from '../db/db';
import { applySectionStateUpdates } from '../db/repo/sectionStates';
import { currentTime } from '../components/clock';
import { CoverLayer } from '../components/cover/CoverLayer';
import { PreviousContent, PreviousToggle } from '../components/script/PreviousVersion';
import { CoverToggle } from '../components/cover/CoverToggle';
import { useCoverShortcut } from '../components/cover/useCoverShortcut';
import { RecallDecorations } from '../components/script/RecallDecorations';
import { placeSectionStates, recallUnits } from '../lib/recall';
import { noteSections, type NoteSectionInfo } from '../lib/sections';
import { HighlightLayer } from '../components/highlights/HighlightLayer';
import { HighlightTools } from '../components/highlights/HighlightTools';
import { scrollToHighlight } from '../components/highlights/jump';
import type { Highlight, SectionRecall } from '../lib/model';
import { extractHeadings, headingId } from '../lib/toc';
import { compareScriptNotes } from '../lib/script';
import { useActiveSection } from '../components/useActiveSection';
import { SourceText } from '../components/SourceText';

const NO_STATUS: ReadonlyMap<string, SectionRecall> = new Map();
const NO_UNITS: NoteSectionInfo[] = [];

interface TocEntry {
  id: string;
  text: string;
  level: 1 | 2 | 3;
}

/** Režim čtení: všechny poznámky okruhu pod sebou, na širokém monitoru s obsahem vpravo. */
export default function NoteReaderPage() {
  const { subjectId, topicId } = useParams();
  const subject = useSubject(subjectId);
  const topic = useTopic(topicId);
  const unsorted = useNotes(topicId);
  // Stejné pořadí jako ve skriptech: importované podle id (pořadí z přednášky), ruční podle názvu.
  const notes = useMemo(() => unsorted && [...unsorted].sort(compareScriptNotes), [unsorted]);

  const toc = useMemo<TocEntry[]>(
    () =>
      (notes ?? []).flatMap((note) => [
        { id: `note-${note.id}`, text: note.title, level: 1 as const },
        ...extractHeadings(note.content).map((h) => ({ id: headingId(`n-${note.id}`, h.line), text: h.text, level: h.level })),
      ]),
    [notes],
  );
  const active = useActiveSection(toc.map((t) => t.id));
  const noteIds = useMemo(() => (notes ?? []).map((n) => n.id), [notes]);
  const highlights = useNoteHighlights(noteIds);
  // Režim zakrytí a stavy sekcí (stejné jako ve skriptech).
  useCoverShortcut();
  const states = useSectionStates(noteIds);
  const recall = useMemo(() => {
    const out = new Map<string, { units: ReturnType<typeof recallUnits>; status: ReturnType<typeof placeSectionStates>['status'] }>();
    const updates: ReturnType<typeof placeSectionStates>['updates'] = [];
    for (const note of notes ?? []) {
      const sections = noteSections(note);
      const placed = placeSectionStates(sections, (states ?? []).filter((s) => s.noteId === note.id));
      updates.push(...placed.updates);
      out.set(note.id, { units: recallUnits(sections), status: placed.status });
    }
    return { out, updates };
  }, [notes, states]);
  useEffect(() => {
    if (recall.updates.length > 0) void applySectionStateUpdates(db, recall.updates, currentTime());
  }, [recall.updates]);
  const noteTitle = useCallback((noteId: string) => notes?.find((n) => n.id === noteId)?.title ?? '', [notes]);
  const cardLink = useCallback(
    (h: Highlight) => {
      if (!subjectId || !topicId) return null;
      const params = new URLSearchParams({
        answer: h.exact,
        question: h.comment ?? '',
        source: `Poznámka – ${noteTitle(h.noteId)}`,
        back: `/subjects/${subjectId}/topics/${topicId}/read?hl=${h.id}`,
        backLabel: 'Čtení okruhu',
      });
      return `/subjects/${subjectId}/topics/${topicId}/cards/new?${params}`;
    },
    [subjectId, topicId, noteTitle],
  );
  // ?hl=<id> (návrat z editoru karty): po ukotvení posunout na zvýraznění.
  const [searchParams, setSearchParams] = useSearchParams();
  const hlParam = searchParams.get('hl');
  const [previousShown, setPreviousShown] = useState<ReadonlySet<string>>(() => new Set());
  const togglePrevious = (id: string) =>
    setPreviousShown((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const [hlTarget, setHlTarget] = useState<{ noteId: string; id: string } | null>(null);
  const [handledHl, setHandledHl] = useState<string | null>(null);
  if (hlParam && highlights && handledHl !== hlParam) {
    setHandledHl(hlParam);
    const target = highlights.all.find((h) => h.id === hlParam);
    if (target) setHlTarget({ noteId: target.noteId, id: target.id });
  }
  useEffect(() => {
    if (hlParam && handledHl === hlParam) setSearchParams({}, { replace: true });
  }, [hlParam, handledHl, setSearchParams]);
  useEffect(() => (hlTarget ? scrollToHighlight(hlTarget.noteId, hlTarget.id) : undefined), [hlTarget]);

  if (subject === undefined || topic === undefined || !notes) return <PageFallback />;
  if (!subject || !topic) return <EmptyState title="Okruh nenalezen" />;
  const base = `/subjects/${subject.id}/topics/${topic.id}`;

  return (
    <div className="mx-auto flex max-w-[calc(72ch+20rem)] gap-10">
      <article className="prose-width min-w-0 flex-1">
        <BackLink to={`${base}?tab=notes`} label={topic.name} />
        <p className="text-sm font-medium text-muted">{subject.name}</p>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-3xl font-bold tracking-tight">{topic.name}</h1>
          {notes.length > 0 && <CoverToggle />}
        </div>
        <HighlightTools highlights={highlights?.all ?? []} noteTitle={noteTitle} cardLink={cardLink} />
        {notes.length === 0 && <EmptyState title="Zatím tu nejsou žádné poznámky" />}
        {notes.map((note) => (
          <section key={note.id} className="mb-10">
            <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-border pb-2">
              <h2 id={`note-${note.id}`} className="scroll-mt-6 text-xl font-bold">
                {note.title}
              </h2>
              <div className="flex shrink-0 items-center gap-0.5">
                {note.previousContent !== undefined && <PreviousToggle note={note} on={previousShown.has(note.id)} onToggle={() => togglePrevious(note.id)} />}
                <Link
                  to={`${base}/notes/${note.id}`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-sm text-muted hover:bg-surface-2 hover:text-text"
                  aria-label={`Upravit poznámku ${note.title}`}
                  title="Upravit poznámku"
                >
                  <Pencil size={14} aria-hidden="true" />
                  Upravit
                </Link>
              </div>
            </div>
            {previousShown.has(note.id) && <PreviousContent note={note} />}
            <div hidden={previousShown.has(note.id)}>
              <RecallDecorations units={recall.out.get(note.id)?.units ?? NO_UNITS} status={recall.out.get(note.id)?.status ?? NO_STATUS}>
                <CoverLayer content={note.content}>
                  <HighlightLayer noteId={note.id} content={note.content} highlights={highlights?.get(note.id) ?? []}>
                    <Markdown className="text-[17px]" headingIdPrefix={`n-${note.id}`}>
                      {note.content}
                    </Markdown>
                  </HighlightLayer>
                </CoverLayer>
              </RecallDecorations>
            </div>
            {note.source && <p className="mt-3 text-sm text-muted">Zdroj: <SourceText source={note.source} /></p>}
          </section>
        ))}
      </article>

      {toc.length > 1 && (
        <nav aria-label="Obsah poznámek" className="sticky top-8 hidden max-h-[calc(100dvh-4rem)] w-64 shrink-0 self-start overflow-y-auto xl:block">
          <p className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Obsah</p>
          <ul className="space-y-0.5 border-l border-border text-sm">
            {toc.map((t) => (
              <li key={t.id}>
                <a
                  href={`#${t.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(t.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  aria-current={active === t.id ? 'location' : undefined}
                  className={`-ml-px block border-l-2 py-1 pr-2 hover:text-text ${t.level === 1 ? 'pl-3 font-semibold' : t.level === 2 ? 'pl-5' : 'pl-8 text-[13px]'} ${
                    active === t.id ? 'border-accent text-accent' : 'border-transparent text-muted'
                  }`}
                >
                  {t.text}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
