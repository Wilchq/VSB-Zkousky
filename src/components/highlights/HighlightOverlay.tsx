import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Check, ListPlus, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { db } from '../../db/db';
import { addHighlight, updateHighlight } from '../../db/repo/highlights';
import { removeHighlight } from './actions';
import { createSelector } from '../../lib/anchor';
import { DEFAULT_HIGHLIGHT_COLOR, HIGHLIGHT_COLORS, HIGHLIGHT_COMMENT_MAX, highlightColorInfo } from '../../lib/highlights';
import type { Highlight, HighlightColor } from '../../lib/model';
import { useHighlightUi } from '../../store/highlightUi';
import { currentTime } from '../clock';
import { inputClass } from '../styles';
import { rangeToOffsets } from './dom';
import { getLayer, highlightAtPoint, layersVersion, layerForNode, setActiveRange, subscribeLayers } from './registry';

interface Pending {
  noteId: string;
  start: number;
  end: number;
  /** Pozice lišty v souřadnicích dokumentu. */
  x: number;
  y: number;
}

interface Tip {
  x: number;
  y: number;
  text: string;
  color: HighlightColor;
}

const TOOLBAR_GAP = 10;

function isEditable(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

/** Pozice prvku pod rozsahem (dokumentové souřadnice), vodorovně omezená na okno. */
function below(rect: DOMRect, width: number): { x: number; y: number } {
  const x = Math.min(Math.max(8, rect.left + rect.width / 2 - width / 2), window.innerWidth - width - 8);
  return { x: x + window.scrollX, y: rect.bottom + window.scrollY + TOOLBAR_GAP };
}

/** Aktuální výběr uvnitř jedné poznámky jako pozice v jejím textu. */
function readSelection(): Pending | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
  const range = sel.getRangeAt(0);
  const layer = layerForNode(range.startContainer) ?? layerForNode(range.endContainer);
  if (!layer || !layer.root.isConnected) return null;
  const offsets = rangeToOffsets(layer.model, range);
  if (!offsets) return null;
  const rects = [...range.getClientRects()].filter((r) => r.width > 0);
  const last = rects[rects.length - 1] ?? range.getBoundingClientRect();
  return { noteId: layer.noteId, ...offsets, ...below(last, 360) };
}

async function createHighlight(p: Pending, color: HighlightColor) {
  const layer = getLayer(p.noteId);
  if (!layer) return;
  await addHighlight(db, { noteId: p.noteId, color, selector: createSelector(layer.model.text, p.start, p.end) }, currentTime());
  window.getSelection()?.removeAllRanges();
}

/**
 * Lišta nad výběrem (4 barvy s legendou, H = výchozí barva, 1–4 = barvy), nabídka zvýraznění po kliknutí
 * a bublina s poznámkou při najetí. Jeden exemplář na stránku, načítá se líně.
 */
