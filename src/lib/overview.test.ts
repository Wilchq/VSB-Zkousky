import { describe, expect, it } from 'vitest';
import { buildSubjectOverviews } from './overview';
import type { ReviewState, Subject } from './model';

const subject = (id: string): Subject => ({ id, name: id, color: 'blue', kind: 'subject', isSample: false, createdAt: 0 });
const state = (cardId: string, intervalDays: number): ReviewState => ({
  cardId,
  ease: 2.5,
  intervalDays,
  reps: 2,
  lapses: 0,
  dueDay: '2026-01-01',
  lastReviewedAt: 1,
  state: 'review',
});

describe('přehled předmětů', () => {
  it('počítá karty podle předmětu přes okruhy', () => {
    const result = buildSubjectOverviews(
      [subject('s1'), subject('s2')],
      [
        { id: 't1', subjectId: 's1', name: 'A', order: 0 },
        { id: 't2', subjectId: 's1', name: 'B', order: 1 },
        { id: 't3', subjectId: 's2', name: 'C', order: 0 },
      ],
      [
        { id: 'c1', topicId: 't1' },
        { id: 'c2', topicId: 't2' },
        { id: 'c3', topicId: 't2' },
        { id: 'c4', topicId: 't3' },
      ],
      new Map([
        ['c1', state('c1', 10)],
        ['c2', state('c2', 1)],
      ]),
    );
    expect(result[0].topicCount).toBe(2);
    expect(result[0].breakdown).toEqual({ total: 3, new: 1, learning: 1, learned: 1 });
    expect(result[0].readiness).toBe(33);
    expect(result[1].breakdown).toEqual({ total: 1, new: 1, learning: 0, learned: 0 });
  });
});
