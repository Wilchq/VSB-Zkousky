/**
 * Verze schématu databáze a záloh. Zvyšuje se s každou novou db.version(n) v db/db.ts;
 * zároveň se do lib/backup.ts přidá migrace staršího formátu zálohy (BACKUP_MIGRATIONS).
 * (Samostatný soubor, aby se zod ze zálohy nedostal do hlavního balíčku.)
 */
export const SCHEMA_VERSION = 1;
