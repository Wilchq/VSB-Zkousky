import { describe, expect, it } from 'vitest';
import { buildReworkPrompt, estimateLostHighlights, plainForAnchoring, reworkNoteId } from './scriptRework';
import { validateImportValue } from './import/parse';

const notes = [
  { id: 'uuid-1', title: 'Organely', content: '## Jádro\nJádro **uchovává** DNA.', source: 'Přednáška 1' },
  { id: 'uuid-2', title: 'Membrána', content: 'Membrána odděluje buňku.', sourceKey: 'bio-p01-2' },
];

describe('Přepracovat do nové podoby', () => {
  it('id poznámky = id ze souboru, jinak vlastní id', () => {
    expect(reworkNoteId(notes[0])).toBe('uuid-1');
    expect(reworkNoteId(notes[1])).toBe('bio-p01-2');
  });

  it('prompt obsahuje zadání, pravidla, názvy a celé poznámky s id', () => {
    const p = buildReworkPrompt({ subjectName: 'Biologie', topicName: '01 – Buňka', notes });
    expect(p).toContain('Jen přestrukturuj tento text, obsah neměň, id poznámek zachovej.');
    expect(p).toContain('> [!kostka]');
    expect(p).toContain('"predmet": "Biologie"');
    expect(p).toContain('"nazev": "01 – Buňka"');
    expect(p).toContain('=== POZNÁMKA id: uuid-1 | nadpis: Organely\nzdroj: Přednáška 1\n## Jádro');
    expect(p).toContain('=== POZNÁMKA id: bio-p01-2 | nadpis: Membrána\nMembrána');
    expect(p).toContain(String.raw`každé zpětné lomítko zdvoj (\\frac), nový řádek jako \n.`);
    const shape = p.slice(p.indexOf('TVAR\n') + 5, p.indexOf('\n\nPOZNÁMKY'));
    const r = validateImportValue(JSON.parse(shape));
    expect(r.errors).toEqual([]);
    expect(r.data?.okruhy[0].poznamky?.[0]?.id).toBe('uuid-1');
  });

  it('text k ukotvení bez značek, {{…}} a mezer', () => {
    expect(plainForAnchoring('> [!kostka]\n> Jádro {{uchovává::co dělá?}} **DNA**.\n\n| a | b |\n|---|---|\n| x | y |')).toBe('JádrouchováváDNA.abxy');
  });

  it('odhad: citát nalezený v novém textu sedí, jinak se počítá; ztracené a jiné poznámky ne', () => {
    const hl = [
      { noteId: 'n1', exact: 'uchovává DNA' },
      { noteId: 'n1', exact: 'zmizelý text' },
      { noteId: 'n1', exact: 'cokoli', lost: true },
      { noteId: 'n2', exact: 'beze změny' },
    ];
    const next = new Map([['n1', '> [!kostka]\n> Jádro **{{uchovává}}**\n  DNA.']]);
    expect(estimateLostHighlights(hl, next)).toBe(1);
  });
});
