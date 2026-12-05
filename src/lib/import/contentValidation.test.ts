import { describe, expect, it } from 'vitest';
import { validateContentFiles } from './contentValidation';

const file = (predmet: string, karty: unknown[], poznamky: unknown[] = []) =>
  JSON.stringify({ verze: 1, predmet, okruhy: [{ nazev: 'Okruh', poznamky, karty }] });

const card = (id?: string, otazka = `Otázka ${id}`) => ({ ...(id && { id }), typ: 'flashcard', otazka, odpoved: 'A' });

describe('validate:content', () => {
  it('platné soubory', () => {
    const r = validateContentFiles([
      { name: 'bio.json', text: file('Biologie', [card('bio-o-1'), card('bio-o-2')], [{ id: 'bio-o-p1', nadpis: 'N', obsah: 'x' }]) },
      { name: 'chem.json', text: file('Chemie', [card('chem-o-1')]) },
    ]);
    expect(r.map((x) => x.errors)).toEqual([[], []]);
    expect(r[0].file?.okruhy[0].karty).toHaveLength(2);
  });

  it('chybějící id', () => {
    const r = validateContentFiles([{ name: 'bio.json', text: file('Biologie', [card('bio-o-1'), card(undefined, 'Bez id')], [{ nadpis: 'N', obsah: 'x' }]) }]);
    expect(r[0].errors).toEqual([
      'Okruh 1 („Okruh“), poznámka 1: chybí povinné pole „id“ (v content/ je povinné).',
      'Okruh 1 („Okruh“), karta 2: chybí povinné pole „id“ (v content/ je povinné).',
    ]);
    expect(r[0].file).toBeUndefined();
  });

  it('duplicitní id v jednom souboru i napříč soubory', () => {
    const r = validateContentFiles([
      { name: 'bio.json', text: file('Biologie', [card('x-1'), card('x-1', 'Jiná')]) },
      { name: 'chem.json', text: file('Chemie', [card('chem-1')]) },
      { name: 'fyz.json', text: file('Fyzika', [card('chem-1', 'Fyzika?')]) },
    ]);
    expect(r[0].errors).toContain('Okruh 1 („Okruh“), karta 2: id „x-1“ už je použité (Okruh 1 („Okruh“), karta 1).');
    expect(r[1].errors).toEqual([]);
    expect(r[2].errors).toEqual(['Okruh „Okruh“: id „chem-1“ už je použité v souboru chem.json (id musí být unikátní napříč všemi soubory).']);
  });

  it('lekce: id unikátní napříč soubory, kruh v předpokladech přes soubory', () => {
    const lesson = (id: string, predpoklady: string[] = []) => ({ id, nazev: id, cil: ['c'], predpoklady, stranky: [{ bloky: [{ typ: 'text', obsah: 'x' }] }] });
    const v3 = (predmet: string, lekce: unknown[]) => JSON.stringify({ verze: 3, predmet, okruhy: [{ nazev: 'Okruh', lekce }] });
    const dup = validateContentFiles([
      { name: 'a.json', text: v3('A', [lesson('l-1')]) },
      { name: 'b.json', text: v3('B', [lesson('l-1')]) },
    ]);
    expect(dup[1].errors).toEqual(['Okruh „Okruh“: id „l-1“ už je použité v souboru a.json (id musí být unikátní napříč všemi soubory).']);

    const cycle = validateContentFiles([
      { name: 'a.json', text: v3('A', [lesson('l-1', ['l-2'])]) },
      { name: 'b.json', text: v3('A', [lesson('l-2', ['l-1'])]) },
    ]);
    expect(cycle[0].errors).toEqual(['Předpoklady lekcí tvoří kruh napříč soubory: l-1 → l-2 → l-1.']);
    expect(cycle[1].errors).toEqual(cycle[0].errors);
    expect(cycle[0].file).toBeUndefined();
  });

  it('neplatný JSON', () => {
    expect(validateContentFiles([{ name: 'x.json', text: '{ "verze": 1, ' }])[0].errors[0]).toMatch(/Neplatný JSON/);
  });

  it('kurz (verze 4) a předmět se stejným názvem v různých souborech = chyba', () => {
    const course = JSON.stringify({ ...JSON.parse(file('Python', [card('py-1')])), verze: 4, kurz: { varianta: 'V', popis: 'P', cil: ['c'], zdroje: [{ nazev: 'D', url: 'https://docs.python.org/3/' }] } });
    const reports = validateContentFiles([{ name: 'python.json', text: file('python', [card('py-2')]) }, { name: 'kurz.json', text: course }]);
    expect(reports[1].errors[0]).toMatch(/je v souboru .* předmět, tady kurz – kurz a předmět se nemíchají/);
  });
});

