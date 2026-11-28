import { describe, expect, it } from 'vitest';
import { plural, pluralWord, WORDS } from './plural';

describe('plural', () => {
  it('karty', () => {
    expect(plural(0, WORDS.card)).toBe('0 karet');
    expect(plural(1, WORDS.card)).toBe('1 karta');
    expect(plural(2, WORDS.card)).toBe('2 karty');
    expect(plural(4, WORDS.card)).toBe('4 karty');
    expect(plural(5, WORDS.card)).toBe('5 karet');
    expect(plural(21, WORDS.card)).toBe('21 karet');
    expect(plural(22, WORDS.card)).toBe('22 karet');
  });

  it('dny', () => {
    expect(plural(1, WORDS.day)).toBe('1 den');
    expect(plural(2, WORDS.day)).toBe('2 dny');
    expect(plural(5, WORDS.day)).toBe('5 dní');
    expect(plural(1.5, WORDS.day)).toBe('1,5 dne');
  });

  it('velká čísla formátuje česky', () => {
    expect(plural(1200, WORDS.card)).toBe('1 200 karet');
  });

  it('pluralWord vrací jen slovo', () => {
    expect(pluralWord(3, WORDS.question)).toBe('otázky');
  });
});
