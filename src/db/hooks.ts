import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { buildSubjectOverviews, type SubjectOverview } from '../lib/overview';
import { computeStreaks, topicRows, weakestTopics, type TopicRow } from '../lib/stats';
import { addDays } from '../lib/studyDay';
import type { BlockResponse, Card, ExamAttempt, Highlight, SectionMark, SectionState, Lesson, LessonProgress, MapEdge, MapNode, MapResult, Note, ReviewState, Subject, Topic } from '../lib/model';
import { buildSubjectBook, type SubjectBook } from '../lib/lesson/book';
import type { ExamRunState, QuizRunState } from '../lib/practiceRun';
import { loadExamRun, loadQuizRun } from './repo/practice';
import type { SrsRunState } from '../lib/srsSession';
import { useSettingsStore } from '../store/settings';
import { inScope, onlySubjects, type SubjectScope } from '../lib/course/kind';
import { loadDueSummary, loadSrsRun, type DueSummary } from './repo/review';

/** Reaktivní dotazy do databáze (přepočítají se při každé změně dat). */

/** Předměty podle názvu; výchozí bez kurzů (kurzy: 'courses', obojí: 'all'). */
export function useSubjects(scope: SubjectScope = 'subjects'): Subject[] | undefined {
  return useLiveQuery(async () => (await db.subjects.orderBy('name').toArray()).filter((s) => inScope(s, scope)), [scope]);
}

export function useSubjectOverviews(): SubjectOverview[] | undefined {
  return useLiveQuery(async () => {
    const [subjects, topics, cards, states] = await Promise.all([
      db.subjects.toArray(),
      db.topics.toArray(),
      db.cards.toArray(),
      db.reviewStates.toArray(),
    ]);
    subjects.sort((a, b) => a.createdAt - b.createdAt);
    // Kurzy mají vlastní stránku – v přehledu předmětů (a nejbližších zkouškách) nejsou.
    return buildSubjectOverviews(onlySubjects(subjects), topics, cards, new Map(states.map((s) => [s.cardId, s])));
  });
}

export function useSubject(id: string | undefined): Subject | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.subjects.get(id)) ?? null) : null), [id]);
}

export function useTopics(subjectId: string | undefined): Topic[] | undefined {
  return useLiveQuery(
    async () => (subjectId ? (await db.topics.where('subjectId').equals(subjectId).toArray()).sort((a, b) => a.order - b.order) : []),
    [subjectId],
  );
}

export function useTopic(id: string | undefined): Topic | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.topics.get(id)) ?? null) : null), [id]);
}

export function useNotes(topicId: string | undefined): Note[] | undefined {
  return useLiveQuery(
    async () => (topicId ? (await db.notes.where('topicId').equals(topicId).toArray()).sort((a, b) => a.title.localeCompare(b.title, 'cs')) : []),
    [topicId],
  );
}

export function useCards(topicId: string | undefined): Card[] | undefined {
  return useLiveQuery(
    async () => (topicId ? (await db.cards.where('topicId').equals(topicId).toArray()).sort((a, b) => a.createdAt - b.createdAt) : []),
    [topicId],
  );
}

export function useReviewStates(cardIds: readonly string[] | undefined): Map<string, ReviewState> | undefined {
  const key = cardIds?.join(',') ?? '';
  return useLiveQuery(async () => {
    if (!cardIds || cardIds.length === 0) return new Map<string, ReviewState>();
    const states = await db.reviewStates.bulkGet([...cardIds]);
    return new Map(states.filter((s): s is ReviewState => !!s).map((s) => [s.cardId, s]));
  }, [key]);
}

/** Počty karet a poznámek po okruzích jednoho předmětu. */
export function useTopicCounts(subjectId: string | undefined): Map<string, { cards: number; notes: number }> | undefined {
  return useLiveQuery(async () => {
    const result = new Map<string, { cards: number; notes: number }>();
    if (!subjectId) return result;
    const topicIds = (await db.topics.where('subjectId').equals(subjectId).primaryKeys()) as string[];
    for (const id of topicIds) result.set(id, { cards: 0, notes: 0 });
    const [cards, notes] = await Promise.all([
      db.cards.where('topicId').anyOf(topicIds).toArray(),
      db.notes.where('topicId').anyOf(topicIds).toArray(),
    ]);
    for (const c of cards) result.get(c.topicId)!.cards++;
    for (const n of notes) result.get(n.topicId)!.notes++;
    return result;
  }, [subjectId]);
}

