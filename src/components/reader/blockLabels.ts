import type { LessonBlock } from '../../lib/model';

/** Názvy typů bloků v UI. */
export const BLOCK_LABELS: Record<LessonBlock['type'], string> = {
  text: 'Text',
  estimate: 'Odhadni',
  why: 'Proč?',
  check: 'Zkontroluj se',
  ownWords: 'Vysvětli vlastními slovy',
  steps: 'Krok za krokem',
  expand: 'Rozbal',
  mnemonic: 'Pomůcka',
  hook: 'Logický háček',
  summary: 'Shrnutí',
  terms: 'Klíčové pojmy',
  task: 'Úkol',
};
