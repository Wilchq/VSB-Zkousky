import { describe, expect, it } from 'vitest';
import { importCardToContent } from './convert';

describe('převod karty z importu', () => {
  it('mcq: spravna → correctIndex', () => {
    expect(importCardToContent({ typ: 'mcq', otazka: 'Q', moznosti: ['a', 'b'], spravna: 1 })).toEqual({
      type: 'mcq',
      question: 'Q',
      explanation: undefined,
      tags: [],
      options: ['a', 'b'],
      correctIndex: 1,
    });
  });
  it('truefalse: spravna → correctBool', () => {
    expect(importCardToContent({ typ: 'truefalse', otazka: 'T', spravna: false, vysvetleni: 'V' })).toMatchObject({
      type: 'truefalse',
      correctBool: false,
      explanation: 'V',
    });
  });
  it('flashcard: odpoved → answer, stitky → tags', () => {
    expect(importCardToContent({ typ: 'flashcard', otazka: 'Q', odpoved: 'A', stitky: ['x'] })).toMatchObject({
      answer: 'A',
      tags: ['x'],
    });
  });
});
