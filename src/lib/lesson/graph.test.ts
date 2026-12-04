import { describe, expect, it } from 'vitest';
import { findCycle, wouldCreateCycle } from './graph';

const g = (o: Record<string, string[]>) => new Map(Object.entries(o));

describe('findCycle', () => {
  it('bez cyklu vrátí null', () => {
    expect(findCycle(g({ a: ['b', 'c'], b: ['c'], c: [] }))).toBeNull();
    expect(findCycle(g({}))).toBeNull();
  });

  it('najde cyklus a vypíše ho uzavřený', () => {
    expect(findCycle(g({ a: ['b'], b: ['c'], c: ['a'] }))).toEqual(['a', 'b', 'c', 'a']);
  });

  it('smyčka na sebe', () => {
    expect(findCycle(g({ a: ['a'] }))).toEqual(['a', 'a']);
  });

  it('cyklus mimo začátek grafu vypíše jen cyklus', () => {
    expect(findCycle(g({ x: ['a'], a: ['b'], b: ['a'] }))).toEqual(['a', 'b', 'a']);
  });

  it('hrany na neznámé uzly nevadí', () => {
    expect(findCycle(g({ a: ['zmizela'] }))).toBeNull();
  });

  it('kosočtverec (sdílený předpoklad) není cyklus', () => {
    expect(findCycle(g({ d: ['b', 'c'], b: ['a'], c: ['a'], a: [] }))).toBeNull();
  });
});

describe('wouldCreateCycle', () => {
  it('pozná hranu, která by uzavřela kruh', () => {
    const edges = g({ b: ['a'], c: ['b'] });
    expect(wouldCreateCycle(edges, 'a', 'c')).toBe(true);
    expect(wouldCreateCycle(edges, 'c', 'a')).toBe(false);
    expect(wouldCreateCycle(edges, 'a', 'a')).toBe(true);
  });
});
