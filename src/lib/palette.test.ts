import { describe, expect, it } from 'vitest';
import { contrastRatio, PALETTE, PALETTE_KEYS, THEME_BACKGROUNDS } from './palette';

describe('paleta předmětů', () => {
  it('má aspoň 10 barev', () => {
    expect(PALETTE_KEYS.length).toBeGreaterThanOrEqual(10);
  });

  it('kontrastní poměr', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
  });

  for (const key of PALETTE_KEYS) {
    it(`${key}: AA kontrast pro text ve světlém i tmavém režimu`, () => {
      for (const bg of THEME_BACKGROUNDS.light) {
        expect(contrastRatio(PALETTE[key].light, bg)).toBeGreaterThanOrEqual(4.5);
      }
      for (const bg of THEME_BACKGROUNDS.dark) {
        expect(contrastRatio(PALETTE[key].dark, bg)).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});
