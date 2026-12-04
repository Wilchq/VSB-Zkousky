import { describe, expect, it } from 'vitest';
import { parseTags, validateCardContent } from './cardValidation';

describe('validace karty', () => {
  it('doplňovačka kontroluje mezery', () => {
    expect(validateCardContent({ type: 'cloze', question: 'Bez mezery', clozeIndex: 1, tags: [] })).toEqual(['Text musí mít aspoň jednu mezeru ve tvaru {{odpověď}}.']);
    expect(validateCardContent({ type: 'cloze', question: 'A {{b}}', clozeIndex: 1, tags: [] })).toEqual([]);
  });

  it('flashcard bez odpovědi', () => {
    expect(validateCardContent({ type: 'flashcard', question: 'Q', answer: ' ', tags: [] })).toEqual(['Vyplň odpověď.']);
  });
  it('platná mcq', () => {
    expect(validateCardContent({ type: 'mcq', question: 'Q', options: ['a', 'b'], correctIndex: 1, tags: [] })).toEqual([]);
  });
  it('mcq s chybami', () => {
    const errors = validateCardContent({ type: 'mcq', question: '', options: ['a', 'a', ''], correctIndex: 5, tags: [] });
    expect(errors).toContain('Vyplň otázku.');
    expect(errors).toContain('Žádná možnost nesmí být prázdná.');
    expect(errors).toContain('Možnosti se nesmí opakovat.');
    expect(errors).toContain('Vyber správnou možnost.');
  });
  it('mcq s jednou možností', () => {
    expect(validateCardContent({ type: 'mcq', question: 'Q', options: ['a'], correctIndex: 0, tags: [] })).toContain(
      'Počet možností musí být 2–6.',
    );
  });
  it('truefalse', () => {
    expect(validateCardContent({ type: 'truefalse', question: 'Q', correctBool: false, tags: [] })).toEqual([]);
  });
  it('štítky', () => {
    expect(parseTags(' a, b,, a ,c ')).toEqual(['a', 'b', 'c']);
  });
});
