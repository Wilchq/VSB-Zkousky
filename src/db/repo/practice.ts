import type { AppDB } from '../db';
import { newId } from '../db';
import { gradeFor } from '../../lib/grading';
import type { Card, CardType, ExamAttempt, GradeScale, ReviewLog, StudyMode, StudySession } from '../../lib/model';
import { buildQuestions, scoreQuestions } from '../../lib/practice';
import {
  createExamRun,
  createQuizRun,
  isExamRunState,
  isQuizRunState,
  type ExamRunState,
  type QuizRunState,
} from '../../lib/practiceRun';
import { selectExamQuestions, selectQuizQuestions } from '../../lib/questionSelect';
import { shuffle, type Rng } from '../../lib/shuffle';

export const QUIZ_RUN_ID = 'quiz';
export const EXAM_RUN_ID = 'exam';

async function subjectCards(db: AppDB, subjectId: string, topicIds?: readonly string[]): Promise<Card[]> {
  const topics = (await db.topics.where('subjectId').equals(subjectId).primaryKeys()) as string[];
  const allowed = topicIds && topicIds.length > 0 ? topics.filter((t) => topicIds.includes(t)) : topics;
  return db.cards.where('topicId').anyOf(allowed).toArray();
}

/* ---------- Kvíz ---------- */

export async function startQuiz(
  db: AppDB,
  opts: { subjectId: string; topicIds: string[]; types: CardType[]; count: number },
  now: number,
  rng: Rng,
): Promise<QuizRunState | null> {
  const cards = await subjectCards(db, opts.subjectId, opts.topicIds);
  const ids = selectQuizQuestions(cards, opts.types, opts.count, rng);
  return startQuizWithCards(db, opts.subjectId, ids, now, rng, cards);
}

/** Kvíz z daných karet (např. „Zopakovat jen chybné“). */
export async function startQuizWithCards(
  db: AppDB,
  subjectId: string,
  cardIds: string[],
  now: number,
  rng: Rng,
  preloaded?: Card[],
): Promise<QuizRunState | null> {
  const byId = new Map((preloaded ?? (await db.cards.bulkGet(cardIds)).filter((c): c is Card => !!c)).map((c) => [c.id, c]));
  const cards = shuffle(cardIds, rng)
    .map((id) => byId.get(id))
    .filter((c): c is Card => !!c);
  if (cards.length === 0) return null;
  const run = createQuizRun(subjectId, buildQuestions(cards, rng), now);
  await db.activeRuns.put({ id: QUIZ_RUN_ID, kind: 'quiz', state: run, updatedAt: now });
  return run;
}

export async function loadQuizRun(db: AppDB): Promise<QuizRunState | null> {
  const r = await db.activeRuns.get(QUIZ_RUN_ID);
  return r && isQuizRunState(r.state) ? r.state : null;
}

export async function loadExamRun(db: AppDB): Promise<ExamRunState | null> {
  const r = await db.activeRuns.get(EXAM_RUN_ID);
  return r && isExamRunState(r.state) ? r.state : null;
}

export async function saveRun(db: AppDB, id: typeof QUIZ_RUN_ID | typeof EXAM_RUN_ID, state: QuizRunState | ExamRunState, now: number) {
  await db.activeRuns.put({ id, kind: id, state, updatedAt: now });
}

function practiceLog(card: Card, subjectId: string, mode: StudyMode, correct: boolean, now: number, today: string, durationMs: number): ReviewLog {
  return {
    id: newId(),
    cardId: card.id,
    topicId: card.topicId,
    subjectId,
    timestamp: now,
    studyDay: today,
    mode,
    correct,
    wasNew: false,
    durationMs,
  };
}

