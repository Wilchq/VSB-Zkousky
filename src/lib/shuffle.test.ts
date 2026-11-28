import { describe, expect, it } from 'vitest';
import { seededRng, shuffle } from './shuffle';

describe('shuffle', () => {
  it('zachová prvky a nemění vstup', () => {
    const input = [1, 2, 3, 4, 5];
    const out = shuffle(input, seededRng(1));
    expect([...out].sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5]);
  });
  it('stejné semínko = stejné pořadí, různé = obvykle jiné', () => {
    expect(shuffle([1, 2, 3, 4, 5, 6], seededRng(7))).toEqual(shuffle([1, 2, 3, 4, 5, 6], seededRng(7)));
    const orders = new Set([1, 2, 3, 4, 5].map((s) => shuffle([1, 2, 3, 4, 5, 6], seededRng(s)).join()));
    expect(orders.size).toBeGreaterThan(1);
  });
});
