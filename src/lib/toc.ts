import { normalizeMath } from './markdown';

export interface TocHeading {
  level: 2 | 3;
  text: string;
  /** Číslo řádku v normalizovaném Markdownu (shodné s pozicí uzlu při vykreslení). */
  line: number;
}

/** Odstraní z textu nadpisu Markdown (tučné, kód, odkazy, $ u vzorců). */
export function plainHeading(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|\*|_|`|~~)/g, '')
    .replace(/\$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Nadpisy ## a ### z Markdownu (mimo bloky kódu) pro obsah poznámky. */
export function extractHeadings(markdown: string): TocHeading[] {
  const lines = normalizeMath(markdown).split('\n');
  const result: TocHeading[] = [];
  let fence: string | null = null;
  lines.forEach((line, i) => {
    const fenceMatch = line.match(/^\s{0,3}(```|~~~)/);
    if (fenceMatch) {
      if (fence === null) fence = fenceMatch[1];
      else if (fenceMatch[1] === fence) fence = null;
      return;
    }
    if (fence !== null) return;
    const m = line.match(/^\s{0,3}(#{2,3})\s+(.+?)\s*#*\s*$/);
    if (m) {
      const text = plainHeading(m[2]);
      if (text) result.push({ level: m[1].length as 2 | 3, text, line: i + 1 });
    }
  });
  return result;
}

/** Id kotvy nadpisu – stejné ve vykreslení i v obsahu. */
export function headingId(prefix: string, line: number): string {
  return `${prefix}-l${line}`;
}
