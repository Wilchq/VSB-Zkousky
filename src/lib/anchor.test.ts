import { describe, expect, it } from 'vitest';
import { anchorSelector, createSelector, selectorChanged } from './anchor';

const TEXT = 'Mitochondrie vyrábí ATP. Buňka platí za práci molekulou ATP. Bez ATP se sval nestáhne.';

function select(text: string, quote: string, nth = 0) {
  let at = -1;
  for (let i = 0; i <= nth; i++) at = text.indexOf(quote, at + 1);
  return createSelector(text, at, at + quote.length);
}

describe('selektor', () => {
  it('uloží citát, kontext a pozici', () => {
    const s = createSelector(TEXT, 25, 30, 5);
    expect(s).toEqual({ exact: 'Buňka', prefix: 'ATP. ', suffix: ' plat', start: 25 });
    expect(createSelector('abc', -3, 99).exact).toBe('abc');
  });

  it('pozná změnu selektoru', () => {
    const s = createSelector(TEXT, 25, 30);
    expect(selectorChanged(s, { ...s })).toBe(false);
    expect(selectorChanged(s, { ...s, start: 1 })).toBe(true);
  });
});

describe('ukotvení', () => {
  it('přesná shoda v nezměněném textu', () => {
    const s = select(TEXT, 'platí za práci');
    expect(anchorSelector(TEXT, s)).toEqual({ start: s.start, end: s.start + 'platí za práci'.length, exact: true });
  });

  it('více výskytů: rozhodne kontext, ne první výskyt', () => {
    const s = select(TEXT, 'ATP', 2); // „Bez ATP se sval…“
    const a = anchorSelector(TEXT, s);
    expect(a?.start).toBe(TEXT.indexOf('ATP se sval'));
    // I když se text před ním posune, kontext najde stejný výskyt.
    const shifted = 'Úvod. ' + TEXT;
    expect(anchorSelector(shifted, s)?.start).toBe(shifted.indexOf('ATP se sval'));
  });

  it('více výskytů bez kontextu: nejbližší k původní pozici', () => {
    const text = 'x ab x ab x ab';
    const a = anchorSelector(text, { exact: 'ab', prefix: '', suffix: '', start: 11 });
    expect(a?.start).toBe(12);
  });

  it('změněný text okolo citátu', () => {
    const s = select(TEXT, 'molekulou ATP');
    const changed = 'Každá buňka zaplatí za každou práci jedinou molekulou ATP, ničím jiným.';
    const a = anchorSelector(changed, s);
    expect(a && changed.slice(a.start, a.end)).toBe('molekulou ATP');
    expect(a?.exact).toBe(true);
  });

  it('jiné mezery a zalomení řádků uvnitř citátu', () => {
    const s = select(TEXT, 'Buňka platí za práci');
    const changed = TEXT.replace('Buňka platí za práci', 'Buňka  platí\nza práci');
    const a = anchorSelector(changed, s);
    expect(a && changed.slice(a.start, a.end)).toBe('Buňka  platí\nza práci');
    expect(a?.exact).toBe(false);
  });

  it('citát přepsaný, okolí zůstalo – ukotví se mezi kontext', () => {
    const s = select(TEXT, 'za práci');
    const changed = TEXT.replace('za práci', 'za každou činnost');
    const a = anchorSelector(changed, s);
    expect(a && changed.slice(a.start, a.end)).toBe('za každou činnost');
    expect(a?.exact).toBe(false);
  });

  it('text zmizel – null (zvýraznění se nemaže, jen „nesedí“)', () => {
    const s = select(TEXT, 'Buňka platí za práci molekulou ATP.');
    expect(anchorSelector('Úplně jiná poznámka o fotosyntéze a chloroplastech.', s)).toBeNull();
    expect(anchorSelector(TEXT, { exact: '  ', prefix: '', suffix: '', start: 0 })).toBeNull();
  });
});
