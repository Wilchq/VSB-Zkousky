/**
 * Ukotvení zvýraznění podle textu (jako W3C TextQuoteSelector + TextPositionSelector jako nápověda).
 * Pracuje nad prostým textem vykreslené poznámky; hledání je čistá funkce bez DOM.
 */

/** Kolik znaků kontextu před a za citátem se ukládá. */
export const CONTEXT_LENGTH = 32;

export interface TextQuoteSelector {
  /** Citovaný (zvýrazněný) text. */
  exact: string;
  /** Kontext těsně před citátem (nejvýš CONTEXT_LENGTH znaků). */
  prefix: string;
  /** Kontext těsně za citátem. */
  suffix: string;
  /** Pozice začátku citátu v textu při uložení – jen nápověda, když je citátů víc. */
  start: number;
}

export interface TextAnchor {
  start: number;
  end: number;
  /** false = citát se v textu změnil a ukotvení se našlo jen podle kontextu nebo po úpravě mezer. */
  exact: boolean;
}

/** Selektor pro úsek textu [start, end). */
export function createSelector(text: string, start: number, end: number, context = CONTEXT_LENGTH): TextQuoteSelector {
  const s = Math.max(0, Math.min(start, text.length));
  const e = Math.max(s, Math.min(end, text.length));
  return {
    exact: text.slice(s, e),
    prefix: text.slice(Math.max(0, s - context), s),
    suffix: text.slice(e, e + context),
    start: s,
  };
}

/** Kolik znaků na konci `a` se shoduje s koncem `b`. */
function commonSuffix(a: string, b: string): number {
  let n = 0;
  while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++;
  return n;
}

/** Kolik znaků na začátku `a` se shoduje se začátkem `b`. */
function commonPrefix(a: string, b: string): number {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
}

function occurrences(text: string, needle: string): number[] {
  const result: number[] = [];
  if (!needle) return result;
  for (let i = text.indexOf(needle); i >= 0; i = text.indexOf(needle, i + 1)) result.push(i);
  return result;
}

/** Ze všech výskytů vybere ten, kolem kterého nejlépe sedí kontext; při shodě nejbližší k původní pozici. */
function bestOccurrence(text: string, positions: number[], length: number, prefix: string, suffix: string, hint: number): number {
  let best = positions[0];
  let bestScore = -Infinity;
  for (const pos of positions) {
    const before = text.slice(Math.max(0, pos - prefix.length), pos);
    const after = text.slice(pos + length, pos + length + suffix.length);
    const context = commonSuffix(before, prefix) + commonPrefix(after, suffix);
    // Kontext rozhoduje, vzdálenost od původní pozice jen rozsoudí shodu.
    const score = context - Math.abs(pos - hint) / (text.length + 1);
    if (score > bestScore) {
      bestScore = score;
      best = pos;
    }
  }
  return best;
}

/** Text se slitými mezerami (každý běh bílých znaků = jedna mezera) a mapa zpět na původní pozice. */
function collapseWhitespace(text: string): { text: string; map: number[] } {
  let out = '';
  const map: number[] = [];
  let inSpace = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (/\s/.test(ch)) {
      if (inSpace) continue;
      inSpace = true;
      out += ' ';
    } else {
      inSpace = false;
      out += ch;
    }
    map.push(i);
  }
  map.push(text.length);
  return { text: out, map };
}

const squash = (s: string) => s.replace(/\s+/g, ' ');

/**
 * Najde citát v (možná změněném) textu:
 * 1. přesná shoda citátu (při více výskytech rozhodne kontext, pak pozice),
 * 2. shoda po sjednocení mezer a zalomení řádků,
 * 3. citát se změnil, ale kontext před a za zůstal – vezme se text mezi nimi (podobné délky).
 * Vrátí null, když citát i jeho okolí z textu zmizely.
 */
export function anchorSelector(text: string, selector: TextQuoteSelector): TextAnchor | null {
  const { exact, prefix, suffix, start } = selector;
  if (!exact.trim()) return null;

  const direct = occurrences(text, exact);
  if (direct.length > 0) {
    const pos = bestOccurrence(text, direct, exact.length, prefix, suffix, start);
    return { start: pos, end: pos + exact.length, exact: true };
  }

  const collapsed = collapseWhitespace(text);
  const needle = squash(exact).trim();
  const loose = occurrences(collapsed.text, needle);
  if (loose.length > 0) {
    const hint = collapsed.map.findIndex((orig) => orig >= start);
    const pos = bestOccurrence(collapsed.text, loose, needle.length, squash(prefix), squash(suffix), hint < 0 ? 0 : hint);
    return { start: collapsed.map[pos], end: collapsed.map[pos + needle.length - 1] + 1, exact: false };
  }

  // Citát se změnil: kotva podle kontextu (obě strany musí mít aspoň pár znaků).
  const pre = prefix.trimStart();
  const suf = suffix.trimEnd();
  if (pre.trim().length < 6 || suf.trim().length < 6) return null;
  let best: TextAnchor | null = null;
  let bestDistance = Infinity;
  for (const p of occurrences(text, pre)) {
    const from = p + pre.length;
    const s = text.indexOf(suf, from);
    if (s < 0) continue;
    const gap = s - from;
    // Nahrazený text by měl mít podobnou délku jako původní citát.
    if (gap < Math.max(1, exact.length / 3) || gap > exact.length * 3 + 20) continue;
    const distance = Math.abs(from - start);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = trimAnchor(text, { start: from, end: s, exact: false });
    }
  }
  return best && best.end > best.start ? best : null;
}

/** Ořízne bílé znaky na krajích ukotvení. */
function trimAnchor(text: string, a: TextAnchor): TextAnchor {
  let { start, end } = a;
  while (start < end && /\s/.test(text[start])) start++;
  while (end > start && /\s/.test(text[end - 1])) end--;
  return { ...a, start, end };
}

/** Má se uložený selektor přepsat podle nového ukotvení (citát nebo okolí se posunuly či změnily)? */
export function selectorChanged(a: TextQuoteSelector, b: TextQuoteSelector): boolean {
  return a.exact !== b.exact || a.prefix !== b.prefix || a.suffix !== b.suffix || a.start !== b.start;
}
