import { describe, expect, it } from 'vitest';
import type { Lesson, LessonProgress, Subject, Topic } from '../model';
import { buildSubjectBook } from './book';

const subject: Subject = { id: 's', name: 'Bio', color: 'green', kind: 'subject', isSample: false, createdAt: 0, style: 'pamet' };
const topics: Topic[] = [
  { id: 't2', subjectId: 's', name: 'Druhý', order: 1 },
  { id: 't1', subjectId: 's', name: 'První', order: 0 },
];
const lesson = (id: string, topicId: string, order: number, extra: Partial<Lesson> = {}): Lesson => ({
  id,
  subjectId: 's',
  topicId,
  order,
  title: id,
  goals: ['g'],
  difficulty: 2,
  minutes: 10,
  prerequisites: [],
  followUps: [],
  pages: [
    { id: 'a', blocks: [{ type: 'text', content: 'x' }] },
    { id: 'b', blocks: [{ type: 'text', content: 'y' }] },
  ],
  imageRefs: [],
  createdAt: 0,
  updatedAt: 0,
  ...extra,
});
const prog = (lessonId: string, extra: Partial<LessonProgress> = {}): LessonProgress => ({ lessonId, subjectId: 's', startedAt: 1, lastOpenedAt: 1, readingMs: 0, ...extra });

describe('cesta učení předmětu', () => {
  it('pořadí, stavy, zbývající čas, doporučení a počty', () => {
    const lessons = [lesson('l3', 't2', 0, { prerequisites: ['l2'], style: 'porozumeni' }), lesson('l1', 't1', 0), lesson('l2', 't1', 1), lesson('jinde', 't1', 2, { subjectId: 'x' })];
    const progress = new Map([
      ['l1', prog('l1', { completedAt: 5 })],
      ['l2', prog('l2', { lastPageId: 'b' })],
    ]);
    const book = buildSubjectBook(subject, topics, lessons, progress, new Map([['l1', 4]]));
    expect(book.entries.map((e) => [e.lesson.id, e.number, e.status, e.topic?.name])).toEqual([
      ['l1', 1, 'done', 'První'],
      ['l2', 2, 'reading', 'První'],
      ['l3', 3, 'unread', 'Druhý'],
    ]);
    expect(book.entries.map((e) => e.remainingMinutes)).toEqual([0, 5, 10]);
    expect(book.remainingMinutes).toBe(15);
    expect(book.done).toBe(1);
    expect(book.reading).toBe(1);
    expect(book.style).toBe('pamet');
    expect(book.entries[2].style).toBe('porozumeni');
    expect(book.entries[2].missing.map((l) => l.id)).toEqual(['l2']);
    expect(book.entries[0].cards).toBe(4);
    expect(book.next?.lesson.lesson.id).toBe('l2');
    expect(book.next?.action).toBe('continue');
  });

  it('vše hotovo, předmět bez stylu = mix', () => {
    const book = buildSubjectBook({ ...subject, style: undefined }, topics, [lesson('l1', 't1', 0)], new Map([['l1', prog('l1', { completedAt: 1 })]]));
    expect(book.next).toBeNull();
    expect(book.remainingMinutes).toBe(0);
    expect(book.style).toBe('mix');
  });
});
