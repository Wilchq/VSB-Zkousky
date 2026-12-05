import { describe, expect, it } from 'vitest';
import { isSafePath, normalizePackageFiles, packageSizeError, readPackage } from './package';
import { SAMPLE_IMPORT_JSON } from './sampleJson';
import { v4File } from './v4.fixture';

const enc = (s: string) => new TextEncoder().encode(s);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50, 9]);

function sample(extra: Record<string, Uint8Array> = {}, prefix = ''): Map<string, Uint8Array> {
  return new Map(
    Object.entries({
      [`${prefix}balicek.json`]: enc(SAMPLE_IMPORT_JSON),
      [`${prefix}obrazky/bunka-stavba.webp`]: WEBP,
      [`${prefix}obrazky/mitoza-metafaze.webp`]: WEBP,
      ...extra,
    }),
  );
}

describe('studijní balíček', () => {
  it('balíček s kurzem (verze 4) projde, špatná adresa zdroje je chyba', () => {
    const ok = readPackage(new Map([['balicek.json', enc(JSON.stringify(v4File()))]]));
    expect(ok.errors).toEqual([]);
    expect(ok.file?.kurz?.varianta).toBe('Praktická');
    const base = v4File();
    const bad = readPackage(new Map([['balicek.json', enc(JSON.stringify({ ...base, kurz: { ...(base.kurz as object), zdroje: [{ nazev: 'X', url: 'ftp://x.cz' }] } }))]]));
    expect(bad.errors[0]).toMatch(/musí být celá adresa začínající https/);
  });

  it('platný balíček s balicek.json v kořeni', () => {
    const r = readPackage(sample());
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect([...r.images.keys()].sort()).toEqual(['obrazky/bunka-stavba.webp', 'obrazky/mitoza-metafaze.webp']);
    expect(r.imageBytes).toBe(WEBP.length * 2);
    expect(r.file?.okruhy[0].obrazky).toHaveLength(2);
  });

  it('celý obsah v jedné složce + systémové soubory se ignorují', () => {
    const r = readPackage(
      sample({ '__MACOSX/biologie/._balicek.json': enc('x'), 'biologie/.DS_Store': enc('x'), 'biologie/Thumbs.db': enc('x') }, 'biologie/'),
    );
    expect(r.errors).toEqual([]);
    expect(r.images.size).toBe(2);
  });

  it('jiný jediný JSON v kořeni místo balicek.json', () => {
    const files = sample();
    files.set('material.json', files.get('balicek.json')!);
    files.delete('balicek.json');
    expect(readPackage(files).errors).toEqual([]);
  });

  it('chybí balicek.json', () => {
    expect(readPackage(new Map([['obrazky/a.png', PNG]])).errors).toEqual(['V balíčku chybí balicek.json.']);
  });

  it('cesty s .. a absolutní cesty', () => {
    expect(isSafePath('../x.png')).toBe(false);
    expect(isSafePath('/etc/passwd')).toBe(false);
    expect(isSafePath('C:/x.png')).toBe(false);
    expect(isSafePath('obrazky/a.png')).toBe(true);
    const { files, errors } = normalizePackageFiles(new Map([['../evil.png', PNG], ['balicek.json', enc('{}')]]));
    expect(errors[0]).toMatch(/není povolená/);
    expect(files.has('../evil.png')).toBe(false);
  });

  it('chybějící obrázek s místem a nepoužitý soubor jako varování', () => {
    const files = sample({ 'obrazky/navic.png': PNG });
    files.delete('obrazky/bunka-stavba.webp');
    const r = readPackage(files);
    expect(r.errors).toContain('Okruh „Buňka“, poznámka „Stavba buňky“: obrázek obrazky/bunka-stavba.webp v balíčku chybí.');
    expect(r.errors).toContain('Okruh „Buňka“, galerie: obrázek obrazky/bunka-stavba.webp v balíčku chybí.');
    const ok = readPackage(sample({ 'obrazky/navic.png': PNG }));
    expect(ok.errors).toEqual([]);
    expect(ok.warnings).toEqual(['Soubor obrazky/navic.png nic nepoužívá – neimportuje se.']);
    expect(ok.images.has('obrazky/navic.png')).toBe(false);
  });

  it('nepodporovaný typ podle obsahu a nesoulad s příponou', () => {
    const bad = readPackage(sample({ 'obrazky/bunka-stavba.webp': enc('%PDF-1.7') }));
    expect(bad.errors).toContain('Soubor obrazky/bunka-stavba.webp není podporovaný obrázek (WebP, PNG, JPEG nebo SVG podle obsahu souboru).');
    const mismatch = readPackage(sample({ 'obrazky/bunka-stavba.webp': PNG }));
    expect(mismatch.errors).toEqual([]);
    expect(mismatch.warnings[0]).toMatch(/je podle obsahu PNG/);
  });

  it('limity: velikost balíčku a obrázku', () => {
    expect(packageSizeError(201 * 1024 * 1024)).toMatch(/největší povolená velikost je 200 MB/);
    expect(packageSizeError(10)).toBeNull();
    const big = new Uint8Array(10 * 1024 * 1024 + 1);
    big.set(PNG);
    expect(readPackage(sample({ 'obrazky/bunka-stavba.webp': big })).errors[0]).toMatch(/největší povolená velikost je 10 MB/);
  });

  it('formát verze 1 s poli verze 2 = chyba', () => {
    const json = SAMPLE_IMPORT_JSON.replace('"verze": 3', '"verze": 1');
    const r = readPackage(sample({ 'balicek.json': enc(json) }));
    expect(r.errors).toContain('Okruh 1 („Buňka“): pole „obrazky“ je jen ve formátu verze 2 – nastav "verze": 2.');
  });

  it('neplatná cesta a duplicitní soubor v galerii', () => {
    const json = JSON.stringify({
      verze: 2,
      predmet: 'X',
      okruhy: [{ nazev: 'A', obrazky: [{ soubor: 'obrázky/Bunka.PNG', popis: 'x' }, { soubor: 'obrazky/a.png', popis: 'y' }, { soubor: 'obrazky/a.png', popis: 'z' }, { soubor: 'obrazky/b.png', popis: ' ' }] }],
    });
    const r = readPackage(new Map([['balicek.json', enc(json)]]));
    expect(r.errors.some((e) => e.includes('musí mít tvar obrazky/'))).toBe(true);
    expect(r.errors.some((e) => e.includes('je v galerii okruhu dvakrát'))).toBe(true);
    expect(r.errors.some((e) => e.includes('„popis“ nesmí být prázdné'))).toBe(true);
  });
});

describe('místo chyby v galerii', () => {
  it('obrázek N v galerii', () => {
    const json = JSON.stringify({ verze: 2, predmet: 'X', okruhy: [{ nazev: 'A', obrazky: [{ soubor: 'obrazky/a.png', popis: 'ok' }, { soubor: 'obrazky/b.png', popis: '' }] }] });
    expect(readPackage(new Map([['balicek.json', new TextEncoder().encode(json)]])).errors).toContain('Okruh 1 („A“), obrázek 2 v galerii: pole „popis“ nesmí být prázdné.');
  });
});
