import { BACKUP_FORMAT, backupFileName, parseBackupText, type BackupFile, type BackupParseResult } from './backup';
import { sha256BytesHex } from './hash';
import { MIME_EXTENSION } from './images';
import type { ImageMeta } from './model';
import { createZip, isZip, readZip, strFromU8, strToU8, type ZipSource } from './zip';

export const BACKUP_JSON_NAME = 'zaloha.json';

export function backupZipFileName(now: number): string {
  return backupFileName(now).replace(/\.json$/, '.zip');
}

export function imagePath(meta: Pick<ImageMeta, 'id' | 'mime'>): string {
  return `obrazky/${meta.id}.${MIME_EXTENSION[meta.mime]}`;
}

/** Zabalí zálohu: zaloha.json + obrazky/<id>.<přípona>. Obrázky se načítají postupně přes loadImage. */
export function createBackupZip(
  backup: BackupFile,
  loadImage: (id: string) => Promise<Uint8Array>,
  onProgress?: (done: number) => void,
): Promise<Uint8Array[]> {
  const sources: ZipSource[] = [
    { path: BACKUP_JSON_NAME, compress: true, load: async () => strToU8(JSON.stringify(backup)) },
    ...backup.data.images.map((meta) => ({ path: imagePath(meta), compress: meta.mime === 'image/svg+xml', load: () => loadImage(meta.id) })),
  ];
  return createZip(sources, onProgress);
}

export interface BackupWithImages extends BackupParseResult {
  /** Data obrázků podle id (ověřená podle hash). */
  imageData: Map<string, Uint8Array>;
}

/** Načte zálohu ze souboru: ZIP (verze 2) nebo starý JSON (verze 1, bez obrázků). */
export async function readBackupFile(bytes: Uint8Array): Promise<BackupWithImages> {
  if (!isZip(bytes)) {
    return { ...parseBackupText(strFromU8(bytes)), imageData: new Map() };
  }
  let files: Map<string, Uint8Array>;
  try {
    files = await readZip(bytes);
  } catch {
    return { errors: ['ZIP se nepodařilo rozbalit – soubor je poškozený.'], imageData: new Map() };
  }
  const json = files.get(BACKUP_JSON_NAME);
  if (!json) {
    return {
      errors: [`V ZIPu chybí ${BACKUP_JSON_NAME} – tohle není záloha z této aplikace (studijní balíčky se importují přes Import).`],
      imageData: new Map(),
    };
  }
  const parsed = parseBackupText(strFromU8(json));
  if (!parsed.backup) return { ...parsed, imageData: new Map() };

  const errors: string[] = [];
  const imageData = new Map<string, Uint8Array>();
  for (const meta of parsed.backup.data.images) {
    const data = files.get(imagePath(meta));
    if (!data) {
      errors.push(`Obrázek ${imagePath(meta)} v záloze chybí.`);
      continue;
    }
    if ((await sha256BytesHex(data)) !== meta.id) {
      errors.push(`Obrázek ${imagePath(meta)} je poškozený (nesedí kontrolní součet).`);
      continue;
    }
    imageData.set(meta.id, data);
  }
  if (errors.length > 0) return { errors, imageData: new Map() };
  return { ...parsed, imageData };
}

export { BACKUP_FORMAT };
