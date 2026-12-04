import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SAMPLE_IMPORT_JSON } from '../src/lib/import/sampleJson';
import { validateContentFiles } from '../src/lib/import/contentValidation';
import { checkPackage, packPackage } from './balicek';
import { lessonL2, v3File } from '../src/lib/import/v3.fixture';
import { readFolderFiles } from './packageFs';

const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 7]);
let root: string;

function makePackage(name: string, opts: { skip?: string; extra?: string } = {}) {
  const dir = join(root, name);
  mkdirSync(join(dir, 'obrazky'), { recursive: true });
  writeFileSync(join(dir, 'balicek.json'), SAMPLE_IMPORT_JSON);
  for (const f of ['bunka-stavba.webp', 'mitoza-metafaze.webp']) if (f !== opts.skip) writeFileSync(join(dir, 'obrazky', f), WEBP);
  if (opts.extra) writeFileSync(join(dir, 'obrazky', opts.extra), WEBP);
  return dir;
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'balicek-'));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('balicek:check a balicek:pack', () => {
  it('platný balíček (složka) → zabalit → zkontrolovat ZIP', () => {
    const dir = makePackage('biologie-prednaska-02');
    const r = checkPackage(dir);
    expect(r.errors).toEqual([]);
    expect(r.images.size).toBe(2);
    const zip = packPackage(dir, join(root, 'out'));
    expect(zip.endsWith('biologie-prednaska-02.zip')).toBe(true);
    const fromZip = checkPackage(zip);
    expect(fromZip.errors).toEqual([]);
    expect(fromZip.images.size).toBe(2);
  });

  it('chybějící obrázek = chyba, balíček se nezabalí', () => {
    const dir = makePackage('chybi', { skip: 'mitoza-metafaze.webp' });
    expect(checkPackage(dir).errors).toContain('Okruh „Buňka“, karta 2: obrázek obrazky/mitoza-metafaze.webp v balíčku chybí.');
    expect(() => packPackage(dir, join(root, 'out'))).toThrow(/chybí/);
  });

  it('nepoužitý obrázek = varování a do ZIPu se nedostane', () => {
    const dir = makePackage('navic', { extra: 'navic.webp' });
    const r = checkPackage(dir);
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual(['Soubor obrazky/navic.webp nic nepoužívá – neimportuje se.']);
    const zipped = checkPackage(packPackage(dir, join(root, 'out')));
    expect(zipped.warnings).toEqual([]);
  });

  it('validate:content – balíček jako složka vyžaduje id', () => {
    const dir = makePackage('content-bez-id');
    const reports = validateContentFiles([{ name: 'content-bez-id/', files: readFolderFiles(dir) }]);
    expect(reports[0].errors[0]).toMatch(/chybí povinné pole „id“/);
  });

  it('balíček verze 3: obrázek v lekci se počítá jako použitý, chybějící je chyba', () => {
    const dir = join(root, 'ucebnice');
    mkdirSync(join(dir, 'obrazky'), { recursive: true });
    const lesson = { ...lessonL2(), predpoklady: [], stranky: [{ bloky: [{ typ: 'text', obsah: '![Schéma](obrazky/schema.webp)' }] }] };
    writeFileSync(join(dir, 'balicek.json'), JSON.stringify({ ...v3File(), okruhy: [{ nazev: 'Buňka', lekce: [lesson] }] }));
    expect(checkPackage(dir).errors.join(' ')).toMatch(/obrazky\/schema\.webp/);
    writeFileSync(join(dir, 'obrazky', 'schema.webp'), WEBP);
    const r = checkPackage(dir);
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.file?.okruhy[0].lekce).toHaveLength(1);
  });
});
