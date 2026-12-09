import { describe, expect, it } from 'vitest';
import { BOOK_PROMPT, buildMapPrompt, MAP_PROMPT_TEMPLATE, PACKAGE_PROMPT, SCRIPT_PROMPT, TEXT_PROMPT } from './prompt';
import { validateImportValue } from './parse';
import { LESSON_SAMPLE_JSON, SAMPLE_IMPORT_JSON, TEXT_SAMPLE_JSON } from './sampleJson';
import { parseImportText } from './parse';
import { collectPackageImageRefs } from './packageRefs';

describe('prompty pro AI', () => {
  it('„Balíček s obrázky“ obsahuje aktuální ukázku verze 3 a text ze zadání', () => {
    expect(PACKAGE_PROMPT).toContain(SAMPLE_IMPORT_JSON);
    expect(PACKAGE_PROMPT).not.toContain('[UKÁZKOVÝ JSON]');
    expect(PACKAGE_PROMPT).toContain('[NÁZEV PŘEDMĚTU]');
    expect(PACKAGE_PROMPT).toContain(String.raw`KAŽDÉ zpětné lomítko zdvoj (\\frac, \\sqrt). Nové řádky v textu piš jako \n.`);
    expect(PACKAGE_PROMPT.endsWith('Moje materiály jsou v příloze.')).toBe(true);
    expect(PACKAGE_PROMPT).toContain('"verze" je 3');
    expect(PACKAGE_PROMPT).toContain('stylZduvodneni');
    expect(PACKAGE_PROMPT).toContain('"typ": "doplnovacka"');
    expect(BOOK_PROMPT).toContain('"typ": "doplnovacka"');
  });

  it('„Učebnice (lekce)“ obsahuje ukázku s lekcemi a hlavní pravidlo', () => {
    expect(BOOK_PROMPT).toContain(LESSON_SAMPLE_JSON);
    expect(BOOK_PROMPT).not.toContain('[UKÁZKOVÝ JSON]');
    expect(BOOK_PROMPT).toContain('Vysvětluj logiku a odvození, nesepisuj fakta.');
    expect(BOOK_PROMPT).toContain(String.raw`KAŽDÉ zpětné lomítko zdvoj (\\frac, \\sqrt)`.replace(/\\\\/g, '\\'));
  });

  it('ukázka učebnice je platná a obsahuje všechny typy bloků', () => {
    const r = parseImportText(LESSON_SAMPLE_JSON, { allowImages: true });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    const lessons = r.data!.okruhy[0].lekce!;
    const types = new Set(lessons.flatMap((l) => l.stranky.flatMap((p) => p.bloky.map((b) => b.typ))));
    expect([...types].sort()).toEqual(['hacek', 'kontrola', 'kroky', 'odhadni', 'pojmy', 'pomucka', 'proc', 'rozbal', 'shrnuti', 'text', 'vlastnimi-slovy']);
    expect(r.data!.okruhy[0].karty?.every((k) => k.lekce)).toBe(true);
  });

  it('„Jen text“ obsahuje odvozenou ukázku bez obrázků', () => {
    expect(TEXT_PROMPT).toContain(TEXT_SAMPLE_JSON);
    expect(TEXT_PROMPT).toContain('"verze" je vždy 2');
    expect(TEXT_SAMPLE_JSON).not.toMatch(/obrazky|obrazek|!\[|styl/);
    expect(JSON.parse(TEXT_SAMPLE_JSON).verze).toBe(2);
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

  it('„Skripta z prezentace“: text od uživatele a platná ukázka verze 2 bez lekcí a karet', () => {
    expect(SCRIPT_PROMPT.startsWith('Z přiložené prezentace udělej skripta do mé aplikace VŠB Zkoušky')).toBe(true);
    expect(SCRIPT_PROMPT).toContain('OBRÁZKY: NE        ← přepiš na ANO, pokud chceš pár klíčových obrázků');
    expect(SCRIPT_PROMPT).toContain(String.raw`- JSON: každé zpětné lomítko zdvoj (\\frac), nový řádek jako \n, id jen [a-z0-9-].`);
    const sample = SCRIPT_PROMPT.slice(SCRIPT_PROMPT.indexOf('UKÁZKA\n') + 'UKÁZKA\n'.length);
    const r = parseImportText(sample);
    expect(r.errors).toEqual([]);
    expect(r.data?.okruhy[0]).toMatchObject({ nazev: '03 – Vesmír a jeho míry', karty: [] });
    expect(r.data?.okruhy[0].poznamky?.[0]).toMatchObject({ id: 'zgeo-p03-1', zdroj: 'Přednáška 3, snímky 4–6' });
    const obsah = r.data?.okruhy[0].poznamky?.[0]?.obsah ?? '';
    expect(obsah.startsWith('> [!kostka]\n> ')).toBe(true);
    expect(obsah).toContain('| AU | {{150 mil. km}} |');
    for (const rule of ['> [!definice]', '> [!priklad]', '> [!nesplest]', '> [!pomucka]', 'TABULKA', '{{odpověď::nápověda}}', 'nikdy celé věty']) {
      expect(SCRIPT_PROMPT).toContain(rule);
    }
  });
  it('„Myšlenková mapa“: pravidla ze zadání, platná ukázka verze 5 a osnova na konci', () => {
    expect(MAP_PROMPT_TEMPLATE).toContain('20–60 uzlů');
    expect(MAP_PROMPT_TEMPLATE).toContain('NAPŘÍČ okruhy');
    expect(MAP_PROMPT_TEMPLATE).toContain('Popis má KAŽDÁ vazba');
    expect(MAP_PROMPT_TEMPLATE).toContain('Nic si nevymýšlej');
    expect(MAP_PROMPT_TEMPLATE).toContain('Jen JSON v jednom bloku kódu');
    const sample = MAP_PROMPT_TEMPLATE.slice(MAP_PROMPT_TEMPLATE.indexOf('UKÁZKA\n') + 7, MAP_PROMPT_TEMPLATE.indexOf('\n\nOSNOVA'));
    const r = validateImportValue(JSON.parse(sample));
    expect(r.errors).toEqual([]);
    expect(r.data?.verze).toBe(5);
    const prompt = buildMapPrompt('PŘEDMĚT: Bio [predmet]');
    expect(prompt.endsWith('OSNOVA\nPŘEDMĚT: Bio [predmet]')).toBe(true);
  });
});
