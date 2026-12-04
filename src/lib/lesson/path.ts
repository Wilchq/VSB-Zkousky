import type { LearningStyle, Lesson, LessonProgress } from '../model';

/**
 * Cesta učení předmětu a doporučení další lekce (zadání v3, sekce 6.1). Čisté funkce –
 * lekce, okruhy a postup dostávají jako parametry.
 */

export type LessonStatus = 'unread' | 'reading' | 'done';

export const LESSON_STATUS_LABELS: Record<LessonStatus, string> = { unread: 'nepřečteno', reading: 'rozečteno', done: 'dokončeno' };

export type PathLesson = Pick<Lesson, 'id' | 'topicId' | 'order' | 'createdAt' | 'prerequisites'>;
export type ProgressLike = Pick<LessonProgress, 'completedAt'> & Partial<Pick<LessonProgress, 'startedAt'>>;

export function lessonStatus(progress: ProgressLike | undefined): LessonStatus {
  if (!progress) return 'unread';
  if (progress.completedAt !== undefined) return 'done';
  // startedAt = 0: postup vznikl jen zařazením karet, lekce ještě nebyla otevřená.
  return progress.startedAt === 0 ? 'unread' : 'reading';
}

/** Lekce v pořadí cesty: podle pořadí okruhu, v okruhu podle order (a data vytvoření). Lekce neznámých okruhů na konci. */
export function orderPath<T extends Pick<Lesson, 'topicId' | 'order' | 'createdAt'>>(lessons: readonly T[], topicOrder: ReadonlyMap<string, number>): T[] {
  const rank = (l: T) => topicOrder.get(l.topicId) ?? Number.MAX_SAFE_INTEGER;
  return [...lessons].sort((a, b) => rank(a) - rank(b) || a.order - b.order || a.createdAt - b.createdAt);
}

export interface Recommendation<T> {
  lesson: T;
  /** „Pokračovat“ u rozečtené lekce, jinak „Začít“. */
  action: 'continue' | 'start';
}

/**
 * Další doporučená lekce: první nedokončená v cestě, jejíž existující předpoklady jsou dokončené;
 * když taková není, první nedokončená. Vše hotové → null.
 */
export function recommendNext<T extends PathLesson>(path: readonly T[], progress: ReadonlyMap<string, ProgressLike>): Recommendation<T> | null {
  const exists = new Set(path.map((l) => l.id));
  const done = (id: string) => lessonStatus(progress.get(id)) === 'done';
  const open = path.filter((l) => !done(l.id));
  if (open.length === 0) return null;
  const ready = open.find((l) => l.prerequisites.every((p) => !exists.has(p) || done(p)));
  const lesson = ready ?? open[0];
  return { lesson, action: lessonStatus(progress.get(lesson.id)) === 'reading' ? 'continue' : 'start' };
}

/** Nedokončené předpoklady lekce (jen ty, které existují) – pro „Doporučuju nejdřív: …“. */
export function missingPrerequisites<T extends PathLesson>(lesson: PathLesson, all: readonly T[], progress: ReadonlyMap<string, ProgressLike>): T[] {
  return lesson.prerequisites
    .map((id) => all.find((l) => l.id === id))
    .filter((l): l is T => !!l && lessonStatus(progress.get(l.id)) !== 'done');
}

/** Styl lekce: vlastní, jinak předmětu, jinak mix. */
export function effectiveStyle(lesson: { style?: LearningStyle }, subject: { style?: LearningStyle } | undefined): LearningStyle {
  return lesson.style ?? subject?.style ?? 'mix';
}

export function countDone(lessons: readonly { id: string }[], progress: ReadonlyMap<string, ProgressLike>): number {
  return lessons.filter((l) => lessonStatus(progress.get(l.id)) === 'done').length;
}