export function useCard(id: string | undefined): Card | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.cards.get(id)) ?? null) : null), [id]);
}

export function useNote(id: string | undefined): Note | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.notes.get(id)) ?? null) : null), [id]);
}

/** Počty karet k opakování dnes (celkem a po předmětech). */
export function useDueSummary(today: string): DueSummary | undefined {
  const newCardsPerDay = useSettingsStore((s) => s.settings.newCardsPerDay);
  const maxReviewsPerDay = useSettingsStore((s) => s.settings.maxReviewsPerDay);
  return useLiveQuery(
    () => loadDueSummary(db, { ...useSettingsStore.getState().settings, newCardsPerDay, maxReviewsPerDay }, today),
    [today, newCardsPerDay, maxReviewsPerDay],
  );
}

/** Rozpracované sezení opakování (jen z dnešního dne). */
export function useActiveSrsRun(today: string): SrsRunState | null | undefined {
  return useLiveQuery(async () => {
    const run = await loadSrsRun(db);
    return run && run.studyDay === today && run.position < run.queue.length ? run : null;
  }, [today]);
}

/** Rozpracovaný kvíz a test. */
export function useActivePracticeRuns(): { quiz: QuizRunState | null; exam: ExamRunState | null } | undefined {
  return useLiveQuery(async () => ({ quiz: await loadQuizRun(db), exam: await loadExamRun(db) }));
}

/** Historie zkušebních testů předmětu (nejnovější první). */
export function useExamAttempts(subjectId: string | undefined): ExamAttempt[] | undefined {
  return useLiveQuery(
    async () => (subjectId ? (await db.examAttempts.where('subjectId').equals(subjectId).toArray()).sort((a, b) => b.finishedAt - a.finishedAt) : []),
    [subjectId],
  );
}

/** Aktuální a nejdelší série dní učení. */
export function useStreak(today: string): { current: number; longest: number } | undefined {
  return useLiveQuery(async () => {
    const days = (await db.reviewLogs.orderBy('studyDay').uniqueKeys()) as string[];
    const readingDays = (await db.lessonActivity.orderBy('studyDay').uniqueKeys()) as string[];
    return computeStreaks([...days, ...readingDays], today);
  }, [today]);
}

/** Data pro nástěnku: kolik karet je dnes zopakováno a nejslabší okruhy za 30 dní. */
export function useDashboardStats(today: string): { reviewedToday: number; weak: (TopicRow & { topicName: string; subjectName: string })[] } | undefined {
  return useLiveQuery(async () => {
    const from = addDays(today, -29);
    const [todayLogs, recent, topics, subjects] = await Promise.all([
      db.reviewLogs.where('studyDay').equals(today).toArray(),
      db.reviewLogs.where('studyDay').between(from, today, true, true).toArray(),
      db.topics.toArray(),
      db.subjects.toArray(),
    ]);
    const topicName = new Map(topics.map((t) => [t.id, t.name]));
    const subjectName = new Map(subjects.map((s) => [s.id, s.name]));
    const rows = topicRows(topics, recent, new Map(), today);
    return {
      reviewedToday: todayLogs.filter((l) => l.mode === 'srs').length,
      weak: weakestTopics(rows).map((r) => ({ ...r, topicName: topicName.get(r.topicId) ?? '—', subjectName: subjectName.get(r.subjectId) ?? '—' })),
    };
  }, [today]);
}

/* ---------- Učebnice ---------- */

