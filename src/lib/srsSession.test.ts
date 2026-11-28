import { describe, expect, it } from 'vitest';
import { advanceRun, createRun, currentCardId, isFinished, isSrsRunState, pruneRun, remaining, undoRun } from './srsSession';

describe('sezení opakování', () => {
  it('odpovědi, Znovu a konec', () => {
    let run = createRun(['a', 'b', 'c'], '2026-03-10', 0);
    expect(currentCardId(run)).toBe('a');
    run = advanceRun(run, { cardId: 'a', logId: 'l1', again: true, correct: false });
    expect(run.queue).toEqual(['a', 'b', 'c', 'a']);
    expect(currentCardId(run)).toBe('b');
    run = advanceRun(run, { cardId: 'b', logId: 'l2', again: false, correct: true });
    run = advanceRun(run, { cardId: 'c', logId: 'l3', again: false, correct: true });
    expect(currentCardId(run)).toBe('a');
    expect(remaining(run)).toBe(1);
    run = advanceRun(run, { cardId: 'a', logId: 'l4', again: false, correct: true });
    expect(isFinished(run)).toBe(true);
    expect(run).toMatchObject({ reviewed: 4, correct: 3 });
  });

  it('Zpět vrátí frontu, pozici a počty', () => {
    let run = createRun(['a', 'b'], '2026-03-10', 0);
    run = advanceRun(run, { cardId: 'a', logId: 'l1', again: true, correct: false, prevState: undefined });
    const undone = undoRun(run);
    expect(undone?.entry).toMatchObject({ cardId: 'a', logId: 'l1' });
    expect(undone?.run).toMatchObject({ queue: ['a', 'b'], position: 0, reviewed: 0, correct: 0, history: [] });
    expect(undoRun(createRun([], '2026-03-10', 0))).toBeNull();
  });

  it('odstraní smazané karty jen z nezodpovězené části', () => {
    let run = createRun(['a', 'b', 'c'], '2026-03-10', 0);
    run = advanceRun(run, { cardId: 'a', logId: 'l1', again: false, correct: true });
    expect(pruneRun(run, new Set(['c'])).queue).toEqual(['a', 'c']);
  });

  it('rozpozná uložený stav', () => {
    expect(isSrsRunState(createRun(['a'], '2026-03-10', 0))).toBe(true);
    expect(isSrsRunState({ foo: 1 })).toBe(false);
  });
});
