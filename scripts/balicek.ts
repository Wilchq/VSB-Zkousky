/**
 * Kontrola a zabalení studijního balíčku (cesta B – lokální zpracování přes Claude Code).
 *   npm run balicek:check -- <složka nebo .zip>
 *   npm run balicek:pack -- <složka>        → balicky/<název>.zip
 * Stejné zod schéma a pravidla jako aplikace (lib/import/package.ts).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { zipSync, type Zippable } from 'fflate';
import { packageSizeError, readPackage, type PackageResult } from '../src/lib/import/package';
import { plural, WORDS } from '../src/lib/plural';
import { readPackageSource } from './packageFs';

export function checkPackage(path: string): PackageResult & { sizeError: string | null } {
  const { files, bytes } = readPackageSource(path);
  return { ...readPackage(files), sizeError: packageSizeError(bytes) };
}

/** Zabalí složku balíčku do ZIPu (jen balicek.json a použité obrázky). */
export function packPackage(dir: string, outDir: string): string {
  const result = checkPackage(dir);
  if (!result.file || result.sizeError) throw new Error([result.sizeError, ...result.errors].filter(Boolean).join('\n'));
  const { files } = readPackageSource(dir);
  const json = files.get('balicek.json') ?? [...files.entries()].find(([p]) => !p.includes('/') && p.endsWith('.json'))?.[1];
  if (!json) throw new Error('V balíčku chybí balicek.json.');
  const zippable: Zippable = { 'balicek.json': [json, { level: 6 }] };
  for (const [path, data] of result.images) zippable[path] = [data, { level: 0 }];
  mkdirSync(outDir, { recursive: true });
  const out = join(outDir, `${basename(resolve(dir))}.zip`);
  writeFileSync(out, zipSync(zippable));
  return out;
}

function report(r: ReturnType<typeof checkPackage>): boolean {
  if (r.sizeError) console.error(`✗ ${r.sizeError}`);
  for (const e of r.errors) console.error(`  chyba: ${e}`);
  for (const w of r.warnings) console.warn(`  varování: ${w}`);
  if (r.file && !r.sizeError) {
    const cards = r.file.okruhy.reduce((n, t) => n + (t.karty?.length ?? 0), 0);
    const notes = r.file.okruhy.reduce((n, t) => n + (t.poznamky?.length ?? 0), 0);
    const lessons = r.file.okruhy.reduce((n, t) => n + (t.lekce?.length ?? 0), 0);
    console.log(
      `✓ ${r.file.predmet}: ${plural(r.file.okruhy.length, WORDS.topic)}, ${plural(notes, WORDS.note)}, ${lessons ? `${plural(lessons, WORDS.lesson)}, ` : ''}${plural(cards, WORDS.card)}, ${plural(r.images.size, WORDS.image)}`,
    );
    return true;
  }
  return false;
}

const [command, target] = process.argv.slice(2);
if (command === 'check' || command === 'pack') {
  if (!target) {
    console.error(`Použití: npm run balicek:${command} -- <${command === 'check' ? 'složka nebo .zip' : 'složka'}>`);
    process.exit(1);
  }
  try {
    const ok = report(checkPackage(target));
    if (!ok) process.exit(1);
    if (command === 'pack') console.log(`Zabaleno: ${packPackage(target, 'balicky')}`);
  } catch (e) {
    console.error(`✗ ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  }
}
