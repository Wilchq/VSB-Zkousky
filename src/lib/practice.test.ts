import { describe, expect, it } from 'vitest';
import type { Card } from './model';
import {
  answerText,
  buildQuestions,
  correctAnswerText,
  formatClock,
  needsSelfEval,
  remainingMs,
  scoreByTopic,
  scoreQuestions,
  timerAnnouncement,
} from './practice';
import { seededRng } from './shuffle';

const base = { tags: [], starred: false, imageRefs: [], createdAt: 0, updatedAt: 0 };
const mcq: Card = { ...base, id: 'm', topicId: 't1', type: 'mcq', question: 'Q', options: ['a', 'b', 'c'], correctIndex: 2 };
const tf: Card = { ...base, id: 'tf', topicId: 't1', type: 'truefalse', question: 'T', correctBool: false };
const open: Card = { ...base, id: 'o', topicId: 't2', type: 'open', question: 'O', answer: 'vzor' };
const flash: Card = { ...base, id: 'f', topicId: 't2', type: 'flashcard', question: 'F', answer: 'A' };
const cards = new Map([mcq, tf, open, flash].map((c) => [c.id, c]));

describe('kvíz a test – vyhodnocení', () => {
  it('pořadí možností mcq se zamíchá a uloží', () => {
    const qs = buildQuestions([mcq, tf], seededRng(2));
    expect([...(qs[0].optionOrder ?? [])].sort()).toEqual([0, 1, 2]);
    expect(qs[1].optionOrder).toBeUndefined();
  });

  it('skóre: výběr automaticky, otevřené podle vlastního hodnocení, nezodpovězené špatně', () => {
    const qs = buildQuestions([mcq, tf, open, flash], seededRng(1));
    const { results, correctCount, percent } = scoreQuestions(
      qs,
      cards,
      [{ kind: 'choice', index: 2 }, { kind: 'choice', index: 0 }, { kind: 'text', text: 'moje' }, undefined],
      [undefined, undefined, true, undefined],
    );
    expect(results.map((r) => r.correct)).toEqual([true, false, true, false]);
    expect(correctCount).toBe(2);
    expect(percent).toBe(50);
    expect(scoreByTopic(results)).toEqual([
      { topicId: 't1', correct: 1, total: 2, percent: 50 },
      { topicId: 't2', correct: 1, total: 2, percent: 50 },
    ]);
  });

  it('pravda/nepravda: index 1 = nepravda', () => {
    const { correctCount } = scoreQuestions([{ cardId: 'tf' }], cards, [{ kind: 'choice', index: 1 }], []);
    expect(correctCount).toBe(1);
  });

  it('vlastní vyhodnocení jen u napsané odpovědi', () => {
    expect(needsSelfEval(open, { kind: 'text', text: 'x' })).toBe(true);
    expect(needsSelfEval(open, { kind: 'text', text: '  ' })).toBe(false);
    expect(needsSelfEval(mcq, { kind: 'choice', index: 0 })).toBe(false);
  });

  it('texty odpovědí', () => {
    expect(correctAnswerText(mcq)).toBe('c');
    expect(correctAnswerText(tf)).toBe('Nepravda');
    expect(answerText(mcq, { kind: 'choice', index: 0 })).toBe('a');
    expect(answerText(tf, { kind: 'choice', index: 0 })).toBe('Pravda');
  });
});

describe('časovač', () => {
  it('zbývající čas podle časových značek', () => {
    expect(remainingMs(10_000, 4_000)).toBe(6_000);
    expect(remainingMs(10_000, 20_000)).toBe(0);
  });
  it('formát', () => {
    expect(formatClock(30 * 60_000)).toBe('30:00');
    expect(formatClock(61_000)).toBe('01:01');
    expect(formatClock(500)).toBe('00:01');
    expect(formatClock(3_700_000)).toBe('1:01:40');
  });
  it('ohlašování po minutách a v poslední minutě', () => {
    expect(timerAnnouncement(29 * 60_000 + 1)).toBe('Zbývá 30 minut.');
    expect(timerAnnouncement(29 * 60_000)).toBe('Zbývá 29 minut.');
    expect(timerAnnouncement(2 * 60_000)).toBe('Zbývá 2 minuty.');
    expect(timerAnnouncement(61_000)).toBe('Zbývá 2 minuty.');
    expect(timerAnnouncement(59_000)).toBe('Zbývá poslední minuta.');
    expect(timerAnnouncement(25_000)).toBe('Zbývá 30 sekund.');
    expect(timerAnnouncement(9_000)).toBe('Zbývá 10 sekund.');
    expect(timerAnnouncement(0)).toBe('Čas vypršel.');
  });
});
