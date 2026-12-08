import type { GraphNode } from './graph';

/** Rozměry uzlu podle druhu (kreslení i ořez vazeb na okraj). */
export function nodeSize(node: Pick<GraphNode, 'kind'>): { w: number; h: number } {
  switch (node.kind) {
    case 'subject':
      return { w: 230, h: 54 };
    case 'topic':
      return { w: 200, h: 46 };
    case 'term':
      return { w: 160, h: 34 };
    case 'heading':
      return { w: 170, h: 36 };
    default:
      return { w: 180, h: 42 };
  }
}

/** Zkrácení názvu na šířku uzlu (odhad šířky znaku). */
export function fitText(text: string, width: number, charWidth = 7.4): string {
  const max = Math.max(4, Math.floor(width / charWidth));
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** Bod na okraji obdélníku uzlu ve směru k druhému bodu (aby šipka nebyla schovaná pod uzlem). */
export function borderPoint(cx: number, cy: number, w: number, h: number, tx: number, ty: number, gap = 3): { x: number; y: number } {
  const dx = tx - cx;
  const dy = ty - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const hw = w / 2 + gap;
  const hh = h / 2 + gap;
  const t = Math.min(dx === 0 ? Infinity : hw / Math.abs(dx), dy === 0 ? Infinity : hh / Math.abs(dy));
  return { x: cx + dx * Math.min(1, t), y: cy + dy * Math.min(1, t) };
}

/**
 * Řídicí bod oblouku vazby: kolmo ke spojnici o ~18 % délky (max 70), vždy na stejnou stranu podle směru,
 * takže vazby mezi sousedy v řadě neprocházejí uzly mezi nimi a protisměrné vazby se nepřekryjí.
 */
export function curveControl(a: { x: number; y: number }, b: { x: number; y: number }): { x: number; y: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return { ...a };
  const bend = Math.min(70, len * 0.18);
  return { x: (a.x + b.x) / 2 + (dy / len) * bend, y: (a.y + b.y) / 2 - (dx / len) * bend };
}

/** Bod v polovině kvadratické křivky (popisek vazby). */
export function curveMidpoint(a: { x: number; y: number }, c: { x: number; y: number }, b: { x: number; y: number }): { x: number; y: number } {
  return { x: (a.x + 2 * c.x + b.x) / 4, y: (a.y + 2 * c.y + b.y) / 4 };
}
