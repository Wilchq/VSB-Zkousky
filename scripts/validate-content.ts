/**
 * Kontrola souborů v content/.
 * Zatím ověřuje jen platnost JSON – plná validace přes sdílené zod schéma přibude v milníku 3.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(import.meta.dirname, '..', 'content');
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
let errors = 0;

for (const file of files) {
  try {
    JSON.parse(readFileSync(join(dir, file), 'utf-8'));
  } catch (e) {
    errors++;
    console.error(`✗ ${file}: neplatný JSON – ${e instanceof Error ? e.message : String(e)}`);
  }
}

if (errors > 0) {
  console.error(`\nNalezeno chyb: ${errors}`);
  process.exit(1);
}
console.log(files.length === 0 ? 'Složka content/ je prázdná – není co kontrolovat.' : `✓ Zkontrolováno souborů: ${files.length}`);
