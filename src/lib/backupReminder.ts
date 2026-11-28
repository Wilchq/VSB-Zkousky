const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Připomenout zálohu: mám vlastní data a poslední záloha je starší než 7 dní (nebo žádná). */
export function needsBackupReminder({ hasOwnData, lastBackupAt, now }: { hasOwnData: boolean; lastBackupAt?: number; now: number }): boolean {
  if (!hasOwnData) return false;
  return lastBackupAt === undefined || now - lastBackupAt > WEEK_MS;
}
