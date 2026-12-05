import type { AppDB } from '../db';
import { newId } from '../db';
import type { ActiveRun, Card, Rating, ReviewLog, ReviewState, Settings, StudySession, Subject } from '../../lib/model';
import { buildDailyQueue, countNewStartedToday, type DailyQueue } from '../../lib/queue';
import { schedule } from '../../lib/srs';
import { advanceRun, isSrsRunState, undoRun, type SrsRunState } from '../../lib/srsSession';
import { inDailyReview } from '../../lib/course/kind';

export const SRS_RUN_ID = 'srs';

interface QueueContext {
  subjects: Subject[];
  topicRank: Map<string, number>;
  topicSubject: Map<string, string>;
  cards: Card[];
  /** Předměty / kurzy mimo společné denní opakování (kurz s vypnutým přepínačem). */
  outOfReview: Set<string>;
  states: Map<string, ReviewState>;
  newStartedToday: number;
  heldLessons: Set<string>;
}

async function loadContext(db: AppDB, today: string): Promise<QueueContext> {
  const [subjects, topics, cards, states, todayLogs, lessonIds, released] = await Promise.all([
    db.subjects.toArray(),
    db.topics.toArray(),
    db.cards.toArray(),
    db.reviewStates.toArray(),
    db.reviewLogs.where('studyDay').equals(today).toArray(),
    db.lessons.toCollection().primaryKeys(),
    db.lessonProgress.filter((p) => p.cardsReleasedAt !== undefined).primaryKeys(),
  ]);
  const releasedSet = new Set(released);
  subjects.sort((a, b) => a.createdAt - b.createdAt);
  const subjectRank = new Map(subjects.map((s, i) => [s.id, i]));
  const topicRank = new Map(topics.map((t) => [t.id, (subjectRank.get(t.subjectId) ?? 0) * 10_000 + t.order]));
  return {
    subjects,
    topicRank,
    topicSubject: new Map(topics.map((t) => [t.id, t.subjectId])),
    cards,
    outOfReview: new Set(subjects.filter((s) => !inDailyReview(s)).map((s) => s.id)),
    states: new Map(states.map((s) => [s.cardId, s])),
    newStartedToday: countNewStartedToday(todayLogs, today),
    heldLessons: new Set(lessonIds.filter((id) => !releasedSet.has(id))),
  };
}

function queueFor(ctx: QueueContext, settings: Settings, today: string, subjectId?: string): DailyQueue {
  // Společná fronta vynechá kurzy s vypnutým „Karty v denním opakování“; vybraný kurz jde opakovat vždy.
  const cards = subjectId
    ? ctx.cards.filter((c) => ctx.topicSubject.get(c.topicId) === subjectId)
    : ctx.outOfReview.size
      ? ctx.cards.filter((c) => !ctx.outOfReview.has(ctx.topicSubject.get(c.topicId) ?? ''))
      : ctx.cards;
  return buildDailyQueue({
    cards,
    topicRank: ctx.topicRank,
    states: ctx.states,
    today,
    newCardsPerDay: settings.newCardsPerDay,
    maxReviewsPerDay: settings.maxReviewsPerDay,
    newStartedToday: ctx.newStartedToday,
    heldLessons: ctx.heldLessons,
  });
}

/** Dnešní fronta karet (všechny předměty nebo jeden). */
export async function loadDailyQueue(db: AppDB, settings: Settings, today: string, subjectId?: string): Promise<DailyQueue> {
  return queueFor(await loadContext(db, today), settings, today, subjectId);
}

export interface DueSummary {
  /** Celkem k opakování dnes (opakování + dostupné nové), napříč předměty. */
  total: number;
  bySubject: Map<string, { reviews: number; news: number }>;
}

/** Počty „k opakování dnes“ pro nástěnku. */
export async function loadDueSummary(db: AppDB, settings: Settings, today: string): Promise<DueSummary> {
  const ctx = await loadContext(db, today);
  const all = queueFor(ctx, settings, today);
  const bySubject = new Map<string, { reviews: number; news: number }>();
  for (const s of ctx.subjects) {
    const q = queueFor(ctx, settings, today, s.id);
    bySubject.set(s.id, { reviews: q.reviews.length, news: q.news.length });
  }
  return { total: all.reviews.length + all.news.length, bySubject };
}

/* ---------- Rozpracované sezení ---------- */

export async function loadSrsRun(db: AppDB): Promise<SrsRunState | null> {
  const run = await db.activeRuns.get(SRS_RUN_ID);
  return run && isSrsRunState(run.state) ? run.state : null;
}

export async function saveSrsRun(db: AppDB, state: SrsRunState, now: number): Promise<void> {
  const run: ActiveRun = { id: SRS_RUN_ID, kind: 'srs', state, updatedAt: now };
  await db.activeRuns.put(run);
}

export interface AnswerInput {
  card: Card;
  rating: Rating;
  now: number;
  today: string;
  durationMs: number;
}

/**
 * Uloží hodnocení karty: nový stav opakování, záznam odpovědi a posunuté sezení – v jedné transakci.
 */
export async function answerSrsCard(db: AppDB, run: SrsRunState, input: AnswerInput): Promise<SrsRunState> {
  const { card, rating, now, today, durationMs } = input;
  return db.transaction('rw', [db.reviewStates, db.reviewLogs, db.activeRuns, db.topics, db.subjects], async () => {
    const topic = await db.topics.get(card.topicId);
    const subject = topic ? await db.subjects.get(topic.subjectId) : undefined;
    const prevState = await db.reviewStates.get(card.id);
    const result = schedule({ cardId: card.id, prev: prevState, rating, now, today, examDate: subject?.examDate });
    const log: ReviewLog = {
      id: newId(),
      cardId: card.id,
      topicId: card.topicId,
      subjectId: subject?.id ?? '',
      timestamp: now,
      studyDay: today,
      mode: 'srs',
      rating,
      correct: rating > 1,
      wasNew: prevState === undefined,
      durationMs,
    };
    await db.reviewStates.put(result.state);
    await db.reviewLogs.add(log);
    const next = advanceRun(run, { cardId: card.id, prevState, logId: log.id, again: result.again, correct: rating > 1 });
    await saveSrsRun(db, next, now);
    return next;
  });
}

/** Vrátí poslední hodnocení: obnoví předchozí stav karty a smaže poslední záznam. */
export async function undoSrsAnswer(db: AppDB, run: SrsRunState, now: number): Promise<SrsRunState | null> {
  const undone = undoRun(run);
  if (!undone) return null;
  await db.transaction('rw', [db.reviewStates, db.reviewLogs, db.activeRuns], async () => {
    if (undone.entry.prevState) await db.reviewStates.put(undone.entry.prevState);
    else await db.reviewStates.delete(undone.entry.cardId);
    await db.reviewLogs.delete(undone.entry.logId);
    await saveSrsRun(db, undone.run, now);
  });
  return undone.run;
}

/** Ukončí sezení: uloží StudySession (pokud se něco hodnotilo) a smaže rozpracovaný stav. */
export async function finishSrsRun(db: AppDB, run: SrsRunState, now: number): Promise<void> {
  await db.transaction('rw', [db.studySessions, db.activeRuns], async () => {
    if (run.reviewed > 0) {
      const session: StudySession = {
        id: newId(),
        mode: 'srs',
        subjectId: run.subjectId,
        startedAt: run.startedAt,
        endedAt: now,
        cardsReviewed: run.reviewed,
        correctCount: run.correct,
      };
      await db.studySessions.add(session);
    }
    await db.activeRuns.delete(SRS_RUN_ID);
  });
}
