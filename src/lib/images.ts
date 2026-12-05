import type { CardContent, ImageMime, LessonBlock, LessonContent } from './model';

/** Interní odkaz na obrázek v Markdownu a v poli image karty: `obrazek:<sha256>`. */
export const IMAGE_SCHEME = 'obrazek:';
const ID_RE = /^[0-9a-f]{64}$/;

export function imageUrl(id: string): string {
  return `${IMAGE_SCHEME}${id}`;
}

/** Vrátí id z `obrazek:<id>`, jinak null. */
export function parseImageUrl(url: string | null | undefined): string | null {
  if (!url || !url.startsWith(IMAGE_SCHEME)) return null;
  const id = url.slice(IMAGE_SCHEME.length).trim();
  return ID_RE.test(id) ? id : null;
}

/** Markdown obrázky: ![alt](cíl "titulek"). Cíl může být i v <…>. */
const MD_IMAGE_RE = /!\[((?:[^\]\\]|\\.)*)\]\(\s*<?([^)\s>]+)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g;

export interface MarkdownImage {
  alt: string;
  target: string;
}

/** Všechny obrázky v Markdownu (v pořadí výskytu). */
export function markdownImages(markdown: string): MarkdownImage[] {
  const out: MarkdownImage[] = [];
  for (const m of markdown.matchAll(MD_IMAGE_RE)) out.push({ alt: m[1].replace(/\\(.)/g, '$1').trim(), target: m[2] });
  return out;
}

/** Id interních obrázků (`obrazek:<id>`) v textech – bez duplicit, v pořadí výskytu. */
export function collectImageRefs(...markdowns: (string | undefined)[]): string[] {
  const ids = new Set<string>();
  for (const md of markdowns) {
    if (!md) continue;
    for (const img of markdownImages(md)) {
      const id = parseImageUrl(img.target);
      if (id) ids.add(id);
    }
  }
  return [...ids];
}

/** Všechny texty karty, ve kterých může být Markdown. */
export function cardTexts(card: CardContent): string[] {
  const texts = [card.question, card.explanation ?? ''];
  if (card.type === 'flashcard' || card.type === 'open') texts.push(card.answer);
  if (card.type === 'mcq') texts.push(...card.options);
  return texts;
}

/** Obrázky karty: pole image + obrázky v Markdownu všech polí. */
export function collectCardImageRefs(card: CardContent): string[] {
  const refs = collectImageRefs(...cardTexts(card));
  if (card.image && !refs.includes(card.image.imageId)) refs.unshift(card.image.imageId);
  return refs;
}

/** Všechny texty bloku lekce, ve kterých může být Markdown. */
export function blockTexts(block: LessonBlock): string[] {
  switch (block.type) {
    case 'text':
    case 'mnemonic':
    case 'hook':
      return [block.content];
    case 'estimate':
      return [block.question, block.reveal, ...(block.options ?? [])];
    case 'why':
      return [block.question, block.answer];
    case 'check':
      return [block.question, block.explanation, ...(block.kind === 'mcq' ? block.options : []), ...(block.kind === 'open' ? [block.answer] : [])];
    case 'ownWords':
      return [block.prompt, block.model];
    case 'steps':
      return [block.title ?? '', block.intro ?? '', ...block.steps.flatMap((s) => [s.content, s.why])];
    case 'expand':
      return [block.title, block.content];
    case 'summary':
      return block.points;
    case 'terms':
      return block.terms.flatMap((t) => [t.term, t.meaning]);
    case 'task':
      return [block.prompt, block.hint ?? '', block.solution];
  }
}

/** Všechny texty lekce s Markdownem (cíle, zdůvodnění, všechny bloky všech stránek). */
export function lessonTexts(lesson: Pick<LessonContent, 'goals' | 'reason' | 'pages'>): string[] {
  return [...lesson.goals, lesson.reason ?? '', ...lesson.pages.flatMap((p) => p.blocks.flatMap(blockTexts))];
}

/** Id obrázků použitých v lekci. */
export function collectLessonImageRefs(lesson: Pick<LessonContent, 'goals' | 'reason' | 'pages'>): string[] {
  return collectImageRefs(...lessonTexts(lesson));
}

/**
 * Přepíše cíle obrázků v Markdownu podle mapy (např. `obrazky/a.webp` → `obrazek:<id>`).
 * Cíle, které v mapě nejsou, nechá být.
 */
export function rewriteImageTargets(markdown: string, map: ReadonlyMap<string, string>): string {
  return markdown.replace(MD_IMAGE_RE, (whole: string, _alt: string, target: string) => {
    const replacement = map.get(target);
    return replacement ? whole.replace(target, replacement) : whole;
  });
}

/* ---------- Typ obrázku podle obsahu (magic bytes) ---------- */

function startsWith(bytes: Uint8Array, sig: number[], offset = 0): boolean {
  return sig.every((b, i) => bytes[offset + i] === b);
}

/** Rozpozná typ obrázku podle prvních bajtů. SVG podle textu `<svg`. */
export function detectImageMime(bytes: Uint8Array): ImageMime | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  const head = new TextDecoder('utf-8').decode(bytes.subarray(0, 1024)).replace(/^\uFEFF/, '').trimStart();
  if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(head)) return 'image/svg+xml';
  return null;
}

export const MIME_EXTENSION: Record<ImageMime, string> = {
  'image/webp': 'webp',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/svg+xml': 'svg',
};

export function extensionToMime(ext: string): ImageMime | null {
  switch (ext.toLowerCase()) {
    case 'webp':
      return 'image/webp';
    case 'png':
      return 'image/png';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'svg':
      return 'image/svg+xml';
    default:
      return null;
  }
}

/** Rozměry SVG z atributů width/height, případně z viewBox. */
export function svgSize(text: string): { width: number; height: number } {
  const tag = text.match(/<svg[^>]*>/i)?.[0] ?? '';
  const attr = (name: string) => {
    const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*["']\\s*([\\d.]+)(px)?\\s*["']`, 'i'));
    return m ? Number(m[1]) : NaN;
  };
  let width = attr('width');
  let height = attr('height');
  const vb = tag.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i);
  if ((!width || !height) && vb) {
    const vw = Number(vb[1]);
    const vh = Number(vb[2]);
    if (!width && !height) {
      width = vw;
      height = vh;
    } else if (!width) width = (height * vw) / vh;
    else height = (width * vh) / vw;
  }
  return { width: Math.round(width) || 300, height: Math.round(height) || 150 };
}

/* ---------- Pravidla převodu ---------- */

export const MAX_IMAGE_SIDE = 2000;
export const MAX_IMAGE_BYTES_BEFORE_CONVERT = 1.5 * 1024 * 1024;
export const THUMB_SIDE = 400;
export const WEBP_QUALITY = 0.85;

/** Má se rastrový obrázek převést na WebP (moc velký rozměr nebo soubor)? */
export function needsConversion(mime: ImageMime, width: number, height: number, bytes: number): boolean {
  if (mime === 'image/svg+xml') return false;
  return Math.max(width, height) > MAX_IMAGE_SIDE || bytes > MAX_IMAGE_BYTES_BEFORE_CONVERT;
}

/** Cílové rozměry, aby delší strana byla nejvýš `max`. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= max) return { width, height };
  const scale = max / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
