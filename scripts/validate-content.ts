/**
 * npm run validate:content
 * Zkontroluje všechny soubory v content/ stejným zod schématem jako import v aplikaci.
 * `id` je povinné a unikátní napříč soubory. Běží i v CI – při chybě se nic nenasadí.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateContentFiles } from '../src/lib/import/contentValidation';
import { plural, WORDS } from '../src/lib/plural';

const dir = join(import.meta.dirname, '..', 'content');
const names = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .sort();

if (names.length === 0) {
  console.log('Složka content/ je prázdná – není co kontrolovat.');
  process.exit(0);
}

const reports = validateContentFiles(names.map((name) => ({ name, text: readFileSync(join(dir, name), 'utf-8') })));
let errorCount = 0;

for (const r of reports) {
  if (r.errors.length === 0) {
    const cards = r.file?.okruhy.reduce((n, t) => n + (t.karty?.length ?? 0), 0) ?? 0;
    console.log(`✓ ${r.name} – ${r.file?.predmet}: ${plural(r.file?.okruhy.length ?? 0, WORDS.topic)}, ${plural(cards, WORDS.card)}`);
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
console.log(`\nVše v pořádku (${plural(names.length, WORDS.file)}).`);
