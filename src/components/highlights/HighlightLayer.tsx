import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MessageSquare } from 'lucide-react';
import { db } from '../../db/db';
import { applyAnchorUpdates } from '../../db/repo/highlights';
import { highlightColorInfo, placeHighlights } from '../../lib/highlights';
import type { Highlight, HighlightColor } from '../../lib/model';
import { useHighlightUi } from '../../store/highlightUi';
import { currentTime } from '../clock';
import { buildTextModel, offsetsToRange } from './dom';
import { HIGHLIGHT_API_SUPPORTED, registerLayer, unregisterLayer, type RangedHighlight } from './registry';

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** Značka poznámky na okraji a (bez CSS Highlight API) obdélníky podbarvení. */
interface Marks {
  comments: { id: string; color: HighlightColor; top: number; comment: string }[];
  boxes: { id: string; color: HighlightColor; box: Box }[];
}

const NO_MARKS: Marks = { comments: [], boxes: [] };

function measure(container: HTMLElement, ranges: RangedHighlight[]): Marks {
  const needBoxes = !HIGHLIGHT_API_SUPPORTED;
  if (!needBoxes && !ranges.some((r) => r.highlight.comment)) return NO_MARKS;
  const origin = container.getBoundingClientRect();
  const marks: Marks = { comments: [], boxes: [] };
  for (const { highlight: h, range } of ranges) {
    const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    if (rects.length === 0) continue;
    if (h.comment) marks.comments.push({ id: h.id, color: h.color, top: rects[0].top - origin.top, comment: h.comment });
    if (needBoxes) {
      for (const r of rects) marks.boxes.push({ id: h.id, color: h.color, box: { top: r.top - origin.top, left: r.left - origin.left, width: r.width, height: r.height } });
    }
  }
  return marks;
}

/**
 * Obal vykresleného Markdownu poznámky: po vykreslení (a po každé změně textu) ukotví zvýraznění,
 * uloží posunuté selektory / příznak „nesedí“ a zaregistruje rozsahy pro CSS Highlight API.
 */
export function HighlightLayer({ noteId, highlights, children }: { noteId: string; highlights: readonly Highlight[]; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [marks, setMarks] = useState<Marks>(NO_MARKS);

  useEffect(() => {
    const box = content.current;
    const container = outer.current;
    if (!box || !container) return;
    let frame = 0;
    let ranges: RangedHighlight[] = [];
    const remeasure = () => setMarks(measure(container, ranges));
    const apply = () => {
      frame = 0;
      const root = box.querySelector<HTMLElement>('[data-md-ready]');
      if (!root) return;
      const model = buildTextModel(root);
      const { placed, updates } = placeHighlights(model.text, highlights);
      if (updates.length > 0) void applyAnchorUpdates(db, updates, currentTime());
      ranges = placed.flatMap((p) => {
        const range = offsetsToRange(model, p.start, p.end);
        return range ? [{ highlight: p.highlight, range }] : [];
      });
      registerLayer({ noteId, root, model, ranges });
      remeasure();
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    schedule();
    const mutations = new MutationObserver(schedule);
    mutations.observe(box, { childList: true, subtree: true, characterData: true });
    // Změna šířky (okno, obrázek se načetl) posune řádky – značky na okraji se přepočítají.
    const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => ranges.length > 0 && remeasure()) : null;
    resize?.observe(box);
    return () => {
      cancelAnimationFrame(frame);
      mutations.disconnect();
      resize?.disconnect();
    };
  }, [noteId, highlights]);

  // Odregistrace jen při odpojení – při změně zvýraznění vrstva zůstává (otevřená nabídka se nezavře).
  useEffect(() => {
    const box = content.current;
    return () => {
      if (box) unregisterLayer(noteId, box);
    };
  }, [noteId]);

  const openHighlight = useHighlightUi((s) => s.openHighlight);

  return (
    // Okraj vpravo pro značky poznámek je uvnitř obalu: `content-visibility` skript ořízne vše, co přesahuje.
    <div ref={outer} className="relative sm:pr-9 print:pr-0" data-hl-note={noteId}>
      {marks.boxes.map((b, i) => (
        <span
          key={`${b.id}-${i}`}
          aria-hidden="true"
          className={`hl-box hl-box-${b.color} pointer-events-none absolute rounded-sm`}
          style={{ top: b.box.top, left: b.box.left, width: b.box.width, height: b.box.height }}
        />
      ))}
      <div ref={content}>{children}</div>
      {marks.comments.map((c) => (
        <button
          key={c.id}
          type="button"
          data-hl-ignore=""
          className={`hl-comment-mark hl-mark-${c.color} absolute right-0 hidden h-6 w-6 items-center justify-center rounded-full border border-border bg-surface hover:bg-surface-2 sm:flex print:hidden`}
          style={{ top: c.top }}
          title={`${highlightColorInfo(c.color).meaning}: ${c.comment}`}
          aria-label={`Poznámka ke zvýraznění: ${c.comment}`}
          onClick={() => openHighlight(noteId, c.id)}
        >
          <MessageSquare size={13} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
