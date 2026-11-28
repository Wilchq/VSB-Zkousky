import { describe, expect, it } from 'vitest';
import { AI_PROMPT } from './prompt';
import { SAMPLE_IMPORT_JSON } from './sampleJson';
import { parseImportText } from './parse';

describe('prompt pro AI', () => {
  it('obsahuje celý ukázkový JSON a text ze zadání', () => {
    expect(AI_PROMPT).toContain(SAMPLE_IMPORT_JSON);
    expect(AI_PROMPT).not.toContain('[UKÁZKOVÝ JSON]');
    expect(AI_PROMPT).toContain('[SEM VLOŽ POZNÁMKY]');
    expect(AI_PROMPT).toContain(String.raw`KAŽDÉ zpětné lomítko zdvoj (\\frac, \\sqrt)`);
    expect(AI_PROMPT).toContain(String.raw`Nové řádky v textu piš jako \n.`);
  });
  it('ukázkový JSON v promptu je platný', () => {
    expect(parseImportText(SAMPLE_IMPORT_JSON).errors).toEqual([]);
  });
});
