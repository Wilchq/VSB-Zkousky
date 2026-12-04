import type { AppDB } from '../db';
import { newId } from '../db';
import { collectLessonImageRefs } from '../../lib/images';
import { deleteUnusedImages, imageTables } from './images';
import type { BlockResponse, Lesson, LessonActivity, LessonContent, LessonProgress, StudyDay } from '../../lib/model';
import { nextResponse, type ResponseInput, type ResponsePatch } from '../../lib/lesson/blocks';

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
    await db.lessonProgress.put(p ? { ...p, lastOpenedAt: now, startedAt: p.startedAt || now } : emptyProgress(lesson, now));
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

/**
 * Dokončení lekce (a zpět „Označit jako nedokončené“). `releaseCards` zároveň zařadí
 * karty lekce do opakování (styl „pamet“: jedna akce).
 */
export async function setLessonCompleted(db: AppDB, lesson: Pick<Lesson, 'id' | 'subjectId'>, completed: boolean, now: number, releaseCards = false): Promise<void> {
  await db.transaction('rw', db.lessonProgress, async () => {
    const p = (await db.lessonProgress.get(lesson.id)) ?? emptyProgress(lesson, now);
    const next: LessonProgress = { ...p };
    if (completed) next.completedAt = now;
    else delete next.completedAt;
    if (releaseCards && next.cardsReleasedAt === undefined) next.cardsReleasedAt = now;
    await db.lessonProgress.put(next);
  });
}

/**
 * Zařadí nové karty lekce do opakování (zadání v3, sekce 7.1). Jde i bez přečtení lekce –
 * postup se pak vytvoří, ale lekce zůstane „nepřečtená“ až do otevření (startedAt = 0).
 */
export async function releaseLessonCards(db: AppDB, lesson: Pick<Lesson, 'id' | 'subjectId'>, now: number): Promise<void> {
  await db.transaction('rw', db.lessonProgress, async () => {
    const p = await db.lessonProgress.get(lesson.id);
    if (p?.cardsReleasedAt !== undefined) return;
    await db.lessonProgress.put(p ? { ...p, cardsReleasedAt: now } : { ...emptyProgress(lesson, 0), cardsReleasedAt: now });
  });
}

/** Uloží odpověď interaktivního bloku (sekce 5.1): nový pokus přepíše předchozí odpověď. */
export async function saveBlockResponse(db: AppDB, input: ResponseInput, patch: ResponsePatch, newAttempt: boolean, now: number, studyDay: StudyDay): Promise<BlockResponse> {
  return db.transaction('rw', db.blockResponses, async () => {
    const id = `${input.lessonId}:${input.blockKey}`;
    const next = nextResponse(await db.blockResponses.get(id), input, patch, newAttempt, now, studyDay);
    await db.blockResponses.put(next);
    return next;
  });
}

/* ---------- Editor lekce (zadání v3, sekce 3.7) ---------- */

export interface LessonInput {
  id?: string;
  subjectId: string;
  topicId: string;
  content: LessonContent;
  prerequisites: string[];
  followUps: string[];
}

/**
 * Uloží lekci z editoru v jedné transakci: nová dostane místo na konci okruhu, při změně
 * okruhu se přesune na jeho konec. Přepočítá imageRefs a uklidí obrázky, na které už nic
 * neodkazuje. Vazby na lekce, které v předmětu nejsou, se vynechají.
 */
export async function saveLesson(db: AppDB, input: LessonInput, now: number): Promise<string> {
  return db.transaction('rw', [...imageTables(db), db.lessons], async () => {
    const siblings = await db.lessons.where('subjectId').equals(input.subjectId).toArray();
    const known = new Set(siblings.map((l) => l.id));
    const links = (ids: string[]) => [...new Set(ids)].filter((id) => known.has(id) && id !== input.id);
    const before = input.id ? await db.lessons.get(input.id) : undefined;
    const endOfTopic = () => Math.max(-1, ...siblings.filter((l) => l.topicId === input.topicId && l.id !== input.id).map((l) => l.order)) + 1;
    const lesson: Lesson = {
      ...input.content,
      id: before?.id ?? newId(),
      subjectId: input.subjectId,
      topicId: input.topicId,
      order: before && before.topicId === input.topicId ? before.order : endOfTopic(),
      prerequisites: links(input.prerequisites),
      followUps: links(input.followUps),
      imageRefs: collectLessonImageRefs(input.content),
      createdAt: before?.createdAt ?? now,
      updatedAt: now,
      ...(before?.sourceKey !== undefined && { sourceKey: before.sourceKey }),
    };
    await db.lessons.put(lesson);
    if (before) await deleteUnusedImages(db, before.imageRefs);
    return lesson.id;
  });
}

/** Posun lekce v cestě učení o jedno místo v rámci okruhu. */
export async function moveLesson(db: AppDB, id: string, direction: -1 | 1): Promise<void> {
  await db.transaction('rw', db.lessons, async () => {
    const lesson = await db.lessons.get(id);
    if (!lesson) return;
    const inTopic = (await db.lessons.where('topicId').equals(lesson.topicId).toArray()).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
    const index = inTopic.findIndex((l) => l.id === id);
    const other = inTopic[index + direction];
    if (!other) return;
    // Přečíslování zaručí unikátní pořadí i po starších datech se stejným order.
    const reordered = inTopic.map((l) => l.id);
    [reordered[index], reordered[index + direction]] = [reordered[index + direction], reordered[index]];
    await Promise.all(reordered.map((lid, order) => db.lessons.update(lid, { order })));
  });
}
