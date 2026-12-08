import { describe, expect, it } from 'vitest';
import { borderPoint, curveControl, curveMidpoint, fitText, nodeSize } from './geometry';

describe('geometrie mapy', () => {
  it('velikost podle druhu', () => {
    expect(nodeSize({ kind: 'subject' }).w).toBeGreaterThan(nodeSize({ kind: 'term' }).w);
  });
  it('zkrácení názvu', () => {
    expect(fitText('Krátký', 100)).toBe('Krátký');
    expect(fitText('Velmi dlouhý název uzlu', 74, 7.4)).toBe('Velmi dlo…');
  });
  it('bod na okraji obdélníku', () => {
    expect(borderPoint(0, 0, 100, 40, 200, 0, 0)).toEqual({ x: 50, y: 0 });
    expect(borderPoint(0, 0, 100, 40, 0, -100, 0)).toEqual({ x: 0, y: -20 });
    expect(borderPoint(0, 0, 100, 40, 10, 0, 0)).toEqual({ x: 10, y: 0 }); // cíl uvnitř – nepřesáhne
    expect(borderPoint(5, 5, 10, 10, 5, 5)).toEqual({ x: 5, y: 5 });
  });
  it('oblouk vazby: kolmo ke spojnici, protisměr na druhou stranu', () => {
    const c = curveControl({ x: 0, y: 0 }, { x: 100, y: 0 });
    expect(c.x).toBe(50);
    expect(c.y).toBeCloseTo(-18);
    expect(curveControl({ x: 100, y: 0 }, { x: 0, y: 0 }).y).toBeCloseTo(18);
    expect(curveControl({ x: 0, y: 0 }, { x: 1000, y: 0 }).y).toBeCloseTo(-70);
    expect(curveControl({ x: 5, y: 5 }, { x: 5, y: 5 })).toEqual({ x: 5, y: 5 });
    expect(curveMidpoint({ x: 0, y: 0 }, { x: 50, y: -20 }, { x: 100, y: 0 })).toEqual({ x: 50, y: -10 });
  });
});
