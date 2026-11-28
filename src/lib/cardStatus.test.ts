import { describe, expect, it } from 'vitest';
import { cardStatus, readinessPercent, statusBreakdown } from './cardStatus';
import type { ReviewState } from './model';

const st = (cardId: string, intervalDays: number, reps = 1): ReviewState => ({
  cardId,
  ease: 2.5,
  intervalDays,
  reps,
  lapses: 0,
  dueDay: '2026-01-01',
  lastReviewedAt: 1,
  state: 'review',
});

describe('stav karty', () => {
  it('bez stavu je nová', () => {
    expect(cardStatus(undefined)).toBe('new');
  });
  it('interval < 7 je rozpracovaná, ≥ 7 naučená', () => {
    expect(cardStatus(st('a', 6))).toBe('learning');
    expect(cardStatus(st('a', 7))).toBe('learned');
  });
  it('po chybě (reps 0) s historií je rozpracovaná', () => {
    expect(cardStatus({ ...st('a', 0, 0), lapses: 1 })).toBe('learning');
  });
});

describe('připravenost', () => {
  it('rozpad a procenta', () => {
    const states = new Map([
      ['a', st('a', 10)],
      ['b', st('b', 2)],
      ['c', st('c', 30)],
    ]);
    const b = statusBreakdown(['a', 'b', 'c', 'd', 'e', 'f'], states);
    expect(b).toEqual({ total: 6, new: 3, learning: 1, learned: 2 });
    expect(readinessPercent(b)).toBe(33);
  });
  it('bez karet 0 %', () => {
    expect(readinessPercent({ total: 0, learned: 0 })).toBe(0);
  });
  it('zaokrouhlení', () => {
    expect(readinessPercent({ total: 3, learned: 2 })).toBe(67);
  });
});
