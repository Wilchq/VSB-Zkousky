import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from './model';
import { defaultsFor, gradeScalePreview, parseGradeBound, parseSetting, SETTING_RANGES } from './settingsRules';

describe('parseSetting', () => {
  it('přijme celé číslo v rozsahu včetně hranic', () => {
    expect(parseSetting('newCardsPerDay', '0')).toEqual({ ok: true, value: 0 });
    expect(parseSetting('newCardsPerDay', ' 200 ')).toEqual({ ok: true, value: 200 });
    expect(parseSetting('dayStartHour', '6')).toEqual({ ok: true, value: 6 });
  });

  it('odmítne mimo rozsah, desetinné a prázdné hodnoty', () => {
    expect(parseSetting('newCardsPerDay', '201')).toEqual({ ok: false, error: 'Povolený rozsah je 0–200.' });
    expect(parseSetting('maxReviewsPerDay', '9')).toMatchObject({ ok: false });
    expect(parseSetting('dayStartHour', '7')).toMatchObject({ ok: false });
    expect(parseSetting('defaultExamMinutes', '4')).toMatchObject({ ok: false });
    expect(parseSetting('defaultExamQuestions', '2.5')).toEqual({ ok: false, error: 'Musí to být celé číslo 5–200.' });
    expect(parseSetting('defaultExamQuestions', '')).toEqual({ ok: false, error: 'Zadej číslo 5–200.' });
    expect(parseSetting('defaultExamQuestions', 'abc')).toMatchObject({ ok: false });
  });

  it('rozsahy odpovídají zadání a výchozí hodnoty v nich leží', () => {
    expect(SETTING_RANGES.maxReviewsPerDay).toMatchObject({ min: 10, max: 1000 });
    expect(SETTING_RANGES.defaultExamMinutes).toMatchObject({ min: 5, max: 240 });
    for (const key of Object.keys(SETTING_RANGES) as (keyof typeof SETTING_RANGES)[]) {
      expect(parseSetting(key, String(DEFAULT_SETTINGS[key])).ok).toBe(true);
    }
  });
});

describe('stupnice', () => {
  it('hranice 0–100', () => {
    expect(parseGradeBound('100')).toEqual({ ok: true, value: 100 });
    expect(parseGradeBound('101').ok).toBe(false);
    expect(parseGradeBound('-1').ok).toBe(false);
    expect(parseGradeBound('').ok).toBe(false);
  });

  it('náhled', () => {
    expect(gradeScalePreview([90, 75, 60, 45])).toBe('1: ≥ 90 %, 2: ≥ 75 %, 3: ≥ 60 %, 4: ≥ 45 %, 5: méně');
  });
});

describe('defaultsFor', () => {
  it('vrátí jen vybrané klíče', () => {
    expect(defaultsFor(DEFAULT_SETTINGS, ['gradeScale', 'defaultExamMinutes'])).toEqual({ gradeScale: [90, 75, 60, 45], defaultExamMinutes: 30 });
  });
});
