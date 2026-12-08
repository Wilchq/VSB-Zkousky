import { describe, expect, it } from 'vitest';
import { parseImportText } from '../lib/import/parse';
import { SAMPLE_DATA } from './sample';
import { SAMPLE_LESSONS } from './sampleLessons';
import { SAMPLE_COURSE } from './sampleCourse';
import { SAMPLE_MAP } from './sampleMap';

describe('ukázková data', () => {
  it('ukázkový předmět i s lekcemi projde kontrolou formátu verze 3 a pokrývá všechny typy bloků', () => {
    const file = {
      ...SAMPLE_DATA,
      verze: 3,
      okruhy: SAMPLE_DATA.okruhy.map((t) => ({
        ...t,
        obrazky: [
          { soubor: 'obrazky/bunka.svg', popis: 'buňka' },
          { soubor: 'obrazky/mitochondrie.svg', popis: 'mitochondrie' },
        ],
        lekce: SAMPLE_LESSONS[t.nazev]?.lessons ?? [],
        karty: [...(t.karty ?? []), ...(SAMPLE_LESSONS[t.nazev]?.cards ?? [])],
      })),
    };
    const r = parseImportText(JSON.stringify(file), { allowImages: true });
    expect(r.errors).toEqual([]);
    const types = new Set(Object.values(SAMPLE_LESSONS).flatMap((t) => t.lessons.flatMap((l) => l.stranky.flatMap((p) => p.bloky.map((b) => b.typ)))));
    expect(types.size).toBe(11);
  });

  it('ukázkový kurz projde kontrolou formátu verze 4: 2 moduly, 3 lekce, úkoly s kódem', () => {
    const r = parseImportText(JSON.stringify(SAMPLE_COURSE));
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    const file = r.data!;
    expect(file.kurz?.zdroje.every((z) => z.url.startsWith('https://'))).toBe(true);
    expect(file.okruhy).toHaveLength(2);
    const lessons = file.okruhy.flatMap((t) => t.lekce ?? []);
    expect(lessons).toHaveLength(3);
    const tasks = lessons.flatMap((l) => l.stranky.flatMap((p) => p.bloky)).filter((b) => b.typ === 'ukol');
    expect(tasks.length).toBeGreaterThan(0);
    expect(tasks.every((b) => b.typ === 'ukol' && b.reseni.includes('```python'))).toBe(true);
  });

  it('ukázková mapa projde kontrolou formátu verze 5 bez varování', () => {
    const r = parseImportText(JSON.stringify(SAMPLE_MAP));
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.data?.mapa?.uzly).toHaveLength(7);
  });
});
