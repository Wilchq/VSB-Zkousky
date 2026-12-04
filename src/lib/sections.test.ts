import { describe, expect, it } from 'vitest';
import type { SectionMark } from './model';
import { effectivePriorities, examSummary, noteHasExam, noteSections, placeSectionMarks, priorityLabel, slugify } from './sections';

const NOTE = {
  id: 'n1',
  title: 'Energie',
  content: ['Úvod o energii buňky.', '', '## Dýchání', 'Text o dýchání má pět slov.', '', '### Glykolýza', 'Krátký text.', '', '## Kvašení', 'Bez kyslíku.'].join('\n'),
};

function mark(id: string, slug: string, index: number, priority: SectionMark['priority'], extra: Partial<SectionMark> = {}): SectionMark {
  return { id, noteId: 'n1', slug, heading: slug, index, priority, updatedAt: 1, ...extra };
}

describe('sekce poznámky', () => {
  it('slug bez diakritiky', () => {
    expect(slugify('Krebsův cyklus (citrátový)')).toBe('krebsuv-cyklus-citratovy');
    expect(priorityLabel('skip')).toBe('Nepotřebuju');
  });

  it('poznámka + nadpisy s rodiči, kotvami a slovy', () => {
    const s = noteSections(NOTE);
    expect(s.map((x) => [x.key, x.slug, x.index, x.level, x.parentKey, x.words])).toEqual([
      ['note-n1', '', -1, 1, null, 4],
      ['n-n1-l3', 'dychani', 0, 2, 'note-n1', 6],
      ['n-n1-l6', 'glykolyza', 1, 3, 'n-n1-l3', 2],
      ['n-n1-l9', 'kvaseni', 2, 2, 'note-n1', 2],
    ]);
  });
});

describe('ukotvení priorit', () => {
  const sections = noteSections(NOTE);

  it('podle slugu; poznámka jako celek', () => {
    const { own, updates } = placeSectionMarks(sections, [mark('a', '', -1, 'exam', { heading: 'Energie' }), mark('b', 'kvaseni', 2, 'skip')]);
    expect([...own]).toEqual([
      ['note-n1', 'exam'],
      ['n-n1-l9', 'skip'],
    ]);
    expect(updates).toEqual([{ id: 'b', slug: 'kvaseni', heading: 'Kvašení', index: 2, lost: false }]);
  });

  it('přejmenovaný nadpis podle pořadí, posunutý podle slugu', () => {
    const renamed = noteSections({ ...NOTE, content: NOTE.content.replace('## Dýchání', '## Buněčné dýchání').replace('Úvod', '## Nový\nÚvod') });
    const { own, updates } = placeSectionMarks(renamed, [mark('a', 'dychani', 1, 'exam'), mark('b', 'kvaseni', 2, 'minor')]);
    // „kvaseni“ se posunulo na pořadí 3, „dychani“ přejmenované zůstalo na pořadí 1
    expect(own.get(renamed.find((s) => s.slug === 'kvaseni')!.key)).toBe('minor');
    expect(own.get(renamed.find((s) => s.slug === 'bunecne-dychani')!.key)).toBe('exam');
    expect(updates.map((u) => [u.id, u.slug, u.index])).toEqual([
      ['a', 'bunecne-dychani', 1],
      ['b', 'kvaseni', 3],
    ]);
  });

  it('nenalezený nadpis: ztracený, nemaže se; po návratu se obnoví', () => {
    const { own, updates } = placeSectionMarks(sections.slice(0, 2), [mark('x', 'kvaseni', 5, 'exam')]);
    expect(own.size).toBe(0);
    expect(updates).toEqual([{ id: 'x', lost: true }]);
    expect(placeSectionMarks(sections, [mark('x', 'kvaseni', 2, 'exam', { heading: 'Kvašení', lost: true })]).updates).toEqual([
      { id: 'x', slug: 'kvaseni', heading: 'Kvašení', index: 2, lost: false },
    ]);
  });
});

describe('dědění a souhrn', () => {
  const sections = noteSections(NOTE);

  it('podsekce bez vlastní priority dědí, vlastní má přednost', () => {
    const eff = effectivePriorities(sections, new Map([
      ['note-n1', 'exam'],
      ['n-n1-l9', 'minor'],
    ]));
    expect([...eff.values()]).toEqual(['exam', 'exam', 'exam', 'minor']);
    const fromH2 = effectivePriorities(sections, new Map([['n-n1-l3', 'skip']]));
    expect([...fromH2.values()]).toEqual([null, 'skip', 'skip', null]);
  });

  it('souhrn sekcí na zkoušku a odhad čtení', () => {
    const eff = effectivePriorities(sections, new Map([['n-n1-l3', 'exam']]));
    expect(examSummary(sections, eff)).toEqual({ examSections: 2, totalSections: 4, examWords: 8, examMinutes: 1 });
    expect(noteHasExam('n1', sections, eff)).toBe(true);
    expect(noteHasExam('n1', sections, effectivePriorities(sections, new Map()))).toBe(false);
  });
});