async function loadBooks(subjectId?: string, scope: SubjectScope = 'all'): Promise<SubjectBook[]> {
  const [subjects, topics, lessons, progress, lessonKeys, responses] = await Promise.all([
    subjectId ? db.subjects.where('id').equals(subjectId).toArray() : db.subjects.toArray(),
    subjectId ? db.topics.where('subjectId').equals(subjectId).toArray() : db.topics.toArray(),
    subjectId ? db.lessons.where('subjectId').equals(subjectId).toArray() : db.lessons.toArray(),
    subjectId ? db.lessonProgress.where('subjectId').equals(subjectId).toArray() : db.lessonProgress.toArray(),
    db.cards.orderBy('lessonId').keys(),
    db.blockResponses.toArray(),
  ]);
  const responsesByLesson = groupResponses(responses);
  const cardCounts = new Map<string, number>();
  for (const key of lessonKeys) cardCounts.set(String(key), (cardCounts.get(String(key)) ?? 0) + 1);
  const progressMap = new Map(progress.map((p) => [p.lessonId, p]));
  subjects.sort((a, b) => a.createdAt - b.createdAt);
  return subjects.filter((s) => inScope(s, scope)).map((s) => buildSubjectBook(s, topics, lessons, progressMap, cardCounts, responsesByLesson));
}

function groupResponses(responses: readonly BlockResponse[]): Map<string, Map<string, BlockResponse>> {
  const out = new Map<string, Map<string, BlockResponse>>();
  for (const r of responses) {
    let m = out.get(r.lessonId);
    if (!m) out.set(r.lessonId, (m = new Map()));
    m.set(r.blockKey, r);
  }
  return out;
}

/** Odpovědi bloků lekce podle blockKey. */
export function useBlockResponses(lessonId: string | undefined): Map<string, BlockResponse> | undefined {
  return useLiveQuery(async () => {
    if (!lessonId) return new Map<string, BlockResponse>();
    const rows = await db.blockResponses.where('lessonId').equals(lessonId).toArray();
    return new Map(rows.map((r) => [r.blockKey, r]));
  }, [lessonId]);
}

/** Cesty učení všech předmětů (bez kurzů; i bez lekcí – entries je pak prázdné). */
export function useBooks(): SubjectBook[] | undefined {
  return useLiveQuery(() => loadBooks(undefined, 'subjects'));
}

/** Cesty učení všech kurzů. */
export function useCourseBooks(): SubjectBook[] | undefined {
  return useLiveQuery(() => loadBooks(undefined, 'courses'));
}

/** Cesta učení jednoho předmětu; null = předmět neexistuje. */
export function useSubjectBook(subjectId: string | undefined): SubjectBook | null | undefined {
  return useLiveQuery(async () => (subjectId ? ((await loadBooks(subjectId))[0] ?? null) : null), [subjectId]);
}

export interface LessonView {
  lesson: Lesson;
  subject: Subject;
  topic: Topic | undefined;
  progress: LessonProgress | undefined;
  /** Lekce předmětu (pro názvy předpokladů a návazností). */
  subjectLessons: Lesson[];
  subjectTopics: Topic[];
  subjectProgress: Map<string, LessonProgress>;
}

/** Data pro čtečku; null = lekce nebo předmět neexistuje. */
export function useLessonView(lessonId: string | undefined): LessonView | null | undefined {
  return useLiveQuery(async () => {
    if (!lessonId) return null;
    const lesson = await db.lessons.get(lessonId);
    if (!lesson) return null;
    const [subject, progress, subjectLessons, subjectTopics, subjectProgress] = await Promise.all([
      db.subjects.get(lesson.subjectId),
      db.lessonProgress.get(lesson.id),
      db.lessons.where('subjectId').equals(lesson.subjectId).toArray(),
      db.topics.where('subjectId').equals(lesson.subjectId).toArray(),
      db.lessonProgress.where('subjectId').equals(lesson.subjectId).toArray(),
    ]);
    if (!subject) return null;
    return {
      lesson,
      subject,
      topic: subjectTopics.find((t) => t.id === lesson.topicId),
      progress,
      subjectLessons,
      subjectTopics,
      subjectProgress: new Map(subjectProgress.map((p) => [p.lessonId, p])),
    };
  }, [lessonId]);
}

export interface SubjectNotes {
  topics: Topic[];
  notes: Map<string, Note[]>;
}

/** Okruhy a poznámky předmětu pro skripta (bez předmětu – uložení pozice čtení dotaz nespouští znovu). */
export function useSubjectNotes(subjectId: string | undefined): SubjectNotes | undefined {
  return useLiveQuery(async () => {
    if (!subjectId) return { topics: [], notes: new Map() };
    const topics = await db.topics.where('subjectId').equals(subjectId).toArray();
    const all = await db.notes.where('topicId').anyOf(topics.map((t) => t.id)).toArray();
    const notes = new Map<string, Note[]>();
    for (const n of all) notes.set(n.topicId, [...(notes.get(n.topicId) ?? []), n]);
    return { topics, notes };
  }, [subjectId]);
}