/** Odpověď v kvízu: zapíše záznam (režim quiz) a uloží postup – plán opakování se NEMĚNÍ. */
export async function saveQuizAnswer(
  db: AppDB,
  run: QuizRunState,
  card: Card,
  correct: boolean,
  info: { now: number; today: string; durationMs: number },
): Promise<void> {
  await db.transaction('rw', [db.reviewLogs, db.activeRuns], async () => {
    await db.reviewLogs.add(practiceLog(card, run.subjectId, 'quiz', correct, info.now, info.today, info.durationMs));
    await saveRun(db, QUIZ_RUN_ID, run, info.now);
  });
}

async function saveSession(db: AppDB, mode: StudyMode, subjectId: string, startedAt: number, endedAt: number, reviewed: number, correct: number) {
  if (reviewed === 0) return;
  const session: StudySession = { id: newId(), mode, subjectId, startedAt, endedAt, cardsReviewed: reviewed, correctCount: correct };
  await db.studySessions.add(session);
}

export async function finishQuiz(db: AppDB, run: QuizRunState, now: number): Promise<void> {
  await db.transaction('rw', [db.studySessions, db.activeRuns], async () => {
    await saveSession(db, 'quiz', run.subjectId, run.startedAt, now, run.results.length, run.results.filter((r) => r.correct).length);
    await db.activeRuns.delete(QUIZ_RUN_ID);
  });
}

/* ---------- Zkušební test ---------- */

export async function countSubjectCards(db: AppDB, subjectId: string, topicIds?: string[]): Promise<number> {
  return (await subjectCards(db, subjectId, topicIds)).length;
}

export async function startExam(
  db: AppDB,
  opts: { subjectId: string; topicIds: string[]; count: number; minutes: number },
  now: number,
  rng: Rng,
): Promise<ExamRunState | null> {
  const cards = await subjectCards(db, opts.subjectId, opts.topicIds);
  const ids = selectExamQuestions(cards, opts.count, rng);
  if (ids.length === 0) return null;
  const byId = new Map(cards.map((c) => [c.id, c]));
  const run = createExamRun(opts.subjectId, buildQuestions(ids.map((id) => byId.get(id)!), rng), now, opts.minutes);
  await saveRun(db, EXAM_RUN_ID, run, now);
  return run;
}

/** Uloží výsledek testu (ExamAttempt + záznamy režimu exam) a smaže rozpracovaný stav. */
export async function finishExam(
  db: AppDB,
  run: ExamRunState,
  cards: ReadonlyMap<string, Card>,
  scale: GradeScale,
  now: number,
  today: string,
): Promise<ExamAttempt> {
  const { results, correctCount, percent } = scoreQuestions(
    run.questions,
    cards,
    run.answers.map((a) => a ?? undefined),
    run.selfEval.map((s) => s ?? undefined),
  );
  const finishedAt = Math.min(run.submittedAt ?? now, run.deadline);
  const attempt: ExamAttempt = {
    id: newId(),
    subjectId: run.subjectId,
    startedAt: run.startedAt,
    finishedAt,
    timeLimitMin: run.timeLimitMin,
    questionCount: results.length,
    correctCount,
    percent,
    grade: gradeFor(percent, scale),
    answers: results.map((r) => ({ cardId: r.cardId, correct: r.correct })),
  };
  const perQuestionMs = results.length ? Math.round((finishedAt - run.startedAt) / results.length) : 0;
  await db.transaction('rw', [db.examAttempts, db.reviewLogs, db.studySessions, db.activeRuns], async () => {
    await db.examAttempts.add(attempt);
    await db.reviewLogs.bulkAdd(
      results.map((r) => practiceLog(cards.get(r.cardId)!, run.subjectId, 'exam', r.correct, now, today, perQuestionMs)),
    );
    await saveSession(db, 'exam', run.subjectId, run.startedAt, finishedAt, results.length, correctCount);
    await db.activeRuns.delete(EXAM_RUN_ID);
  });
  return attempt;
}

export async function discardRun(db: AppDB, id: typeof QUIZ_RUN_ID | typeof EXAM_RUN_ID): Promise<void> {
  await db.activeRuns.delete(id);
}
