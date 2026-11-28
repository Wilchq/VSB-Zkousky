import { describe, expect, it } from 'vitest';
import type { Rating, ReviewState } from './model';
import { dueDayFor, formatInterval, MAX_INTERVAL, previewIntervals, schedule } from './srs';
import { toStudyDay } from './studyDay';

const TODAY = '2026-03-10';
const NOW = 1_000;
const rate = (prev: ReviewState | undefined, rating: Rating, examDate?: string) =>
  schedule({ cardId: 'c', prev, rating, now: NOW, today: TODAY, examDate });

const st = (patch: Partial<ReviewState>): ReviewState => ({
  cardId: 'c',
  ease: 2.5,
  intervalDays: 0,
  reps: 0,
  lapses: 0,
  dueDay: TODAY,
  state: 'review',
  lastReviewedAt: 1,
  ...patch,
});

describe('SM-2 – nová karta (reps = 0)', () => {
  it('Znovu = znovu v tomto sezení', () => {
    const r = rate(undefined, 1);
    expect(r.again).toBe(true);
    expect(r.state).toMatchObject({ reps: 0, lapses: 0, intervalDays: 0, dueDay: TODAY, ease: 2.5, state: 'learning' });
  });
  it('Těžké 1 d, Dobré 1 d, Snadné 4 d', () => {
    expect(rate(undefined, 2).state).toMatchObject({ intervalDays: 1, dueDay: '2026-03-11', reps: 1, ease: 2.35 });
    expect(rate(undefined, 3).state).toMatchObject({ intervalDays: 1, dueDay: '2026-03-11', reps: 1, ease: 2.5 });
    expect(rate(undefined, 4).state).toMatchObject({ intervalDays: 4, dueDay: '2026-03-14', reps: 1, ease: 2.65 });
    expect(rate(undefined, 3).again).toBe(false);
  });
});

describe('SM-2 – reps = 1', () => {
  const prev = st({ reps: 1, intervalDays: 1 });
  it('Těžké 3 d, Dobré 6 d, Snadné 8 d', () => {
    expect(rate(prev, 2).state.intervalDays).toBe(3);
    expect(rate(prev, 3).state.intervalDays).toBe(6);
    expect(rate(prev, 4).state.intervalDays).toBe(8);
    expect(rate(prev, 3).state.reps).toBe(2);
  });
  it('Znovu = chyba', () => {
    expect(rate(prev, 1)).toMatchObject({ again: true, state: { reps: 0, lapses: 1, ease: 2.3, intervalDays: 0 } });
  });
});

describe('SM-2 – reps ≥ 2', () => {
  const prev = st({ reps: 3, intervalDays: 10, ease: 2.5 });
  it('Těžké max(I+1, round(I×1,2)), Dobré round(I×ease), Snadné round(I×ease×1,3)', () => {
    expect(rate(prev, 2).state.intervalDays).toBe(12);
    expect(rate(prev, 3).state.intervalDays).toBe(25);
    expect(rate(prev, 4).state.intervalDays).toBe(33);
  });
  it('vždy aspoň I+1', () => {
    const small = st({ reps: 2, intervalDays: 2, ease: 1.3 });
    expect(rate(small, 2).state.intervalDays).toBe(3); // round(2.4)=2 → 3
    expect(rate(small, 3).state.intervalDays).toBe(3); // round(2.6)=3
  });
  it('chyba a návrat: reps 0, lapses+1, ease −0,20, další úspěch podle prvního řádku', () => {
    const lapse = rate(prev, 1);
    expect(lapse.state).toMatchObject({ reps: 0, lapses: 1, ease: 2.3, intervalDays: 0, dueDay: TODAY });
    expect(lapse.again).toBe(true);
    const again = rate(lapse.state, 1);
    expect(again.state).toMatchObject({ lapses: 1, ease: 2.3 }); // opakované Znovu v sezení už nepenalizuje
    const back = rate(lapse.state, 3);
    expect(back.state).toMatchObject({ intervalDays: 1, reps: 1, lapses: 1 });
    expect(rate(lapse.state, 4).state.intervalDays).toBe(4);
  });
  it('minimum ease 1,3', () => {
    expect(rate(st({ reps: 3, intervalDays: 5, ease: 1.35 }), 1).state.ease).toBe(1.3);
    expect(rate(st({ reps: 3, intervalDays: 5, ease: 1.3 }), 2).state.ease).toBe(1.3);
  });
  it('maximum 365 dní', () => {
    expect(rate(st({ reps: 8, intervalDays: 300, ease: 2.5 }), 4).state.intervalDays).toBe(MAX_INTERVAL);
    expect(rate(st({ reps: 8, intervalDays: 365, ease: 2.5 }), 2).state.intervalDays).toBe(MAX_INTERVAL);
  });
});

