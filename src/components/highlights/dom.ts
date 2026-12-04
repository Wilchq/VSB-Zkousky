/**
 * Textový model vykreslené poznámky pro zvýrazňování: souvislý text všech textových uzlů
 * (vzorec KaTeX = jeden nedělitelný úsek, jeho text je zdrojový TeX) a převody
 * výběr (Range) ↔ pozice v textu. Stejný model se používá při vytvoření i ukotvení,
 * takže citát se vždy porovnává se stejně složeným textem.
 */

interface Segment {
  node: Node;
  start: number;
  end: number;
  /** Vzorec – výběr uvnitř se rozšíří na celý vzorec. */
  atomic: boolean;
}

export interface TextModel {
  root: HTMLElement;
  text: string;
  segments: Segment[];
}

function katexText(el: Element): string {
  const tex = el.querySelector('annotation[encoding="application/x-tex"]')?.textContent;
  return tex ? `$${tex.trim()}$` : (el.textContent ?? '');
}

/** Bloky, mezi kterými se do textu vloží oddělovač (buňky tabulky, body seznamu, odstavce). */
const BLOCK_TAGS = new Set(['P', 'LI', 'TD', 'TH', 'TR', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE', 'TABLE', 'UL', 'OL', 'DIV']);

export function buildTextModel(root: HTMLElement): TextModel {
  const segments: Segment[] = [];
  let text = '';
  const walk = (node: Node) => {
    for (let child = node.firstChild; child; child = child.nextSibling) {
      if (child.nodeType === Node.TEXT_NODE) {
        const value = child.nodeValue ?? '';
        if (!value) continue;
        segments.push({ node: child, start: text.length, end: text.length + value.length, atomic: false });
        text += value;
      } else if (child instanceof Element) {
        if (child.classList.contains('katex')) {
          const value = katexText(child);
          segments.push({ node: child, start: text.length, end: text.length + value.length, atomic: true });
          text += value;
        } else if (!child.hasAttribute('data-hl-ignore')) {
          // Oddělovač mimo úseky (nepatří žádnému uzlu): citát přes buňky tabulky nesplyne v jedno slovo.
          if (BLOCK_TAGS.has(child.tagName) && text && !/\s$/.test(text)) text += child.tagName === 'TD' || child.tagName === 'TH' ? '\t' : '\n';
          walk(child);
        }
      }
    }
  };
  walk(root);
  return { root, text, segments };
}

/** Je bod (container, offset) před začátkem uzlu (nebo na něm)? */
function pointBefore(container: Node, offset: number, node: Node): boolean {
  const r = document.createRange();
  r.setStart(container, offset);
  return r.comparePoint(node, 0) >= 0;
}

/** Pozice hranice výběru v textu; `edge` určuje, kam se zaokrouhlí bod uvnitř vzorce. */
function boundaryOffset(model: TextModel, container: Node, offset: number, edge: 'start' | 'end'): number {
  for (const seg of model.segments) {
    if (seg.atomic && (seg.node === container || seg.node.contains(container))) return edge === 'start' ? seg.start : seg.end;
    if (!seg.atomic && seg.node === container) return seg.start + Math.min(offset, seg.end - seg.start);
  }
  // Hranice mezi uzly (např. na začátku odstavce): první úsek za ní.
  const after = model.segments.find((seg) => pointBefore(container, offset, seg.node));
  return after ? after.start : model.text.length;
}

/** Výběr → pozice v textu poznámky (výběr částečně mimo poznámku se ořízne). Prázdný výběr = null. */
export function rangeToOffsets(model: TextModel, range: Range): { start: number; end: number } | null {
  const clipped = range.cloneRange();
  if (!model.root.contains(clipped.startContainer)) clipped.setStart(model.root, 0);
  if (!model.root.contains(clipped.endContainer)) clipped.setEnd(model.root, model.root.childNodes.length);
  let start = boundaryOffset(model, clipped.startContainer, clipped.startOffset, 'start');
  let end = boundaryOffset(model, clipped.endContainer, clipped.endOffset, 'end');
  // Okraje bez mezer, aby citát nezačínal zalomením řádku.
  while (start < end && /\s/.test(model.text[start])) start++;
  while (end > start && /\s/.test(model.text[end - 1])) end--;
  return end > start ? { start, end } : null;
}

/** Pozice v textu → Range v DOM (vzorec vždy celý). */
export function offsetsToRange(model: TextModel, start: number, end: number): Range | null {
  const first = model.segments.find((s) => s.end > start);
  let last: Segment | undefined;
  for (let i = model.segments.length - 1; i >= 0 && !last; i--) if (model.segments[i].start < end) last = model.segments[i];
  if (!first || !last) return null;
  const range = document.createRange();
  if (first.atomic) range.setStartBefore(first.node);
  else range.setStart(first.node, Math.max(0, start - first.start));
  if (last.atomic) range.setEndAfter(last.node);
  else range.setEnd(last.node, Math.min(last.end - last.start, end - last.start));
  return range;
}

/** Leží bod (souřadnice okna) v některém obdélníku rozsahu? */
export function rangeContainsPoint(range: Range, x: number, y: number): boolean {
  for (const r of range.getClientRects()) {
    if (x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 1 && y <= r.bottom + 1) return true;
  }
  return false;
}
