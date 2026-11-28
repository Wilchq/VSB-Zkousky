import type { ImageProcessor } from '../../lib/imageProcessing';
import { prepareImage, type PreparedImage } from './images';

export interface PreparedPackageImages {
  /** Cesta v balíčku → id obrázku (SHA-256 po případném převodu). */
  pathToId: Map<string, string>;
  /** Id → připravený obrázek k zápisu. */
  prepared: Map<string, PreparedImage>;
}

/**
 * Zpracuje obrázky balíčku (ověření typu, převod, náhled, hash) postupně, aby UI nezamrzlo.
 * Chyba u obrázku se vyhodí s cestou v hlášce.
 */
export async function preparePackageImages(
  images: ReadonlyMap<string, Uint8Array>,
  processor: ImageProcessor,
  onProgress?: (done: number, total: number) => void,
): Promise<PreparedPackageImages> {
  const pathToId = new Map<string, string>();
  const prepared = new Map<string, PreparedImage>();
  let done = 0;
  for (const [path, bytes] of images) {
    let image: PreparedImage;
    try {
      image = await prepareImage(await processor.process(bytes));
    } catch (e) {
      throw new Error(`Obrázek ${path}: ${e instanceof Error ? e.message : String(e)}`);
    }
    pathToId.set(path, image.id);
    if (!prepared.has(image.id)) prepared.set(image.id, image);
    done++;
    onProgress?.(done, images.size);
    // Uvolnit vlákno pro vykreslení UI.
    if (done % 5 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  return { pathToId, prepared };
}
