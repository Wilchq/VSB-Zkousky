import { describe, expect, it } from 'vitest';
import type { ReviewState } from './model';
import { buildDailyQueue, countNewStartedToday, isHeldByLesson, reinsertAgain, siblingKey, spreadSiblings, type QueueCard } from './queue';

const TODAY = '2026-03-10';
const card = (id: string, topicId = 't1', createdAt = 0): QueueCard => ({ id, topicId, createdAt });
const state = (cardId: string, dueDay: string): ReviewState => ({
  cardId,
  ease: 2.5,
  intervalDays: 3,
  reps: 2,
  lapses: 0,
  dueDay,
  lastReviewedAt: 1,
  state: 'review',
});

const base = {
  topicRank: new Map([
    ['t1', 0],
    ['t2', 1],
  ]),
  today: TODAY,
  newCardsPerDay: 20,
  maxReviewsPerDay: 200,
  newStartedToday: 0,
};

describe('denní fronta', () => {
  it('napřed opakování (podle dueDay), pak nové podle pořadí okruhů a data vytvoření', () => {
    const q = buildDailyQueue({
      ...base,
      cards: [card('n2', 't2', 1), card('n1', 't1', 5), card('n0', 't1', 2), card('r1'), card('r2'), card('future')],
      states: new Map([
        ['r1', state('r1', '2026-03-10')],
        ['r2', state('r2', '2026-03-05')],
        ['future', state('future', '2026-03-11')],
      ]),
    });
    expect(q.reviews).toEqual(['r2', 'r1']);
    expect(q.news).toEqual(['n0', 'n1', 'n2']);
  });

  it('limit nových karet za den mínus dnes už začaté', () => {
    const cards = Array.from({ length: 30 }, (_, i) => card(`n${i}`, 't1', i));
    expect(buildDailyQueue({ ...base, cards, states: new Map(), newCardsPerDay: 20 }).news).toHaveLength(20);
    expect(buildDailyQueue({ ...base, cards, states: new Map(), newCardsPerDay: 20, newStartedToday: 15 }).news).toHaveLength(5);
    expect(buildDailyQueue({ ...base, cards, states: new Map(), newCardsPerDay: 20, newStartedToday: 25 }).news).toHaveLength(0);
  });

  it('limit opakování za den', () => {
    const cards = Array.from({ length: 10 }, (_, i) => card(`r${i}`));
    const states = new Map(cards.map((c) => [c.id, state(c.id, '2026-03-01')]));
    const q = buildDailyQueue({ ...base, cards, states, maxReviewsPerDay: 4 });
    expect(q.reviews).toHaveLength(4);
    expect(q.dueTotal).toBe(10);
  });

  it('karta po „Znovu“ (reps 0, dnes) se počítá k opakování, ne jako nová', () => {
    const q = buildDailyQueue({
      ...base,
      cards: [card('a')],
      states: new Map([['a', { ...state('a', TODAY), reps: 0, intervalDays: 0, state: 'learning' }]]),
    });
    expect(q.reviews).toEqual(['a']);
    expect(q.news).toEqual([]);
  });

  it('nové karty neuvolněné lekce čekají, opakování a karty bez lekce běží dál', () => {
    const q = buildDailyQueue({
      ...base,
      cards: [
        { ...card('held', 't1', 1), lessonId: 'L1' },
        { ...card('free', 't1', 2), lessonId: 'L2' },
        card('plain', 't1', 3),
        { ...card('started', 't1', 4), lessonId: 'L1' },
      ],
      states: new Map([['started', state('started', TODAY)]]),
      heldLessons: new Set(['L1']),
      newCardsPerDay: 1,
    });
    expect(q.reviews).toEqual(['started']);
    // držená karta nezabírá místo v limitu nových karet
    expect(q.news).toEqual(['free']);
  });

  it('isHeldByLesson', () => {
    expect(isHeldByLesson({ lessonId: 'L1' }, new Set(['L1']))).toBe(true);
    expect(isHeldByLesson({ lessonId: 'L2' }, new Set(['L1']))).toBe(false);
    expect(isHeldByLesson({}, new Set(['L1']))).toBe(false);
    expect(isHeldByLesson({ lessonId: 'L1' }, undefined)).toBe(false);
  });

  it('počet dnes začatých nových karet (různé karty, jen srs, jen dnes)', () => {
    const log = (cardId: string, wasNew: boolean, studyDay = TODAY, mode: 'srs' | 'quiz' = 'srs') => ({ cardId, wasNew, studyDay, mode });
    expect(countNewStartedToday([log('a', true), log('a', true), log('b', true), log('c', false), log('d', true, '2026-03-09'), log('e', true, TODAY, 'quiz')], TODAY)).toBe(2);
  });
});

describe('návrat karty „Znovu“ do sezení', () => {
  it('asi o 3 karty dál', () => {
    expect(reinsertAgain(['a', 'b', 'c', 'd', 'e', 'f'], 0, 'a')).toEqual(['a', 'b', 'c', 'd', 'a', 'e', 'f']);
  });
  it('nebo na konec, když zbývá méně karet', () => {
    expect(reinsertAgain(['a', 'b', 'c'], 1, 'b')).toEqual(['a', 'b', 'c', 'b']);
    expect(reinsertAgain(['a'], 0, 'a')).toEqual(['a', 'a']);
  });
});

describe('sourozenci doplňovačky', () => {
  it('klíč mají jen doplňovačky', () => {
    expect(siblingKey({ type: 'cloze', topicId: 't', question: 'A {{b}}' })).toBe('t\nA {{b}}');
    expect(siblingKey({ type: 'flashcard', topicId: 't', question: 'A' })).toBeUndefined();
  });

  it('rozprostře sourozence, aby nešli po sobě', () => {
    const key = (x: string) => (x.startsWith('c') ? 'c' : undefined);
    expect(spreadSiblings(['c1', 'c2', 'c3', 'a', 'b'], key)).toEqual(['c1', 'a', 'c2', 'b', 'c3']);
    expect(spreadSiblings(['c1', 'c2'], key)).toEqual(['c1', 'c2']);
    expect(spreadSiblings(['c1', 'a'], key, 'c')).toEqual(['a', 'c1']);
  });

  it('nové mezery jedné doplňovačky ve frontě nejdou po sobě', () => {
    const cloze = (id: string, createdAt: number): QueueCard => ({ id, topicId: 't', createdAt, type: 'cloze', question: 'X {{a}} {{b}}' });
    const q = buildDailyQueue({
      cards: [cloze('c1', 1), cloze('c2', 2), { id: 'f', topicId: 't', createdAt: 3 }],
      topicRank: new Map([['t', 0]]),
      states: new Map(),
      today: '2026-03-01',
      newCardsPerDay: 10,
      maxReviewsPerDay: 100,
      newStartedToday: 0,
    });
    expect(q.news).toEqual(['c1', 'f', 'c2']);
  });
});
