import { describe, expect, it } from 'vitest';
import { cardFront, planClozeGroup, clozeAnswer, clozeBack, clozeFront, clozeGapCount, clozePlain, parseCloze, validateClozeText } from './cloze';

const TEXT = 'Hlavní město {{Francie}} je {{Paříž::hlavní město}}.';

describe('doplňovačka', () => {
  it('najde mezery s nápovědou', () => {
    expect(parseCloze(TEXT)).toEqual([
      { index: 1, answer: 'Francie' },
      { index: 2, answer: 'Paříž', hint: 'hlavní město' },
    ]);
    expect(clozeGapCount(TEXT)).toBe(2);
    expect(clozeGapCount('bez mezer')).toBe(0);
  });

  it('líc skryje jen aktivní mezeru, rub ji zvýrazní', () => {
    expect(clozeFront(TEXT, 1)).toBe('Hlavní město **[…]** je Paříž.');
    expect(clozeFront(TEXT, 2)).toBe('Hlavní město Francie je **[hlavní město]**.');
    expect(clozeBack(TEXT, 2)).toBe('Hlavní město Francie je **Paříž**.');
    expect(clozePlain(TEXT)).toBe('Hlavní město Francie je Paříž.');
  });

  it('odpověď mezery', () => {
    expect(clozeAnswer(TEXT, 2)).toBe('Paříž');
    expect(clozeAnswer(TEXT, 5)).toBe('');
  });

  it('kontrola textu', () => {
    expect(validateClozeText(TEXT)).toEqual([]);
    expect(validateClozeText('  ')).toEqual(['Vyplň text doplňovačky.']);
    expect(validateClozeText('Bez mezery')).toEqual(['Text musí mít aspoň jednu mezeru ve tvaru {{odpověď}}.']);
    expect(validateClozeText('A {{ }} b {{c}}')).toEqual(['Mezera {{…}} nesmí být prázdná.']);
    expect(validateClozeText('A {{b}} c {{d')).toEqual(['Neuzavřená mezera – každé {{ musí mít své }}.']);
    expect(validateClozeText(Array.from({ length: 21 }, (_, i) => `{{${i}}}`).join(' '))[0]).toMatch(/Nejvýš 20/);
  });
});

describe('text otázky karty', () => {
  it('doplňovačka ukáže líc, jiné karty otázku', () => {
    expect(cardFront({ type: 'cloze', question: TEXT, clozeIndex: 1 })).toBe('Hlavní město **[…]** je Paříž.');
    expect(cardFront({ type: 'flashcard', question: 'Q' })).toBe('Q');
  });
});

describe('úprava skupiny doplňovačky', () => {
  it('zachová, přidá a odebere karty podle počtu mezer', () => {
    expect(planClozeGroup([1, 2, 3], 2)).toEqual({ keep: [1, 2], create: [], remove: [3] });
    expect(planClozeGroup([1], 3)).toEqual({ keep: [1], create: [2, 3], remove: [] });
    expect(planClozeGroup([], 2)).toEqual({ keep: [], create: [1, 2], remove: [] });
  });
});