describe('zkrácení kvůli zkoušce', () => {
  it('karta přijde nejpozději den před zkouškou, intervalDays zůstane nezkrácený', () => {
    const r = rate(st({ reps: 3, intervalDays: 10 }), 3, '2026-03-20');
    expect(r.state.intervalDays).toBe(25);
    expect(r.state.dueDay).toBe('2026-03-19');
  });
  it('minimálně zítra (zkouška zítra nebo dnes)', () => {
    expect(rate(st({ reps: 3, intervalDays: 10 }), 3, '2026-03-11').state.dueDay).toBe('2026-03-11');
    expect(dueDayFor(TODAY, 25, TODAY)).toBe('2026-04-04'); // zkouška dnes = už ne budoucí
  });
  it('kratší interval než do zkoušky se nemění; proběhlá zkouška se ignoruje', () => {
    expect(rate(undefined, 3, '2026-03-20').state.dueDay).toBe('2026-03-11');
    expect(rate(st({ reps: 3, intervalDays: 10 }), 3, '2026-03-01').state.dueDay).toBe('2026-04-04');
  });
  it('zkrácení neshodí kartu ze stavu „naučená“', () => {
    expect(rate(st({ reps: 3, intervalDays: 10 }), 3, '2026-03-12').state.intervalDays).toBeGreaterThanOrEqual(7);
  });
});

describe('náhled intervalů', () => {
  it('formát', () => {
    expect(formatInterval(0)).toBe('dnes');
    expect(formatInterval(1)).toBe('1 d');
    expect(formatInterval(13)).toBe('13 d');
    expect(formatInterval(14)).toBe('2 týd.');
    expect(formatInterval(21)).toBe('3 týd.');
    expect(formatInterval(60)).toBe('2 měs.');
    expect(formatInterval(365)).toBe('1 r.');
  });
  it('nová karta', () => {
    expect(previewIntervals('c', undefined, NOW, TODAY)).toEqual({ 1: 'dnes', 2: '1 d', 3: '1 d', 4: '4 d' });
  });
  it('se zkouškou ukazuje zkrácený termín', () => {
    expect(previewIntervals('c', st({ reps: 3, intervalDays: 10 }), NOW, TODAY, '2026-03-15')[3]).toBe('4 d');
  });
});

describe('hranice studijního dne', () => {
  it('ve 3:59 je to ještě předchozí den, ve 4:00 nový', () => {
    const before = new Date(2026, 2, 11, 3, 59).getTime();
    const after = new Date(2026, 2, 11, 4, 0).getTime();
    expect(toStudyDay(before, 4)).toBe('2026-03-10');
    expect(toStudyDay(after, 4)).toBe('2026-03-11');
    // karta naplánovaná na 11. 3. je ve 3:59 ještě „zítra“
    const r = rate(undefined, 3);
    expect(r.state.dueDay <= toStudyDay(before, 4)).toBe(false);
    expect(r.state.dueDay <= toStudyDay(after, 4)).toBe(true);
  });
});
