/**
 * Verze schématu databáze a záloh. Zvyšuje se s každou novou db.version(n) v db/db.ts;
 * zároveň se do lib/backup.ts přidá migrace staršího formátu zálohy (BACKUP_MIGRATIONS).
 * (Samostatný soubor, aby se zod ze zálohy nedostal do hlavního balíčku.)
 *
 * 1 – výchozí schéma, 2 – obrázky (images, imageBlobs, imageThumbs, topicImages, imageRefs),
 * 3 – Učebnice (lessons, lessonProgress, blockResponses, lessonActivity, Card.lessonId),
 * 4 – zvýrazňování a priority sekcí ve skriptech (highlights, sectionMarks),
 * 5 – Kurzy (Subject.kind = subject | course, Subject.course s údaji kurzu),
 * 6 – myšlenková mapa (mapNodes, mapEdges, mapResults),
 * 7 – režim zakrytí ve skriptech (sectionStates, Note.previousContent).
 */
export const SCHEMA_VERSION = 7;
