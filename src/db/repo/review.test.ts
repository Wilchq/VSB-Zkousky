import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDB } from '../db';
import { DEFAULT_SETTINGS } from '../../lib/model';
import { createRun } from '../../lib/srsSession';
import { createCard, createSubject, createTopic } from './content';
import { answerSrsCard, finishSrsRun, loadDailyQueue, loadDueSummary, loadSrsRun, saveSrsRun, undoSrsAnswer } from './review';

let db: AppDB;
let n = 0;
beforeEach(() => {
  db = createDb(`review-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});

const TODAY = '2026-03-10';
const NOW = 1_000_000;

async function seed(count = 3) {
  const s = await createSubject(db, { name: 'Bio', color: 'green', examDate: '2026-03-20' }, NOW);
  const t = await createTopic(db, s.id, 'Buňka');
  const cards = [];
  for (let i = 0; i < count; i++) cards.push(await createCard(db, t.id, { type: 'flashcard', question: `Q${i}`, answer: 'A', tags: [] }, NOW + i));
  return { s, t, cards };
}

describe('opakování v databázi', () => {
  it('fronta, odpověď, Zpět a konec sezení', async () => {
    const { s, cards } = await seed();
    const q = await loadDailyQueue(db, DEFAULT_SETTINGS, TODAY);
    expect(q.news).toEqual(cards.map((c) => c.id));

    let run = createRun(q.news, TODAY, NOW, s.id);
    await saveSrsRun(db, run, NOW);
    run = await answerSrsCard(db, run, { card: cards[0], rating: 1, now: NOW + 1, today: TODAY, durationMs: 500 });
    expect(run.queue).toHaveLength(4); // Znovu → zpět do sezení
    expect((await db.reviewStates.get(cards[0].id))?.state).toBe('learning');

    run = await answerSrsCard(db, run, { card: cards[1], rating: 3, now: NOW + 2, today: TODAY, durationMs: 500 });
    expect(await db.reviewLogs.count()).toBe(2);
    expect((await loadSrsRun(db))?.position).toBe(2);

    // Zpět: karta 1 je zase nová a záznam zmizel
    run = (await undoSrsAnswer(db, run, NOW + 3))!;
    expect(await db.reviewStates.get(cards[1].id)).toBeUndefined();
    expect(await db.reviewLogs.count()).toBe(1);
    expect(run.position).toBe(1);

    // Dnes začaté nové karty se odečtou od limitu
    const summary = await loadDueSummary(db, { ...DEFAULT_SETTINGS, newCardsPerDay: 2 }, TODAY);
    expect(summary.bySubject.get(s.id)).toEqual({ reviews: 1, news: 1 });

    await finishSrsRun(db, run, NOW + 10);
    expect(await loadSrsRun(db)).toBeNull();
    expect(await db.studySessions.count()).toBe(1);
  });

  it('datum zkoušky zkrátí termín', async () => {
    const { cards } = await seed(1);
    await db.reviewStates.put({ cardId: cards[0].id, ease: 2.5, intervalDays: 20, reps: 4, lapses: 0, dueDay: TODAY, state: 'review' });
    await answerSrsCard(db, createRun([cards[0].id], TODAY, NOW), { card: cards[0], rating: 3, now: NOW, today: TODAY, durationMs: 1 });
    expect(await db.reviewStates.get(cards[0].id)).toMatchObject({ intervalDays: 50, dueDay: '2026-03-19' });
  });
});
