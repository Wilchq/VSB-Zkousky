import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDB } from '../db';
import { MAX_READING_CHUNK_MS, openLesson, recordReading, saveLessonPosition, setLessonCompleted } from './lessons';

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
