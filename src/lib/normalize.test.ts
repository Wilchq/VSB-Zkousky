import { describe, expect, it } from 'vitest';
import { normalizeForSearch, normalizeName } from './normalize';

describe('normalizeName', () => {
  it('ignoruje velikost písmen a mezery', () => {
    expect(normalizeName('  Buněčné   DÝCHÁNÍ ')).toBe('buněčné dýchání');
  });
  it('rozlišuje diakritiku', () => {
    expect(normalizeName('Buňka')).not.toBe(normalizeName('Bunka'));
  });
  it('vyhledávání ignoruje diakritiku', () => {
    expect(normalizeForSearch('Buňka')).toBe(normalizeForSearch('BUNKA'));
  });
});
