import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { buildSubjectOverviews, type SubjectOverview } from '../lib/overview';
import { computeStreaks, topicRows, weakestTopics, type TopicRow } from '../lib/stats';
import { addDays } from '../lib/studyDay';
import type { Card, ExamAttempt, Note, ReviewState, Subject, Topic } from '../lib/model';
import type { ExamRunState, QuizRunState } from '../lib/practiceRun';
import { loadExamRun, loadQuizRun } from './repo/practice';
import type { SrsRunState } from '../lib/srsSession';
import { useSettingsStore } from '../store/settings';
import { loadDueSummary, loadSrsRun, type DueSummary } from './repo/review';

/** Reaktivní dotazy do databáze (přepočítají se při každé změně dat). */

export function useSubjects(): Subject[] | undefined {
  return useLiveQuery(() => db.subjects.orderBy('name').toArray());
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
    return buildSubjectOverviews(subjects, topics, cards, new Map(states.map((s) => [s.cardId, s])));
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
    return computeStreaks(days, today);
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