const NO_HIGHLIGHTS: readonly Highlight[] = [];

/**
 * Zvýraznění poznámek, seskupená po poznámkách a seřazená podle vytvoření. Pole poznámky, jejíž zvýraznění
 * se nezměnila, zůstává stejný objekt – sekce skript (memo) se tak při změně jinde nepřekreslují.
 */
export function useNoteHighlights(noteIds: readonly string[]): { get: (noteId: string) => readonly Highlight[]; all: readonly Highlight[] } | undefined {
  const [cache] = useState(() => new Map<string, readonly Highlight[]>());
  const key = noteIds.join(',');
  return useLiveQuery(async () => {
    const all = await db.highlights.where('noteId').anyOf(key ? key.split(',') : []).toArray();
    all.sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
    const grouped = new Map<string, Highlight[]>();
    for (const h of all) grouped.set(h.noteId, [...(grouped.get(h.noteId) ?? []), h]);
    for (const [noteId, list] of grouped) {
      const prev = cache.get(noteId);
      const same = prev && prev.length === list.length && prev.every((h, i) => h.id === list[i].id && h.updatedAt === list[i].updatedAt);
      if (!same) cache.set(noteId, list);
    }
    for (const noteId of [...cache.keys()]) if (!grouped.has(noteId)) cache.delete(noteId);
    return { get: (noteId: string) => cache.get(noteId) ?? NO_HIGHLIGHTS, all };
  }, [key, cache]);
}

/** Stavy vybavování sekcí poznámek (režim zakrytí: Umím / Ještě ne). */
export function useSectionStates(noteIds: readonly string[]): SectionState[] | undefined {
  const key = noteIds.join(',');
  return useLiveQuery(() => db.sectionStates.where('noteId').anyOf(key ? key.split(',') : []).toArray(), [key]);
}

/** Priority sekcí poznámek (vymezení na zkoušku). */
export function useSectionMarks(noteIds: readonly string[]): SectionMark[] | undefined {
  const key = noteIds.join(',');
  return useLiveQuery(() => db.sectionMarks.where('noteId').anyOf(key ? key.split(',') : []).toArray(), [key]);
}

export interface MapData {
  subject: Subject;
  topics: Topic[];
  lessons: Lesson[];
  notes: Note[];
  cards: Card[];
  mapNodes: MapNode[];
  mapEdges: MapEdge[];
  sectionMarks: SectionMark[];
}

/** Vše pro myšlenkovou mapu předmětu / kurzu; null = předmět neexistuje. */
export function useMapData(subjectId: string | undefined): MapData | null | undefined {
  return useLiveQuery(async () => {
    if (!subjectId) return null;
    const subject = await db.subjects.get(subjectId);
    if (!subject) return null;
    const topics = await db.topics.where('subjectId').equals(subjectId).toArray();
    const topicIds = topics.map((t) => t.id);
    const [lessons, notes, cards, mapNodes, mapEdges] = await Promise.all([
      db.lessons.where('subjectId').equals(subjectId).toArray(),
      db.notes.where('topicId').anyOf(topicIds).toArray(),
      db.cards.where('topicId').anyOf(topicIds).toArray(),
      db.mapNodes.where('subjectId').equals(subjectId).toArray(),
      db.mapEdges.where('subjectId').equals(subjectId).toArray(),
    ]);
    const sectionMarks = await db.sectionMarks.where('noteId').anyOf(notes.map((n) => n.id)).toArray();
    return { subject, topics, lessons, notes, cards, mapNodes, mapEdges, sectionMarks };
  }, [subjectId]);
}

/** Výsledky cvičení s mapou předmětu, nejnovější poslední. */
export function useMapResults(subjectId: string | undefined): MapResult[] | undefined {
  return useLiveQuery(async () => (subjectId ? (await db.mapResults.where('subjectId').equals(subjectId).sortBy('finishedAt')) : []), [subjectId]);
}
