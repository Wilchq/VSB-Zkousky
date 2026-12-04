import type { BlockResponse, LearningStyle, Lesson, LessonProgress, Subject, Topic } from '../model';
import { lessonResults } from './blocks';
import { estimateMinutes, remainingLessonMinutes } from './estimate';
import { effectiveStyle, lessonStatus, missingPrerequisites, orderPath, recommendNext, type LessonStatus, type Recommendation } from './path';

/** Přehled cesty učení předmětu pro UI (zadání v3, sekce 3.2–3.4). Čistá funkce. */

export interface BookEntry {
  lesson: Lesson;
  topic: Topic | undefined;
  /** Pořadí v cestě od 1. */
  number: number;
  status: LessonStatus;
  style: LearningStyle;
  minutes: number;
  remainingMinutes: number;
  /** Nedokončené předpoklady (doporučuju nejdřív). */
  missing: Lesson[];
  progress: LessonProgress | undefined;
  /** Počet karet navázaných na lekci. */
  cards: number;
  /** Skóre kontrolních bloků 0–1; null = nic zodpovězeno. */
  score: number | null;
}

export interface SubjectBook {
  subject: Subject;
  style: LearningStyle;
  entries: BookEntry[];
  done: number;
  reading: number;
  remainingMinutes: number;
  next: Recommendation<BookEntry> | null;
}

export function buildSubjectBook(
  subject: Subject,
  topics: readonly Topic[],
  lessons: readonly Lesson[],
  progress: ReadonlyMap<string, LessonProgress>,
  cardCounts: ReadonlyMap<string, number> = new Map(),
  responses: ReadonlyMap<string, ReadonlyMap<string, BlockResponse>> = new Map(),
): SubjectBook {
  const subjectTopics = topics.filter((t) => t.subjectId === subject.id);
  const topicById = new Map(subjectTopics.map((t) => [t.id, t]));
  const path = orderPath(
    lessons.filter((l) => l.subjectId === subject.id),
    new Map(subjectTopics.map((t) => [t.id, t.order])),
  );
  const entries = path.map((lesson, i): BookEntry => {
    const p = progress.get(lesson.id);
    const status = lessonStatus(p);
    const style = effectiveStyle(lesson, subject);
    const minutes = estimateMinutes(lesson, style);
    const pageIndex = p?.lastPageId ? lesson.pages.findIndex((pg) => pg.id === p.lastPageId) : 0;
    return {
      lesson,
      topic: topicById.get(lesson.topicId),
      number: i + 1,
      status,
      style,
      minutes,
      remainingMinutes: remainingLessonMinutes(minutes, lesson.pages.length, status, p?.lastPageId === 'konec' ? lesson.pages.length : Math.max(0, pageIndex)),
      missing: missingPrerequisites(lesson, path, progress),
      progress: p,
      cards: cardCounts.get(lesson.id) ?? 0,
      score: lessonResults(lesson.pages, responses.get(lesson.id) ?? new Map()).score,
    };
  });
  const byId = new Map(entries.map((e) => [e.lesson.id, e]));
  const rec = recommendNext(path, progress);
  return {
    subject,
    style: subject.style ?? 'mix',
    entries,
    done: entries.filter((e) => e.status === 'done').length,
    reading: entries.filter((e) => e.status === 'reading').length,
    remainingMinutes: entries.reduce((n, e) => n + e.remainingMinutes, 0),
    next: rec ? { lesson: byId.get(rec.lesson.id) as BookEntry, action: rec.action } : null,
  };
}
