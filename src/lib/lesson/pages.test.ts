import { describe, expect, it } from 'vitest';
import { blockKey, clampPage, pageIdForProgress, pageTitle, parsePageParam, readerPageAt, readerPageCount, resumePage } from './pages';

const pages = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

describe('stránky čtečky', () => {
  it('úvod, obsah, konec', () => {
    expect(readerPageCount(3)).toBe(5);
    expect(readerPageAt(1, 3)).toEqual({ kind: 'intro' });
    expect(readerPageAt(2, 3)).toEqual({ kind: 'content', index: 0 });
    expect(readerPageAt(4, 3)).toEqual({ kind: 'content', index: 2 });
    expect(readerPageAt(5, 3)).toEqual({ kind: 'end' });
    expect(readerPageAt(99, 3)).toEqual({ kind: 'end' });
    expect(clampPage(0, 3)).toBe(1);
    expect(clampPage(Number.NaN, 3)).toBe(1);
  });

  it('parametr stránky z URL', () => {
    expect(parsePageParam('3')).toBe(3);
    expect(parsePageParam(null)).toBeNull();
    expect(parsePageParam('x')).toBeNull();
    expect(parsePageParam('-1')).toBeNull();
  });

  it('pokračování: uložená stránka, zmizelá stránka, konec', () => {
    expect(resumePage(pages, undefined)).toBe(1);
    expect(resumePage(pages, 'uvod')).toBe(1);
    expect(resumePage(pages, 'b')).toBe(3);
    expect(resumePage(pages, 'konec')).toBe(5);
    expect(resumePage(pages, 'smazana', 1)).toBe(3);
    expect(resumePage(pages, 'smazana', 10)).toBe(4);
    expect(resumePage(pages, 'smazana')).toBe(1);
    expect(pageIdForProgress({ kind: 'content', index: 1 }, pages)).toBe('b');
    expect(pageIdForProgress({ kind: 'intro' }, pages)).toBe('uvod');
    expect(pageIdForProgress({ kind: 'end' }, pages)).toBe('konec');
  });

  it('nadpis stránky', () => {
    expect(pageTitle({ id: 'a', title: ' Úvod ', blocks: [] }, 0)).toBe('Úvod');
    expect(pageTitle({ id: 'a', blocks: [{ type: 'text', content: 'x\n\n### Malý\n\n## **Velký** nadpis' }] }, 0)).toBe('Velký nadpis');
    expect(pageTitle({ id: 'a', blocks: [{ type: 'summary', points: ['x'] }] }, 2)).toBe('Stránka 3');
  });

  it('klíč bloku', () => {
    expect(blockKey({ id: 'p' }, 2, { id: 'k1' })).toBe('k1');
    expect(blockKey({ id: 'p' }, 2, {})).toBe('p-b2');
  });
});
