import { describe, expect, it } from 'vitest';
import { createSelector } from './anchor';
import { highlightColorInfo, highlightsAt, HIGHLIGHT_COLORS, lostHighlights, placeHighlights, quoteWithContext } from './highlights';
import type { Highlight } from './model';
import { PALETTE } from './palette';

const TEXT = 'Mitochondrie vyrábí ATP. Buňka platí za práci molekulou ATP.';

function hl(id: string, quote: string, extra: Partial<Highlight> = {}): Highlight {
  const at = TEXT.indexOf(quote);
  return { id, noteId: 'n1', color: 'yellow', ...createSelector(TEXT, at, at + quote.length), createdAt: 1, updatedAt: 1, ...extra };
}

describe('barvy zvýraznění', () => {
  it('čtyři barvy s významem z palety', () => {
    expect(HIGHLIGHT_COLORS.map((c) => c.meaning)).toEqual(['Důležité', 'Definice / pojem', 'Příklad', 'Nechápu / zeptat se']);
    expect(HIGHLIGHT_COLORS.every((c) => c.palette in PALETTE)).toBe(true);
    expect(highlightColorInfo('red').meaning).toBe('Nechápu / zeptat se');
  });
});

describe('umístění zvýraznění', () => {
  it('nezměněný text: umístí bez změn k uložení, seřazeno podle pozice', () => {
    const { placed, updates } = placeHighlights(TEXT, [hl('b', 'molekulou'), hl('a', 'Mitochondrie')]);
    expect(placed.map((p) => p.highlight.id)).toEqual(['a', 'b']);
    expect(updates).toEqual([]);
  });

  it('posunutý text: přepíše selektor; zmizelý: označí jako ztracený, nemaže', () => {
    const changed = 'Úvod. ' + TEXT.replace('Mitochondrie vyrábí ATP.', 'Ribozom staví bílkoviny.');
    const { placed, updates } = placeHighlights(changed, [hl('a', 'Mitochondrie vyrábí'), hl('b', 'molekulou')]);
    expect(placed.map((p) => p.highlight.id)).toEqual(['b']);
    expect(updates).toEqual([
      { id: 'a', lost: true },
      { id: 'b', selector: expect.objectContaining({ exact: 'molekulou', start: changed.indexOf('molekulou') }), lost: false },
    ]);
  });

  it('ztracené zvýraznění, které se znovu najde, se vrátí', () => {
    const { updates } = placeHighlights(TEXT, [hl('a', 'molekulou', { lost: true })]);
    expect(updates).toEqual([{ id: 'a', selector: expect.objectContaining({ exact: 'molekulou' }), lost: false }]);
    // Už ztracené, které se nenašlo, se znovu neukládá.
    expect(placeHighlights('nic', [hl('x', 'molekulou', { lost: true })]).updates).toEqual([]);
  });

  it('zvýraznění na pozici – nejnovější navrchu', () => {
    const { placed } = placeHighlights(TEXT, [hl('a', 'Buňka platí', { createdAt: 1 }), hl('b', 'platí za', { createdAt: 2 })]);
    expect(highlightsAt(placed, TEXT.indexOf('platí')).map((p) => p.highlight.id)).toEqual(['b', 'a']);
    expect(highlightsAt(placed, 0)).toEqual([]);
  });

  it('panel „už nesedí“ a citát s kontextem', () => {
    expect(lostHighlights([{ lost: true }, { lost: true, lostIgnored: true }, {}])).toEqual([{ lost: true }]);
    expect(quoteWithContext({ prefix: 'abc  def ', exact: ' citát\n', suffix: ' konec' }, 4)).toEqual({ before: '…def ', quote: 'citát', after: '…' });
    // useknuté slovo na okraji kontextu se vynechá
    expect(quoteWithContext({ prefix: 'Buňka platí za ', exact: 'práci', suffix: ' molekulou ATP' }, 10)).toEqual({ before: '…platí za ', quote: 'práci', after: ' molekulou…' });
    expect(quoteWithContext({ prefix: 'Úvod ', exact: 'citát', suffix: '.' })).toEqual({ before: 'Úvod ', quote: 'citát', after: '.' });
  });
});
