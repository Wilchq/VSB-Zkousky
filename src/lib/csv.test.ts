import { describe, expect, it } from 'vitest';
import { decodeCsvBytes, detectDelimiter, parseCsvCards } from './csv';

describe('CSV', () => {
  it('středník, hlavička s diakritikou', () => {
    const r = parseCsvCards('otázka;odpověď\nCo je DNA?;Nukleová kyselina\nCo je RNA?;Ribonukleová kyselina;Vysvětlení');
    expect(r.delimiter).toBe(';');
    expect(r.hasHeader).toBe(true);
    expect(r.cards).toEqual([
      { typ: 'flashcard', otazka: 'Co je DNA?', odpoved: 'Nukleová kyselina' },
      { typ: 'flashcard', otazka: 'Co je RNA?', odpoved: 'Ribonukleová kyselina', vysvetleni: 'Vysvětlení' },
    ]);
  });

  it('hlavička bez diakritiky a velkými písmeny', () => {
    expect(parseCsvCards('OTAZKA;ODPOVED\na;b').hasHeader).toBe(true);
  });

  it('bez hlavičky', () => {
    const r = parseCsvCards('a;b\nc;d');
    expect(r.hasHeader).toBe(false);
    expect(r.cards).toHaveLength(2);
  });

  it('čárka a tabulátor', () => {
    expect(detectDelimiter('a,b\nc,d')).toBe(',');
    expect(parseCsvCards('a,b\nc,d').cards).toHaveLength(2);
    expect(detectDelimiter('a\tb')).toBe('\t');
    expect(parseCsvCards('otázka\todpověď\nx\ty').cards).toEqual([{ typ: 'flashcard', otazka: 'x', odpoved: 'y' }]);
  });

  it('středník má přednost před čárkou v textu', () => {
    expect(parseCsvCards('Kolik je 1,5 + 1,5?;3').cards[0]).toMatchObject({ otazka: 'Kolik je 1,5 + 1,5?', odpoved: '3' });
  });

  it('uvozovky podle RFC 4180 (oddělovač, nový řádek a zdvojené uvozovky uvnitř)', () => {
    const r = parseCsvCards('"Otázka; se středníkem";"Řádek 1\nŘádek 2"\n"Řekl ""ahoj""";x');
    expect(r.cards).toEqual([
      { typ: 'flashcard', otazka: 'Otázka; se středníkem', odpoved: 'Řádek 1\nŘádek 2' },
      { typ: 'flashcard', otazka: 'Řekl "ahoj"', odpoved: 'x' },
    ]);
  });

  it('řádky bez odpovědi přeskočí s varováním, prázdné ignoruje', () => {
    const r = parseCsvCards('a;b\n\nbez odpovědi\n;jen odpověď\n  ;  ');
    expect(r.cards).toHaveLength(1);
    expect(r.warnings).toEqual(['Řádek 2: chybí odpověď (oddělovač „;“) – řádek byl přeskočen.', 'Řádek 3: chybí otázka – řádek byl přeskočen.']);
  });

  it('hromadné přidávání: mezery kolem oddělovače', () => {
    expect(parseCsvCards('Hlavní město ČR ; Praha').cards[0]).toMatchObject({ otazka: 'Hlavní město ČR', odpoved: 'Praha' });
  });

  it('kódování UTF-8 a windows-1250', () => {
    const utf8 = new TextEncoder().encode('otázka;odpověď\nŽluťoučký kůň;úpěl');
    expect(decodeCsvBytes(utf8)).toEqual({ text: 'otázka;odpověď\nŽluťoučký kůň;úpěl', encoding: 'utf-8' });
    // „Žluťoučký kůň;úpěl“ ve windows-1250
    const cp1250 = new Uint8Array([0x8e, 0x6c, 0x75, 0x9d, 0x6f, 0x75, 0xe8, 0x6b, 0xfd, 0x20, 0x6b, 0xf9, 0xf2, 0x3b, 0xfa, 0x70, 0xec, 0x6c]);
    expect(decodeCsvBytes(cp1250)).toEqual({ text: 'Žluťoučký kůň;úpěl', encoding: 'windows-1250' });
  });

  it('BOM na začátku', () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('otázka;odpověď\na;b')]);
    const { text } = decodeCsvBytes(bytes);
    expect(parseCsvCards(text).hasHeader).toBe(true);
  });
});
