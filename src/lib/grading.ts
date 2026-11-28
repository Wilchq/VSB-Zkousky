import type { GradeScale } from './model';

export const DEFAULT_GRADE_SCALE: GradeScale = [90, 75, 60, 45];

/** Známka 1–5 podle procent: 1 ≥ scale[0], 2 ≥ scale[1], 3 ≥ scale[2], 4 ≥ scale[3], jinak 5. */
export function gradeFor(percent: number, scale: GradeScale = DEFAULT_GRADE_SCALE): number {
  for (let i = 0; i < scale.length; i++) {
    if (percent >= scale[i]) return i + 1;
  }
  return 5;
}

/** Ověří stupnici: celá čísla 0–100, hranice musí klesat. Vrací české chyby. */
export function validateGradeScale(scale: readonly number[]): string[] {
  const errors: string[] = [];
  if (scale.length !== 4) return ['Stupnice musí mít 4 hranice (pro známky 1–4).'];
  scale.forEach((v, i) => {
    if (!Number.isFinite(v) || v < 0 || v > 100) errors.push(`Hranice pro známku ${i + 1} musí být číslo 0–100.`);
  });
  for (let i = 1; i < scale.length; i++) {
    if (scale[i] >= scale[i - 1]) errors.push(`Hranice pro známku ${i + 1} (${scale[i]} %) musí být nižší než pro známku ${i} (${scale[i - 1]} %).`);
  }
  return errors;
}
