import { describe, expect, it } from 'vitest';
import { normalizeMath } from './markdown';

describe('normalizeMath', () => {
  it('jednořádkový $$…$$ převede na blok', () => {
    expect(normalizeMath('Text\n\n$$p^2 + q^2 = 1$$\n\nDál')).toBe('Text\n\n$$\np^2 + q^2 = 1\n$$\n\nDál');
  });
  it('samotný $$…$$ jako celý text karty', () => {
    expect(normalizeMath('$$\\frac{a}{b}$$')).toBe('$$\n\\frac{a}{b}\n$$');
  });
  it('vzorec uprostřed věty nechá být', () => {
    const s = 'Platí $$x$$ a také $y$.';
    expect(normalizeMath(s)).toBe(s);
  });
  it('víceřádkový blok nechá být', () => {
    const s = '$$\nx = 1\n$$';
    expect(normalizeMath(s)).toBe(s);
  });
});
