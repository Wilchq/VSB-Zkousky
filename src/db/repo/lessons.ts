import type { AppDB } from '../db';
import type { Lesson, LessonActivity, LessonProgress } from '../../lib/model';

/** Postup čtení lekce (zadání v3, sekce 3.5 a 5.5). */

/** Maximum času, který se připíše najednou – ochrana před zapomenutou otevřenou kartou. */
export const MAX_READING_CHUNK_MS = 5 * 60_000;

function emptyProgress(lesson: Pick<Lesson, 'id' | 'subjectId'>, now: number): LessonProgress {
  return { lessonId: lesson.id, subjectId: lesson.subjectId, startedAt: now, lastOpenedAt: now, readingMs: 0 };
}

/** Otevření lekce: vytvoří postup (lekce je „rozečtená“), jinak aktualizuje čas otevření. */
export async function openLesson(db: AppDB, lesson: Pick<Lesson, 'id' | 'subjectId'>, now: number): Promise<void> {
  await db.transaction('rw', db.lessonProgress, async () => {
    const p = await db.lessonProgress.get(lesson.id);
    await db.lessonProgress.put(p ? { ...p, lastOpenedAt: now } : emptyProgress(lesson, now));
  });
}

/** Uloží místo, kde uživatel v lekci je. */
export async function saveLessonPosition(db: AppDB, lesson: Pick<Lesson, 'id' | 'subjectId'>, pageId: string, pageIndex: number | undefined, now: number): Promise<void> {
  await db.transaction('rw', db.lessonProgress, async () => {
    const p = (await db.lessonProgress.get(lesson.id)) ?? emptyProgress(lesson, now);
    await db.lessonProgress.put({ ...p, lastPageId: pageId, ...(pageIndex !== undefined && { lastPageIndex: pageIndex }), lastOpenedAt: now });
  });
}

/** Připíše čas čtení k postupu lekce i ke studijnímu dni (série dní, heatmapa). */
export async function recordReading(db: AppDB, lesson: Pick<Lesson, 'id' | 'subjectId'>, ms: number, studyDay: string, now: number): Promise<void> {
  const add = Math.min(Math.max(0, Math.round(ms)), MAX_READING_CHUNK_MS);
  if (add < 1000) return;
  await db.transaction('rw', db.lessonProgress, db.lessonActivity, async () => {
    const p = (await db.lessonProgress.get(lesson.id)) ?? emptyProgress(lesson, now);
    await db.lessonProgress.put({ ...p, readingMs: p.readingMs + add });
    const id = `${studyDay}:${lesson.id}`;
    const a = await db.lessonActivity.get(id);
    const activity: LessonActivity = a ? { ...a, readingMs: a.readingMs + add } : { id, lessonId: lesson.id, subjectId: lesson.subjectId, studyDay, readingMs: add };
    await db.lessonActivity.put(activity);
  });
}

/** Dokončení lekce (a zpět „Označit jako nedokončené“). */
export async function setLessonCompleted(db: AppDB, lesson: Pick<Lesson, 'id' | 'subjectId'>, completed: boolean, now: number): Promise<void> {
  await db.transaction('rw', db.lessonProgress, async () => {
    const p = (await db.lessonProgress.get(lesson.id)) ?? emptyProgress(lesson, now);
    const next: LessonProgress = { ...p };
    if (completed) next.completedAt = now;
    else delete next.completedAt;
    await db.lessonProgress.put(next);
  });
}
