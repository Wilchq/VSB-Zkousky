import type { ImageMime } from './model';

/** Výsledek zpracování obrázku (po případném převodu na WebP). */
export interface ProcessedImage {
  data: ArrayBuffer;
  mime: ImageMime;
  width: number;
  height: number;
  /** Náhled (WebP, delší strana 400 px; u SVG kopie originálu). */
  thumb: ArrayBuffer;
}

/**
 * Vrstva pro práci s obrázky (dekódování, převod, náhled). V prohlížeči ji implementuje
 * components/imageProcessor.ts (canvas), v testech a skriptech se nahrazuje.
 */
export interface ImageProcessor {
  /** Ověří typ podle obsahu, případně převede na WebP a vytvoří náhled. Při chybě vyhodí Error s českou zprávou. */
  process(bytes: Uint8Array): Promise<ProcessedImage>;
  /** Jen náhled ze známých dat (při obnově zálohy). */
  thumbnail(data: ArrayBuffer, mime: ImageMime): Promise<ArrayBuffer>;
}
