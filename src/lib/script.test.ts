import { describe, expect, it } from 'vitest';
import { buildScript, compareScriptNotes, continueTarget, estimateSectionHeight, positionLabel, resolveScriptPosition, scriptToc } from './script';

const topics = [
  { id: 't2', name: '02 – Druhá', order: 1 },
  { id: 't1', name: '01 – První', order: 0 },
  { id: 't3', name: '03 – Prázdná', order: 2 },
];

const notes = new Map([
  [
    't1',
    [
      { id: 'b', title: 'Druhá poznámka', content: 'text', sourceKey: 'x-p01-10' },
      { id: 'a', title: 'Úvod', content: '### Pojem\ntext\n\n### Vzorec $E$\n```\n## v kódu\n```', sourceKey: 'x-p01-2' },
    ],
  ],
  ['t2', [{ id: 'c', title: 'Jediná', content: '## Nadpis\nx' }]],
  ['t3', []],
]);

describe('skripta – sestavení', () => {
  it('seřadí okruhy podle pořadí a vynechá okruhy bez poznámek', () => {
    const chapters = buildScript(topics, notes);
    expect(chapters.map((c) => c.topic.id)).toEqual(['t1', 't2']);
    expect(chapters[0].sections.map((s) => s.note.id)).toEqual(['a', 'b']);
  });

  it('obsah má úrovně okruh → poznámka → nadpisy a přeskočí nadpisy v kódu', () => {
    const toc = scriptToc(buildScript(topics, notes));
    expect(toc.map((e) => [e.level, e.text, e.id])).toEqual([
      [0, '01 – První', 't-t1'],
      [1, 'Úvod', 'note-a'],
      [3, 'Pojem', 'n-a-l1'],
      [3, 'Vzorec E', 'n-a-l4'],
      [1, 'Druhá poznámka', 'note-b'],
      [0, '02 – Druhá', 't-t2'],
      [1, 'Jediná', 'note-c'],
      [2, 'Nadpis', 'n-c-l1'],
    ]);
    expect(toc[2]).toMatchObject({ topicId: 't1', noteId: 'a' });
  });

  it('importované poznámky podle id s čísly, ručně psané za nimi podle názvu', () => {
    const list = [
      { id: '1', title: 'B', content: '' },
      { id: '2', title: 'Z', content: '', sourceKey: 'k-10' },
      { id: '3', title: 'A', content: '' },
      { id: '4', title: 'Y', content: '', sourceKey: 'k-9' },
    ].sort(compareScriptNotes);
    expect(list.map((n) => n.id)).toEqual(['4', '2', '3', '1']);
  });
});

describe('skripta – pozice čtení', () => {
  const toc = scriptToc(buildScript(topics, notes));

  it('najde uloženou sekci, u zmizelého nadpisu vrátí jeho poznámku', () => {
    expect(resolveScriptPosition('n-a-l4', toc)?.text).toBe('Vzorec E');
    expect(resolveScriptPosition('n-a-l99', toc)?.id).toBe('note-a');
    expect(resolveScriptPosition('n-smazana-l3', toc)).toBeNull();
    expect(resolveScriptPosition('note-smazana', toc)).toBeNull();
    expect(resolveScriptPosition(undefined, toc)).toBeNull();
  });

  it('pokračovat nabídne jen pozici za začátkem', () => {
    expect(continueTarget(undefined, toc)).toBeNull();
    expect(continueTarget('t-t1', toc)).toBeNull();
    expect(continueTarget('note-a', toc)).toBeNull();
    expect(continueTarget('n-a-l1', toc)?.id).toBe('n-a-l1');
    expect(continueTarget('note-c', toc)?.id).toBe('note-c');
  });

  it('popis místa', () => {
    expect(positionLabel(toc[3], toc)).toBe('01 – První › Úvod › Vzorec E');
    expect(positionLabel(toc[6], toc)).toBe('02 – Druhá › Jediná');
    expect(positionLabel(toc[5], toc)).toBe('02 – Druhá');
  });
});

describe('skripta – odhad výšky', () => {
  it('roste s délkou textu a má minimum', () => {
    expect(estimateSectionHeight('')).toBe(58);
    expect(estimateSectionHeight('a'.repeat(720))).toBeGreaterThan(estimateSectionHeight('a'.repeat(72)));
  });

  it('počítá s místem pro obrázky', () => {
    expect(estimateSectionHeight('Text\n\n![Schéma](obrazek:abc)')).toBe(estimateSectionHeight('Text\n\n') + 420);
  });
});
