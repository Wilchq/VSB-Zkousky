import { describe, expect, it } from 'vitest';
import { allocateByTopic, selectExamQuestions, selectQuizQuestions, type SelectableCard } from './questionSelect';
import { seededRng } from './shuffle';

const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);

describe('rozdělení otázek mezi okruhy', () => {
  it('poměrně, z každého okruhu aspoň jedna', () => {
    const a = allocateByTopic(new Map([['a', 30], ['b', 10], ['c', 2]]), 20);
    expect(sum(a)).toBe(20);
    expect(a.get('c')).toBeGreaterThanOrEqual(1);
    expect(a.get('a')).toBeGreaterThan(a.get('b')!);
  });
  it('nepřekročí počet karet v okruhu', () => {
    const a = allocateByTopic(new Map([['a', 3], ['b', 100]]), 50);
    expect(a.get('a')).toBeLessThanOrEqual(3);
    expect(sum(a)).toBe(50);
  });
  it('méně karet než požadováno = všechny', () => {
    expect(sum(allocateByTopic(new Map([['a', 3], ['b', 2]]), 20))).toBe(5);
  });
  it('méně otázek než okruhů = po jedné z části okruhů', () => {
    const a = allocateByTopic(new Map([['a', 5], ['b', 5], ['c', 5]]), 2);
    expect(sum(a)).toBe(2);
    expect([...a.values()].every((n) => n <= 1)).toBe(true);
  });
  it('rovnoměrně při stejných velikostech', () => {
    expect([...allocateByTopic(new Map([['a', 10], ['b', 10]]), 10).values()]).toEqual([5, 5]);
  });
});

const cards: SelectableCard[] = [
  ...Array.from({ length: 12 }, (_, i): SelectableCard => ({ id: `a${i}`, topicId: 'a', type: 'flashcard' })),
  ...Array.from({ length: 4 }, (_, i): SelectableCard => ({ id: `b${i}`, topicId: 'b', type: 'mcq' })),
  { id: 'c0', topicId: 'c', type: 'truefalse' },
];

describe('výběr otázek', () => {
  it('zkušební test: bez duplicit, správný počet, všechny okruhy', () => {
    const ids = selectExamQuestions(cards, 10, seededRng(3));
    expect(ids).toHaveLength(10);
    expect(new Set(ids).size).toBe(10);
    expect(ids.some((id) => id.startsWith('c'))).toBe(true);
    expect(ids.some((id) => id.startsWith('b'))).toBe(true);
  });
  it('kvíz: jen vybrané typy', () => {
    const ids = selectQuizQuestions(cards, ['mcq', 'truefalse'], 10, seededRng(1));
    expect(ids).toHaveLength(5);
    expect(ids.every((id) => !id.startsWith('a'))).toBe(true);
    expect(selectQuizQuestions(cards, ['flashcard'], 3, seededRng(1))).toHaveLength(3);
  });
});