export default function HighlightOverlay({ cardLink }: { cardLink?: (highlight: Highlight) => string | null }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const open = useHighlightUi((s) => s.open);
  const openHighlight = useHighlightUi((s) => s.openHighlight);
  const close = useHighlightUi((s) => s.close);
  const pointerDown = useRef(false);

  const refresh = useCallback(() => {
    if (pointerDown.current) return;
    setPending(readSelection());
  }, []);

  // Výběr: lišta se ukáže po dokončení výběru (myš puštěná, na dotyku po ustálení výběru).
  useEffect(() => {
    let timer = 0;
    const onSelection = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, 180);
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button === 0 && !(e.target instanceof Element && e.target.closest('[data-hl-ui]'))) pointerDown.current = true;
    };
    const onUp = () => {
      if (!pointerDown.current) return;
      pointerDown.current = false;
      window.setTimeout(refresh, 0);
    };
    document.addEventListener('selectionchange', onSelection);
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointerup', onUp, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('selectionchange', onSelection);
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointerup', onUp, true);
    };
  }, [refresh]);

  // Klávesy: H = výchozí barva, 1–4 = barvy, Esc = zrušit výběr.
  useEffect(() => {
    if (!pending) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isEditable(e.target)) return;
      const key = e.key.toLowerCase();
      const color = key === 'h' ? DEFAULT_HIGHLIGHT_COLOR : HIGHLIGHT_COLORS.find((c) => c.key === key)?.color;
      if (color) {
        e.preventDefault();
        setPending(null);
        void createHighlight(pending, color);
      } else if (e.key === 'Escape') {
        window.getSelection()?.removeAllRanges();
        setPending(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pending]);

  // Kliknutí na zvýraznění otevře nabídku; najetí na zvýraznění s poznámkou ukáže poznámku.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (target?.closest('[data-hl-ui], a, button, input, textarea, summary')) return;
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) return;
      const layer = layerForNode(target);
      const hit = layer && highlightAtPoint(layer, e.clientX, e.clientY);
      if (layer && hit) openHighlight(layer.noteId, hit.highlight.id);
      else close();
    };
    let frame = 0;
    let last: PointerEvent | null = null;
    const hover = () => {
      frame = 0;
      const e = last;
      if (!e) return;
      const layer = layerForNode(e.target as Node);
      const hit = layer && highlightAtPoint(layer, e.clientX, e.clientY);
      const comment = hit?.highlight.comment;
      setTip((prev) => {
        if (!hit || !comment) return prev && null;
        if (prev?.text === comment) return prev;
        const rect = hit.range.getClientRects()[0] ?? hit.range.getBoundingClientRect();
        return { x: rect.left + window.scrollX, y: rect.top + window.scrollY, text: comment, color: hit.highlight.color };
      });
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      last = e;
      if (!frame) frame = requestAnimationFrame(hover);
    };
    document.addEventListener('click', onClick);
    document.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(frame);
    };
  }, [openHighlight, close]);

  return createPortal(
    <>
      {pending && !open && <SelectionToolbar pending={pending} onDone={() => setPending(null)} />}
      {open && <HighlightMenu key={open.highlightId} noteId={open.noteId} highlightId={open.highlightId} onClose={close} cardLink={cardLink} />}
      {tip && !open && (
        <div
          role="tooltip"
          className={`hl-tip hl-mark-${tip.color} pointer-events-none absolute z-40 max-w-xs -translate-y-full rounded-lg border border-border bg-surface px-3 py-2 text-sm shadow-lg print:hidden`}
          style={{ left: tip.x, top: tip.y - 6 }}
        >
          {tip.text}
        </div>
      )}
    </>,
    document.body,
  );
}

function Swatch({ color }: { color: HighlightColor }) {
  return <span aria-hidden="true" className={`hl-swatch hl-swatch-${color} inline-block h-4 w-4 shrink-0 rounded-full`} />;
}

function SelectionToolbar({ pending, onDone }: { pending: Pending; onDone: () => void }) {
  return (
    <div
      data-hl-ui=""
      role="toolbar"
      aria-label="Zvýraznit výběr"
      className="absolute z-40 w-[360px] max-w-[calc(100vw-16px)] rounded-xl border border-border bg-surface p-1.5 shadow-lg print:hidden"
      style={{ left: pending.x, top: pending.y }}
      // Klik na lištu nesmí zrušit výběr.
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="grid grid-cols-2 gap-1">
        {HIGHLIGHT_COLORS.map((c) => (
          <button
            key={c.color}
            type="button"
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface-2"
            title={`${c.meaning} (${c.color === DEFAULT_HIGHLIGHT_COLOR ? 'H nebo ' : ''}${c.key})`}
            onClick={() => {
              onDone();
              void createHighlight(pending, c.color);
            }}
          >
            <Swatch color={c.color} />
            <span className="min-w-0 flex-1 truncate">{c.meaning}</span>
            <kbd className="text-xs text-muted pointer-coarse:hidden">{c.key}</kbd>
          </button>
        ))}
      </div>
      <p className="px-2 pt-1 text-xs text-muted pointer-coarse:hidden">
        <kbd>H</kbd> zvýrazní výchozí barvou
      </p>
    </div>
  );
}

