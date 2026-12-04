import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDB } from '../db';
import { lessonStatus } from '../../lib/lesson/path';
import { MAX_READING_CHUNK_MS, moveLesson, openLesson, saveLesson, recordReading, releaseLessonCards, saveBlockResponse, saveLessonPosition, setLessonCompleted } from './lessons';

let db: AppDB;
let n = 0;
beforeEach(() => {
  db = createDb(`progress-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});

const lesson = { id: 'l1', subjectId: 's1' };

describe('postup čtení lekce', () => {
  it('otevření, místo, dokončení a zpět', async () => {
    await openLesson(db, lesson, 10);
    expect(await db.lessonProgress.get('l1')).toEqual({ lessonId: 'l1', subjectId: 's1', startedAt: 10, lastOpenedAt: 10, readingMs: 0 });
    await openLesson(db, lesson, 20);
    expect(await db.lessonProgress.get('l1')).toMatchObject({ startedAt: 10, lastOpenedAt: 20 });
    await saveLessonPosition(db, lesson, 'b', 1, 30);
    expect(await db.lessonProgress.get('l1')).toMatchObject({ lastPageId: 'b', lastPageIndex: 1, lastOpenedAt: 30 });
    await setLessonCompleted(db, lesson, true, 40);
    expect((await db.lessonProgress.get('l1'))?.completedAt).toBe(40);
    await setLessonCompleted(db, lesson, false, 50);
    expect((await db.lessonProgress.get('l1'))?.completedAt).toBeUndefined();
    expect(await db.lessonProgress.get('l1')).toMatchObject({ lastPageId: 'b' });
  });

  it('čas čtení: k postupu i ke dni, s horní mezí a bez drobků', async () => {
    await recordReading(db, lesson, 60_000, '2026-01-01', 1);
    await recordReading(db, lesson, 30_000, '2026-01-01', 2);
    await recordReading(db, lesson, 10 * 60_000, '2026-01-02', 3);
    await recordReading(db, lesson, 500, '2026-01-03', 4);
    expect((await db.lessonProgress.get('l1'))?.readingMs).toBe(90_000 + MAX_READING_CHUNK_MS);
    expect(await db.lessonActivity.toArray()).toEqual([
      { id: '2026-01-01:l1', lessonId: 'l1', subjectId: 's1', studyDay: '2026-01-01', readingMs: 90_000 },
      { id: '2026-01-02:l1', lessonId: 'l1', subjectId: 's1', studyDay: '2026-01-02', readingMs: MAX_READING_CHUNK_MS },
    ]);
  });
});

describe('karty lekce a odpovědi bloků', () => {
  it('zařazení karet bez přečtení nechá lekci nepřečtenou, otevření ji rozečte', async () => {
    await releaseLessonCards(db, lesson, 100);
    const p = await db.lessonProgress.get('l1');
    expect(p).toMatchObject({ cardsReleasedAt: 100, startedAt: 0 });
    expect(lessonStatus(p)).toBe('unread');
    await releaseLessonCards(db, lesson, 200);
    expect((await db.lessonProgress.get('l1'))?.cardsReleasedAt).toBe(100);
    await openLesson(db, lesson, 300);
    const opened = await db.lessonProgress.get('l1');
    expect(opened).toMatchObject({ startedAt: 300, cardsReleasedAt: 100 });
    expect(lessonStatus(opened)).toBe('reading');
  });

  it('dokončení se zařazením karet (styl paměť)', async () => {
    await openLesson(db, lesson, 10);
    await setLessonCompleted(db, lesson, true, 20, true);
    expect(await db.lessonProgress.get('l1')).toMatchObject({ completedAt: 20, cardsReleasedAt: 20 });
  });

  it('odpověď bloku: uložení, doplnění a nový pokus', async () => {
    const input = { lessonId: 'l1', blockKey: 'b1', kind: 'ownWords' as const };
    await saveBlockResponse(db, input, { answerText: 'moje', revealed: true }, true, 1, '2026-01-01');
    await saveBlockResponse(db, input, { selfRating: 'castecne' }, false, 2, '2026-01-01');
    expect(await db.blockResponses.get('l1:b1')).toMatchObject({ answerText: 'moje', selfRating: 'castecne', attempts: 1 });
    await saveBlockResponse(db, input, { answerText: 'znovu', revealed: true }, true, 3, '2026-01-02');
    const r = await db.blockResponses.get('l1:b1');
    expect(r).toMatchObject({ answerText: 'znovu', attempts: 2 });
    expect(r?.selfRating).toBeUndefined();
  });
});

describe('editor lekce v databázi', () => {
  const content = (title: string) => ({ title, goals: ['cíl'], difficulty: 2 as const, pages: [{ id: 's1', blocks: [{ type: 'text' as const, content: 'x' }] }] });

  it('nová lekce na konec okruhu, úprava zachová pořadí, vazby jen na lekce předmětu', async () => {
    const a = await saveLesson(db, { subjectId: 's1', topicId: 't1', content: content('A'), prerequisites: [], followUps: [] }, 1);
    const b = await saveLesson(db, { subjectId: 's1', topicId: 't1', content: content('B'), prerequisites: [a, 'cizi', a], followUps: [] }, 2);
    expect((await db.lessons.get(b))).toMatchObject({ order: 1, prerequisites: [a], createdAt: 2 });
    await saveLesson(db, { id: b, subjectId: 's1', topicId: 't1', content: content('B2'), prerequisites: [b], followUps: [a] }, 3);
    expect(await db.lessons.get(b)).toMatchObject({ title: 'B2', order: 1, prerequisites: [], followUps: [a], createdAt: 2, updatedAt: 3 });
    // přesun do jiného okruhu = na jeho konec
    await saveLesson(db, { id: a, subjectId: 's1', topicId: 't2', content: content('A'), prerequisites: [], followUps: [] }, 4);
    expect(await db.lessons.get(a)).toMatchObject({ topicId: 't2', order: 0 });
  });

  it('posun lekce v okruhu', async () => {
    const ids = [];
    for (const t of ['A', 'B', 'C']) ids.push(await saveLesson(db, { subjectId: 's1', topicId: 't1', content: content(t), prerequisites: [], followUps: [] }, 1));
    await moveLesson(db, ids[2], -1);
    const order = (await db.lessons.where('topicId').equals('t1').sortBy('order')).map((l) => l.title);
    expect(order).toEqual(['A', 'C', 'B']);
    await moveLesson(db, ids[0], -1);
    expect((await db.lessons.where('topicId').equals('t1').sortBy('order')).map((l) => l.title)).toEqual(['A', 'C', 'B']);
  });
});
