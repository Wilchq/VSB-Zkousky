import { describe, expect, it } from 'vitest';
import { PACKAGE_PROMPT, TEXT_PROMPT } from './prompt';
import { SAMPLE_IMPORT_JSON, TEXT_SAMPLE_JSON } from './sampleJson';
import { parseImportText } from './parse';
import { collectPackageImageRefs } from './packageRefs';

describe('prompty pro AI', () => {
  it('„Balíček s obrázky“ obsahuje aktuální ukázku verze 2 a text ze zadání', () => {
    expect(PACKAGE_PROMPT).toContain(SAMPLE_IMPORT_JSON);
    expect(PACKAGE_PROMPT).not.toContain('[UKÁZKOVÝ JSON]');
    expect(PACKAGE_PROMPT).toContain('[NÁZEV PŘEDMĚTU]');
    expect(PACKAGE_PROMPT).toContain(String.raw`KAŽDÉ zpětné lomítko zdvoj (\\frac, \\sqrt). Nové řádky v textu piš jako \n.`);
    expect(PACKAGE_PROMPT.endsWith('Moje materiály jsou v příloze.')).toBe(true);
  });

  it('„Jen text“ obsahuje odvozenou ukázku bez obrázků', () => {
    expect(TEXT_PROMPT).toContain(TEXT_SAMPLE_JSON);
    expect(TEXT_PROMPT).toContain('"verze" je vždy 2');
    expect(TEXT_SAMPLE_JSON).not.toMatch(/obrazky|obrazek|!\[/);
  });

  it('obě ukázky jsou platné', () => {
    const pkg = parseImportText(SAMPLE_IMPORT_JSON, { allowImages: true });
    expect(pkg.errors).toEqual([]);
    expect(collectPackageImageRefs(pkg.data!).map((r) => r.path)).toEqual([
      'obrazky/bunka-stavba.webp',
      'obrazky/mitoza-metafaze.webp',
      'obrazky/bunka-stavba.webp',
      'obrazky/mitoza-metafaze.webp',
    ]);
    const text = parseImportText(TEXT_SAMPLE_JSON);
    expect(text.errors).toEqual([]);
    expect(text.data?.okruhy[0].karty).toHaveLength(4);
    expect(text.data?.okruhy[0].poznamky?.[0].obsah).toBe('## Organely\n\n- **Mitochondrie** – buněčné dýchání\n- **Ribozomy** – syntéza bílkovin');
  });

  it('JSON s obrázky vložený jako text = chyba „importuj celý balíček“', () => {
    expect(parseImportText(SAMPLE_IMPORT_JSON).errors).toEqual(['Tento materiál obsahuje obrázky – importuj celý balíček .zip.']);
  });
});