function HighlightMenu({
  noteId,
  highlightId,
  onClose,
  cardLink,
}: {
  noteId: string;
  highlightId: string;
  onClose: () => void;
  cardLink?: (highlight: Highlight) => string | null;
}) {
  const navigate = useNavigate();
  useSyncExternalStore(subscribeLayers, layersVersion);
  const layer = getLayer(noteId);
  const entry = layer?.ranges.find((r) => r.highlight.id === highlightId);
  const highlight = entry?.highlight;
  const [comment, setComment] = useState(highlight?.comment ?? '');
  // Poloha se určí při otevření (nabídka je v dokumentu, posouvá se s textem).
  const [pos] = useState(() => {
    if (!entry) return null;
    const rects = [...entry.range.getClientRects()].filter((r) => r.width > 0);
    return below(rects[rects.length - 1] ?? entry.range.getBoundingClientRect(), 360);
  });
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!entry) return;
    setActiveRange(entry.range);
    return () => setActiveRange(null);
  }, [entry]);

  useEffect(() => {
    if (!highlight) onClose();
  }, [highlight, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (pos) ref.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }, [pos]);

  if (!highlight || !pos) return null;
  const saveComment = () => {
    if (comment.trim() !== (highlight.comment ?? '')) void updateHighlight(db, highlight.id, { comment }, currentTime());
  };

  return (
    <div
      ref={ref}
      data-hl-ui=""
      role="dialog"
      aria-label={`Zvýraznění: ${highlightColorInfo(highlight.color).meaning}`}
      className="absolute z-40 w-[360px] max-w-[calc(100vw-16px)] rounded-xl border border-border bg-surface p-3 shadow-lg print:hidden"
      style={{ left: pos.x, top: pos.y }}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">{highlightColorInfo(highlight.color).meaning}</p>
        <button type="button" className="rounded-lg p-1 text-muted hover:bg-surface-2 hover:text-text" onClick={onClose} title="Zavřít" aria-label="Zavřít">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="mb-3 grid grid-cols-2 gap-1" role="group" aria-label="Barva">
        {HIGHLIGHT_COLORS.map((c) => (
          <button
            key={c.color}
            type="button"
            aria-pressed={c.color === highlight.color}
            className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-sm hover:bg-surface-2 ${
              c.color === highlight.color ? 'border-accent' : 'border-transparent'
            }`}
            onClick={() => void updateHighlight(db, highlight.id, { color: c.color }, currentTime())}
          >
            <Swatch color={c.color} />
            <span className="min-w-0 flex-1 truncate">{c.meaning}</span>
            {c.color === highlight.color && <Check size={14} aria-hidden="true" />}
          </button>
        ))}
      </div>
      <label className="mb-1 block text-xs font-semibold text-muted" htmlFor={`hl-comment-${highlight.id}`}>
        Poznámka
      </label>
      <textarea
        id={`hl-comment-${highlight.id}`}
        className={`${inputClass} min-h-16 text-sm`}
        maxLength={HIGHLIGHT_COMMENT_MAX}
        rows={2}
        placeholder="Např. zeptat se na cvičení"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        onBlur={saveComment}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            saveComment();
            onClose();
          }
        }}
      />
      <div className="mt-2 flex items-center justify-between gap-2">
        {cardLink && cardLink(highlight) ? (
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm text-accent hover:bg-surface-2"
            title="Nová karta v okruhu předvyplněná z tohoto textu"
            onClick={() => {
              saveComment();
              const link = cardLink({ ...highlight, comment: comment.trim() || undefined });
              onClose();
              if (link) navigate(link);
            }}
          >
            <ListPlus size={14} aria-hidden="true" />
            Udělat kartu
          </button>
        ) : (
          <span className="text-xs text-muted">Enter uloží</span>
        )}
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm text-danger hover:bg-surface-2"
          onClick={() => {
            onClose();
            void removeHighlight(highlight.id);
          }}
        >
          <Trash2 size={14} aria-hidden="true" />
          Smazat
        </button>
      </div>
    </div>
  );
}
