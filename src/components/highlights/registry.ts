/**
 * Registr vykreslených zvýraznění: poznámka → její textový model a rozsahy v DOM.
 * Barvy se kreslí přes CSS Custom Highlight API (`::highlight(hl-yellow)` …) – DOM poznámky se nemění,
 * takže React, memoizovaný Markdown ani `content-visibility` nic nerozbije.
 */
import type { Highlight as NoteHighlight, HighlightColor } from '../../lib/model';
import { HIGHLIGHT_COLORS } from '../../lib/highlights';
import { rangeContainsPoint, type TextModel } from './dom';

export interface RangedHighlight {
  highlight: NoteHighlight;
  range: Range;
}

export interface LayerEntry {
  noteId: string;
  /** Kořen vykresleného Markdownu poznámky. */
  root: HTMLElement;
  model: TextModel;
  ranges: RangedHighlight[];
}

export const HIGHLIGHT_API_SUPPORTED = typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight === 'function';

const layers = new Map<string, LayerEntry>();
let active: Range | null = null;
let scheduled = false;
let version = 0;
const listeners = new Set<() => void>();

/** Odběr změn registru (nabídka zvýraznění se překreslí po změně barvy nebo textu). */
export function subscribeLayers(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export const layersVersion = () => version;

function repaint() {
  scheduled = false;
  version++;
  listeners.forEach((l) => l());
  if (!HIGHLIGHT_API_SUPPORTED) return;
  const byColor = new Map<HighlightColor, Range[]>(HIGHLIGHT_COLORS.map((c) => [c.color, []]));
  for (const layer of layers.values()) for (const r of layer.ranges) byColor.get(r.highlight.color)?.push(r.range);
  for (const [color, ranges] of byColor) CSS.highlights.set(`hl-${color}`, new Highlight(...ranges));
  if (active) CSS.highlights.set('hl-active', new Highlight(active));
  else CSS.highlights.delete('hl-active');
}

function scheduleRepaint() {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(repaint);
}

export function registerLayer(entry: LayerEntry) {
  layers.set(entry.noteId, entry);
  scheduleRepaint();
}

/** Odregistruje vrstvu poznámky, pokud patří k danému obalu (nebo už není v dokumentu). */
export function unregisterLayer(noteId: string, container: HTMLElement) {
  const current = layers.get(noteId);
  if (current && (container.contains(current.root) || !current.root.isConnected)) {
    layers.delete(noteId);
    scheduleRepaint();
  }
}

export function getLayer(noteId: string): LayerEntry | undefined {
  return layers.get(noteId);
}

/** Vrstva poznámky, ve které leží uzel. */
export function layerForNode(node: Node | null): LayerEntry | undefined {
  const el = node instanceof Element ? node : node?.parentElement;
  const id = el?.closest<HTMLElement>('[data-hl-note]')?.dataset.hlNote;
  return id ? layers.get(id) : undefined;
}

/** Zvýraznění pod bodem (souřadnice okna); při překryvu to nejnovější. */
export function highlightAtPoint(layer: LayerEntry, x: number, y: number): RangedHighlight | undefined {
  let best: RangedHighlight | undefined;
  for (const r of layer.ranges) {
    if ((!best || r.highlight.createdAt >= best.highlight.createdAt) && rangeContainsPoint(r.range, x, y)) best = r;
  }
  return best;
}

/** Zvýraznění, se kterým se právě pracuje (otevřená nabídka) – podtrhne se. */
export function setActiveRange(range: Range | null) {
  active = range;
  scheduleRepaint();
}
