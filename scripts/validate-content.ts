/**
 * npm run validate:content
 * Zkontroluje content/*.json i balíčky jako složky content/<název>/ (balicek.json + obrazky/)
 * stejným zod schématem a pravidly jako aplikace. `id` je povinné a unikátní napříč všemi soubory.
 * Běží i v CI – při chybě se nic nenasadí.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { validateContentFiles, type ContentFileInput } from '../src/lib/import/contentValidation';
import { packageSizeError } from '../src/lib/import/package';
import { plural, WORDS } from '../src/lib/plural';
import { readFolderFiles } from './packageFs';

const dir = join(import.meta.dirname, '..', 'content');
const inputs: ContentFileInput[] = [];
const sizeErrors = new Map<string, string>();

for (const name of readdirSync(dir).sort()) {
  const full = join(dir, name);
  if (statSync(full).isDirectory()) {
    if (!existsSync(join(full, 'balicek.json'))) continue;
    const files = readFolderFiles(full);
    const err = packageSizeError([...files.values()].reduce((s, f) => s + f.byteLength, 0));
    if (err) sizeErrors.set(`${name}/`, err);
    inputs.push({ name: `${name}/`, files });
  } else if (name.endsWith('.json')) {
    inputs.push({ name, text: readFileSync(full, 'utf-8') });
  }
}

if (inputs.length === 0) {
  console.log('Složka content/ je prázdná – není co kontrolovat.');
  process.exit(0);
}

const reports = validateContentFiles(inputs);
let errorCount = 0;

for (const r of reports) {
  const sizeError = sizeErrors.get(r.name);
  if (sizeError) r.errors.push(sizeError);
  if (r.errors.length === 0) {
    const cards = r.file?.okruhy.reduce((n, t) => n + (t.karty?.length ?? 0), 0) ?? 0;
    const images = r.file?.okruhy.reduce((n, t) => n + (t.obrazky?.length ?? 0), 0) ?? 0;
    console.log(
      `✓ ${r.name} – ${r.file?.predmet}: ${plural(r.file?.okruhy.length ?? 0, WORDS.topic)}, ${plural(cards, WORDS.card)}${images ? `, ${plural(images, WORDS.image)} v galerii` : ''}`,
    );
  } else {
    console.error(`✗ ${r.name}`);
    for (const e of r.errors) console.error(`    chyba: ${e}`);
  }
  for (const w of r.warnings) console.warn(`    varování: ${w}`);
  errorCount += r.errors.length;
}

if (errorCount > 0) {
  console.error(`\nNalezeno chyb: ${errorCount}. Oprav je a spusť kontrolu znovu.`);
  process.exit(1);
}
console.log(`\nVše v pořádku (${plural(inputs.length, WORDS.file)}).`);
