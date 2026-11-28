import { describe, expect, it } from 'vitest';
import {
  createExamRun,
  createQuizRun,
  goTo,
  isExamRunState,
  isQuizFinished,
  isQuizRunState,
  recordQuizAnswer,
  setExamAnswer,
  setSelfEval,
  submitExamRun,
  toggleFlag,
} from './practiceRun';

describe('kvíz', () => {
  it('postup a konec', () => {
    let run = createQuizRun('s', [{ cardId: 'a' }, { cardId: 'b' }], 0);
    run = recordQuizAnswer(run, { cardId: 'a', correct: true, given: 'x' });
    expect(isQuizFinished(run)).toBe(false);
    run = recordQuizAnswer(run, { cardId: 'b', correct: false, given: '' });
    expect(isQuizFinished(run)).toBe(true);
    expect(isQuizRunState(run)).toBe(true);
  });
});

describe('zkušební test', () => {
  it('termín podle časového limitu', () => {
    expect(createExamRun('s', [{ cardId: 'a' }], 1000, 30).deadline).toBe(1000 + 30 * 60_000);
  });
  it('odpovědi, značky, navigace, odevzdání', () => {
    let run = createExamRun('s', [{ cardId: 'a' }, { cardId: 'b' }, { cardId: 'c' }], 0, 10);
    run = setExamAnswer(run, 1, { kind: 'choice', index: 2 });
    run = toggleFlag(run, 2);
    run = goTo(run, 9);
    expect(run.current).toBe(2);
    expect(run.answers).toEqual([null, { kind: 'choice', index: 2 }, null]);
    expect(run.flagged).toEqual([false, false, true]);
    run = submitExamRun(run, 500);
    expect(run).toMatchObject({ phase: 'selfEval', submittedAt: 500, current: 0 });
    // po odevzdání už nejde měnit odpovědi
    expect(setExamAnswer(run, 0, { kind: 'text', text: 'pozdě' }).answers[0]).toBeNull();
    expect(setSelfEval(run, 0, true).selfEval).toEqual([true, null, null]);
    expect(isExamRunState(run)).toBe(true);
  });
});
