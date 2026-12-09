import { describe, expect, it } from 'vitest';
import type { SectionState } from './model';
import { COVER_SELECTORS, coverStrategy, placeSectionStates, recallSummary, recallUnits } from './recall';
import { noteSections } from './sections';

const note = (id: string, content: string) => ({ id, title: `Poznámka ${id}`, content });
const state = (over: Partial<SectionState>): SectionState => ({ id: 'x', noteId: 'n1', slug: '', heading: '', index: -1, status: 'known', updatedAt: 1, ...over });

describe('režim zakrytí', () => {
  it('co se zakrývá: místa {{…}}, jinak tučné pojmy a sloupce tabulek kromě prvního', () => {
    expect(coverStrategy('Energii dodává {{ATP}}.')).toBe('cloze');
    expect(coverStrategy('Energii dodává **ATP**.\n\n| a | b |\n|---|---|\n| x | y |')).toBe('fallback');
    expect(coverStrategy('Kód `{{x}}` není značka.')).toBe('fallback');
    expect(COVER_SELECTORS.fallback).toContain('td:not(:first-child)');
    expect(COVER_SELECTORS.cloze).toBe('.md-cloze');
  });

  it('jednotky Umím / Ještě ne: ##, jinak ###, jinak celá poznámka', () => {
    expect(recallUnits(noteSections(note('a', '## A\n### A1\n## B'))).map((s) => s.heading)).toEqual(['A', 'B']);
    expect(recallUnits(noteSections(note('b', 'úvod\n### X\n### Y'))).map((s) => s.heading)).toEqual(['X', 'Y']);
    expect(recallUnits(noteSections(note('c', 'jen text'))).map((s) => s.slug)).toEqual(['']);
  });

  it('stavy se ukotví podle nadpisu, přejmenovaný podle pořadí, nenalezený se nemaže', () => {
    const sections = noteSections(note('n1', '## Organely\ntext\n## Dělení buňky\ntext'));
    const { status, updates } = placeSectionStates(sections, [
      state({ id: 's1', slug: 'organely', heading: 'Organely', index: 0, status: 'known' }),
      state({ id: 's2', slug: 'deleni', heading: 'Dělení', index: 1, status: 'notYet' }),
      state({ id: 's3', slug: 'zmizelo', heading: 'Zmizelo', index: 5 }),
    ]);
    expect([...status.entries()].map(([k, v]) => [sections.find((s) => s.key === k)?.heading, v])).toEqual([
      ['Organely', 'known'],
      ['Dělení buňky', 'notYet'],
    ]);
    expect(updates).toEqual([
      { id: 's2', slug: 'deleni-bunky', heading: 'Dělení buňky', index: 1, lost: false },
      { id: 's3', lost: true },
    ]);
  });

  it('souhrn: jen sekce na zkoušku, když nějaké jsou; jinak všechny kromě Nepotřebuju', () => {
    const units = recallUnits(noteSections(note('n1', '## A\n## B\n## C')));
    const [a, b, c] = units.map((u) => u.key);
    const status = new Map([
      [a, 'known' as const],
      [b, 'notYet' as const],
      [c, 'known' as const],
    ]);
    expect(recallSummary(units, status, new Map([[a, 'exam'], [b, 'exam'], [c, null]]))).toEqual({ known: 1, notYet: 1, total: 2, examOnly: true });
    expect(recallSummary(units, status, new Map([[a, null], [b, 'skip'], [c, 'minor']]))).toEqual({ known: 2, notYet: 0, total: 2, examOnly: false });
  });
});
