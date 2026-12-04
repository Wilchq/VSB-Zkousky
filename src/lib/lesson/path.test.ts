import { describe, expect, it } from 'vitest';
import { countDone, effectiveStyle, lessonStatus, missingPrerequisites, orderPath, recommendNext, type PathLesson } from './path';

const L = (id: string, prerequisites: string[] = [], topicId = 't1', order = 0): PathLesson => ({ id, topicId, order, createdAt: 0, prerequisites });
const done = { completedAt: 1 };
const reading = {};
const prog = (o: Record<string, { completedAt?: number }>) => new Map(Object.entries(o));

describe('stav lekce', () => {
  it('nepřečteno / rozečteno / dokončeno', () => {
    expect(lessonStatus(undefined)).toBe('unread');
    expect(lessonStatus(reading)).toBe('reading');
    expect(lessonStatus(done)).toBe('done');
  });
});

describe('pořadí cesty', () => {
  it('okruhy podle pořadí, v okruhu podle order, neznámý okruh na konci', () => {
    const lessons = [L('b2', [], 'B', 1), L('a1', [], 'A', 0), L('x', [], 'zmizel', 0), L('b1', [], 'B', 0)];
    const order = new Map([
      ['A', 0],
      ['B', 1],
    ]);
    expect(orderPath(lessons, order).map((l) => l.id)).toEqual(['a1', 'b1', 'b2', 'x']);
  });
});

describe('doporučení další lekce', () => {
  it('lineární cesta: první nedokončená', () => {
    const path = [L('a'), L('b', ['a']), L('c', ['b'])];
    expect(recommendNext(path, prog({}))).toEqual({ lesson: path[0], action: 'start' });
    expect(recommendNext(path, prog({ a: done, b: reading }))).toEqual({ lesson: path[1], action: 'continue' });
  });

  it('větvení: přeskočí lekci s nesplněným předpokladem', () => {
    const path = [L('a'), L('b', ['a']), L('c'), L('d', ['b', 'c'])];
    // a rozečtená → b čeká; doporučí se a (první nedokončená s hotovými předpoklady)
    expect(recommendNext(path, prog({ a: reading }))?.lesson.id).toBe('a');
    expect(recommendNext(path, prog({ a: done, c: done }))?.lesson.id).toBe('b');
  });

  it('chybějící předpoklad (smazaná lekce) se ignoruje', () => {
    const path = [L('a', ['smazana'])];
    expect(recommendNext(path, prog({}))?.lesson.id).toBe('a');
  });

  it('předpoklad až za lekcí: doporučí se předpoklad', () => {
    const path = [L('a', ['b']), L('b')];
    expect(recommendNext(path, prog({}))?.lesson.id).toBe('b');
  });

  it('když nic nemá splněné předpoklady, doporučí první nedokončenou', () => {
    const path = [L('a', ['b']), L('b', ['a'])];
    expect(recommendNext(path, prog({}))?.lesson.id).toBe('a');
  });

  it('vše hotovo → null', () => {
    expect(recommendNext([L('a')], prog({ a: done }))).toBeNull();
    expect(recommendNext([], prog({}))).toBeNull();
  });
});

describe('pomocné funkce', () => {
  it('nedokončené předpoklady, styl, počet hotových', () => {
    const all = [L('a'), L('b'), L('c', ['a', 'b', 'smazana'])];
    expect(missingPrerequisites(all[2], all, prog({ a: done })).map((l) => l.id)).toEqual(['b']);
    expect(effectiveStyle({ style: 'pamet' }, { style: 'porozumeni' })).toBe('pamet');
    expect(effectiveStyle({}, { style: 'porozumeni' })).toBe('porozumeni');
    expect(effectiveStyle({}, undefined)).toBe('mix');
    expect(countDone(all, prog({ a: done, b: reading }))).toBe(1);
  });
});
