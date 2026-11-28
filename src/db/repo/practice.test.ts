import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDB } from '../db';
import { DEFAULT_GRADE_SCALE } from '../../lib/grading';
import { recordQuizAnswer, setExamAnswer, setSelfEval, submitExamRun } from '../../lib/practiceRun';
import { seededRng } from '../../lib/shuffle';
import { createCard, createSubject, createTopic } from './content';
import { finishExam, finishQuiz, loadExamRun, loadQuizRun, saveQuizAnswer, startExam, startQuiz } from './practice';

let db: AppDB;
let n = 0;
beforeEach(() => {
  db = createDb(`practice-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});

async function seed() {
  const s = await createSubject(db, { name: 'Bio', color: 'green' }, 0);
  const t1 = await createTopic(db, s.id, 'A');
  const t2 = await createTopic(db, s.id, 'B');
  for (let i = 0; i < 4; i++) await createCard(db, t1.id, { type: 'mcq', question: `M${i}`, options: ['x', 'y'], correctIndex: 1, tags: [] }, i);
  for (let i = 0; i < 2; i++) await createCard(db, t2.id, { type: 'open', question: `O${i}`, answer: 'a', tags: [] }, 10 + i);
  return { s, t1, t2 };
}

describe('kvíz v databázi', () => {
  it('neovlivní plán opakování, zapisuje záznamy režimu quiz', async () => {
    const { s } = await seed();
    let run = (await startQuiz(db, { subjectId: s.id, topicIds: [], types: ['mcq'], count: 3 }, 0, seededRng(1)))!;
    expect(run.questions).toHaveLength(3);
    const card = (await db.cards.get(run.questions[0].cardId))!;
    run = recordQuizAnswer(run, { cardId: card.id, correct: true, given: 'y' });
    await saveQuizAnswer(db, run, card, true, { now: 1, today: '2026-03-10', durationMs: 5 });
    expect(await db.reviewStates.count()).toBe(0);
    expect((await db.reviewLogs.toArray())[0]).toMatchObject({ mode: 'quiz', correct: true, wasNew: false });
    expect((await loadQuizRun(db))?.index).toBe(1);
    await finishQuiz(db, run, 2);
    expect(await loadQuizRun(db)).toBeNull();
    expect(await db.studySessions.count()).toBe(1);
  });
});

describe('zkušební test v databázi', () => {
  it('výběr napříč okruhy, výsledek, známka, záznamy', async () => {
    const { s } = await seed();
    let run = (await startExam(db, { subjectId: s.id, topicIds: [], count: 4, minutes: 30 }, 1000, seededRng(5)))!;
    expect(run.questions).toHaveLength(4);
    const cards = new Map((await db.cards.toArray()).map((c) => [c.id, c]));
    const topics = new Set(run.questions.map((q) => cards.get(q.cardId)!.topicId));
    expect(topics.size).toBe(2);
    // odpovědět všechno správně
    run.questions.forEach((q, i) => {
      const c = cards.get(q.cardId)!;
      run = setExamAnswer(run, i, c.type === 'mcq' ? { kind: 'choice', index: 1 } : { kind: 'text', text: 'moje' });
    });
    run = submitExamRun(run, 2000);
    run.questions.forEach((q, i) => {
      if (cards.get(q.cardId)!.type === 'open') run = setSelfEval(run, i, i % 2 === 0);
    });
    const attempt = await finishExam(db, run, cards, DEFAULT_GRADE_SCALE, 3000, '2026-03-10');
    expect(attempt.questionCount).toBe(4);
    expect(attempt.finishedAt).toBe(2000);
    expect(attempt.grade).toBe(attempt.percent >= 90 ? 1 : attempt.percent >= 75 ? 2 : attempt.percent >= 60 ? 3 : attempt.percent >= 45 ? 4 : 5);
    expect(await db.examAttempts.count()).toBe(1);
    expect((await db.reviewLogs.toArray()).every((l) => l.mode === 'exam')).toBe(true);
    expect(await loadExamRun(db)).toBeNull();
    expect(await db.reviewStates.count()).toBe(0);
  });
});
