import { describe, expect, it } from 'vitest';
import { parseImportText } from '../lib/import/parse';
import { SAMPLE_DATA } from './sample';
import { SAMPLE_LESSONS } from './sampleLessons';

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
});
