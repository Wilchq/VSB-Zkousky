import { db } from '../../db/db';
import { saveImage } from '../../db/repo/images';
import { imageUrl } from '../../lib/images';
import { promptDialog } from '../../store/prompt';
import { toast } from '../../store/toast';
import { currentTime } from '../clock';
import { browserImageProcessor } from './imageProcessor';

/** Popis předvyplněný z názvu souboru: „bunka-stavba.webp“ → „bunka stavba“. */
export function captionFromFileName(name: string): string {
  return name
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
}

export interface StoredFile {
  imageId: string;
  fileName: string;
}

/** Zpracuje a uloží obrázky (převod, náhled, hash). Chyby oznámí toastem. */
export async function storeImageFiles(files: readonly File[]): Promise<StoredFile[]> {
  const out: StoredFile[] = [];
  for (const file of files) {
    try {
      const processed = await browserImageProcessor.process(new Uint8Array(await file.arrayBuffer()));
      out.push({ imageId: await saveImage(db, processed, currentTime()), fileName: file.name || 'obrázek' });
    } catch (e) {
      toast(`${file.name || 'Obrázek'}: ${e instanceof Error ? e.message : String(e)}`, 'error');
    }
  }
  return out;
}

/** Obrázky → uložit → zeptat se na popis → Markdown `![popis](obrazek:<id>)`. */
export async function imagesToMarkdown(files: readonly File[]): Promise<string[]> {
  const stored = await storeImageFiles(files);
  const out: string[] = [];
  for (const s of stored) {
    const answer = await promptDialog({
      title: 'Popis obrázku',
      message: 'Krátce popiš, co je na obrázku (zobrazí se jako popisek a pro čtečky obrazovky).',
      fields: [{ key: 'alt', label: 'Popis', initial: captionFromFileName(s.fileName) }],
      submitLabel: 'Vložit',
    });
    if (!answer) continue;
    out.push(`![${answer.alt.trim().replace(/[[\]]/g, '')}](${imageUrl(s.imageId)})`);
  }
  return out;
}

/** Obrázky ze schránky nebo přetažení. */
export function imageFilesFrom(data: DataTransfer | null): File[] {
  if (!data) return [];
  return [...data.files].filter((f) => f.type.startsWith('image/') || /\.(webp|png|jpe?g|svg)$/i.test(f.name));
}
