import type { GradeScale, Settings } from './model';

export type NumericSettingKey = 'newCardsPerDay' | 'maxReviewsPerDay' | 'dayStartHour' | 'defaultExamMinutes' | 'defaultExamQuestions';

/** Povolené rozsahy číselných nastavení (zadání v2, 7.2). */
export const SETTING_RANGES: Record<NumericSettingKey, { min: number; max: number; label: string }> = {
  newCardsPerDay: { min: 0, max: 200, label: 'Nových karet za den' },
  maxReviewsPerDay: { min: 10, max: 1000, label: 'Maximum opakování za den' },
  dayStartHour: { min: 0, max: 6, label: 'Začátek studijního dne' },
  defaultExamMinutes: { min: 5, max: 240, label: 'Výchozí délka testu' },
  defaultExamQuestions: { min: 5, max: 200, label: 'Výchozí počet otázek' },
};

export type FieldResult = { ok: true; value: number } | { ok: false; error: string };

/** Ověří text z pole: musí to být celé číslo v rozsahu. Vrací českou chybu pro zobrazení u pole. */
export function parseSetting(key: NumericSettingKey, raw: string): FieldResult {
  const { min, max } = SETTING_RANGES[key];
  const text = raw.trim();
  if (text === '') return { ok: false, error: `Zadej číslo ${min}–${max}.` };
  const n = Number(text);
  if (!Number.isInteger(n)) return { ok: false, error: `Musí to být celé číslo ${min}–${max}.` };
  if (n < min || n > max) return { ok: false, error: `Povolený rozsah je ${min}–${max}.` };
  return { ok: true, value: n };
}

/** Ověří hranici stupnice v poli (celé číslo 0–100). */
export function parseGradeBound(raw: string): FieldResult {
  const text = raw.trim();
  const n = Number(text);
  if (text === '' || !Number.isInteger(n) || n < 0 || n > 100) return { ok: false, error: 'Celé číslo 0–100.' };
  return { ok: true, value: n };
}

/** Náhled stupnice: „1: ≥ 90 %, 2: ≥ 75 %, 3: ≥ 60 %, 4: ≥ 45 %, 5: méně“. */
export function gradeScalePreview(scale: GradeScale): string {
  return [...scale.map((v, i) => `${i + 1}: ≥ ${v} %`), '5: méně'].join(', ');
}

/** Hodnoty, které tlačítko „Obnovit výchozí“ vrátí pro danou sekci. */
export function defaultsFor<K extends keyof Settings>(defaults: Settings, keys: readonly K[]): Pick<Settings, K> {
  const out = {} as Pick<Settings, K>;
  for (const k of keys) out[k] = defaults[k];
  return out;
}
