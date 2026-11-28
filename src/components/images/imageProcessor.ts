import { detectImageMime, fitWithin, needsConversion, svgSize, THUMB_SIDE, MAX_IMAGE_SIDE, WEBP_QUALITY } from '../../lib/images';
import type { ImageProcessor, ProcessedImage } from '../../lib/imageProcessing';
import type { ImageMime } from '../../lib/model';

export const MAX_IMAGE_FILE_BYTES = 10 * 1024 * 1024;

function copyBuffer(bytes: Uint8Array): ArrayBuffer {
  const out = new Uint8Array(bytes.byteLength);
  out.set(bytes);
  return out.buffer;
}

async function encode(bitmap: ImageBitmap, width: number, height: number, quality: number): Promise<{ data: ArrayBuffer; mime: ImageMime }> {
  let blob: Blob | null;
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Prohlížeč neumí kreslit obrázky.');
    ctx.drawImage(bitmap, 0, 0, width, height);
    blob = await canvas.convertToBlob({ type: 'image/webp', quality });
  } else {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Prohlížeč neumí kreslit obrázky.');
    ctx.drawImage(bitmap, 0, 0, width, height);
    blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
  }
  if (!blob) throw new Error('Obrázek se nepodařilo převést.');
  // Prohlížeč bez podpory WebP vrátí PNG.
  const mime: ImageMime = blob.type === 'image/webp' ? 'image/webp' : blob.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
  return { data: await blob.arrayBuffer(), mime };
}

async function decode(bytes: Uint8Array, mime: ImageMime): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(new Blob([copyBuffer(bytes)], { type: mime }));
  } catch {
    throw new Error('Obrázek je poškozený nebo ho prohlížeč neumí přečíst.');
  }
}

/** Zpracování obrázků v prohlížeči: ověření typu podle obsahu, převod velkých rastrů na WebP, náhled. */
export const browserImageProcessor: ImageProcessor = {
  async process(bytes: Uint8Array): Promise<ProcessedImage> {
    if (bytes.byteLength > MAX_IMAGE_FILE_BYTES) throw new Error('Obrázek je větší než 10 MB.');
    const mime = detectImageMime(bytes);
    if (!mime) throw new Error('Nepodporovaný typ souboru – povolené jsou obrázky WebP, PNG, JPEG a SVG.');
    if (mime === 'image/svg+xml') {
      const { width, height } = svgSize(new TextDecoder().decode(bytes));
      const data = copyBuffer(bytes);
      return { data, mime, width, height, thumb: data.slice(0) };
    }
    const bitmap = await decode(bytes, mime);
    try {
      let data = copyBuffer(bytes);
      let outMime: ImageMime = mime;
      let { width, height } = bitmap;
      if (needsConversion(mime, width, height, bytes.byteLength)) {
        const size = fitWithin(width, height, MAX_IMAGE_SIDE);
        const encoded = await encode(bitmap, size.width, size.height, WEBP_QUALITY);
        data = encoded.data;
        outMime = encoded.mime;
        width = size.width;
        height = size.height;
      }
      const t = fitWithin(bitmap.width, bitmap.height, THUMB_SIDE);
      const thumb = await encode(bitmap, t.width, t.height, 0.8);
      return { data, mime: outMime, width, height, thumb: thumb.data };
    } finally {
      bitmap.close();
    }
  },

  async thumbnail(data: ArrayBuffer, mime: ImageMime): Promise<ArrayBuffer> {
    if (mime === 'image/svg+xml') return data.slice(0);
    const bitmap = await decode(new Uint8Array(data), mime);
    try {
      const t = fitWithin(bitmap.width, bitmap.height, THUMB_SIDE);
      return (await encode(bitmap, t.width, t.height, 0.8)).data;
    } finally {
      bitmap.close();
    }
  },
};
