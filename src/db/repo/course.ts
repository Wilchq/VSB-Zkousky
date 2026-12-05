import type { AppDB } from '../db';
import { buildCourseOutline, type CourseOutline } from '../../lib/course/prompt';

/** Přepínač „Karty v denním opakování“ kurzu. */
export async function setCourseInReview(db: AppDB, subjectId: string, inReview: boolean): Promise<void> {
  await db.transaction('rw', db.subjects, async () => {
    const subject = await db.subjects.get(subjectId);
    if (!subject?.course) return;
    await db.subjects.update(subjectId, { course: { ...subject.course, inReview } });
  });
}

/** Osnova kurzu pro prompt „Doplnit modul“; null = kurz neexistuje. */
export async function loadCourseOutline(db: AppDB, subjectId: string): Promise<CourseOutline | null> {
  const subject = await db.subjects.get(subjectId);
  if (!subject) return null;
  const topics = await db.topics.where('subjectId').equals(subjectId).toArray();
  const topicIds = topics.map((t) => t.id);
  const [lessons, cards] = await Promise.all([db.lessons.where('subjectId').equals(subjectId).toArray(), db.cards.where('topicId').anyOf(topicIds).toArray()]);
  return buildCourseOutline(subject, topics, lessons, cards);
}
