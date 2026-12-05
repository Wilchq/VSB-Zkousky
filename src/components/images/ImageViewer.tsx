import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react';
import { ChevronLeft, ChevronRight, Maximize, Minus, Plus, X } from 'lucide-react';
import { useViewerStore } from '../../store/viewer';
import { useImage } from './imageUrls';
import { SourceText } from '../SourceText';

const MIN = 1;
const MAX = 8;

const toolBtn =
  'grid size-11 place-items-center rounded-xl bg-black/50 text-white hover:bg-black/70 disabled:opacity-40 focus-visible:outline-white';

/** Prohlížeč obrázků přes celé okno: přiblížení (kolečko, +/−, dvojklik), posun tažením, šipky, Esc. */
export function ImageViewerHost() {
  const { open, items, index, close, go } = useViewerStore();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const item = open ? items[index] : undefined;

  return (
    <dialog
      ref={ref}
      aria-label={item?.caption ? `Obrázek: ${item.caption}` : 'Prohlížeč obrázků'}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-neutral-950 p-0 text-white backdrop:bg-black"
    >
      {item && <ViewerBody key={`${item.imageId}-${index}`} item={item} index={index} count={items.length} onClose={close} onGo={go} />}
    </dialog>
  );
}

function ViewerBody({
  item,
  index,
  count,
  onClose,
  onGo,
}: {
  item: { imageId: string; caption?: string; source?: string };
  index: number;
  count: number;
  onClose: () => void;
  onGo: (d: number) => void;
}) {
  const { url, missing } = useImage(item.imageId, 'full');
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  const zoomTo = (next: number) => {
    const s = Math.min(MAX, Math.max(MIN, next));
    setScale(s);
    if (s === 1) setOffset({ x: 0, y: 0 });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') onGo(1);
      else if (e.key === 'ArrowLeft') onGo(-1);
      else if (e.key === '+' || e.key === '=') zoomTo(scale * 1.25);
      else if (e.key === '-') zoomTo(scale / 1.25);
      else if (e.key === '0') zoomTo(1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const onWheel = (e: ReactWheelEvent) => {
    zoomTo(scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
  };
  const onPointerDown = (e: ReactPointerEvent) => {
    if (scale === 1) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    if (!drag.current) return;
    setOffset({ x: drag.current.ox + (e.clientX - drag.current.x), y: drag.current.oy + (e.clientY - drag.current.y) });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 p-3">
        <span className="text-sm text-white/80 tabular-nums">{count > 1 ? `${index + 1} / ${count}` : ''}</span>
        <div className="flex gap-2">
          <button type="button" className={toolBtn} onClick={() => zoomTo(scale / 1.25)} aria-label="Oddálit (−)" title="Oddálit (−)" disabled={scale <= MIN}>
            <Minus size={20} aria-hidden="true" />
          </button>
          <button type="button" className={toolBtn} onClick={() => zoomTo(scale * 1.25)} aria-label="Přiblížit (+)" title="Přiblížit (+)" disabled={scale >= MAX}>
            <Plus size={20} aria-hidden="true" />
          </button>
          <button type="button" className={toolBtn} onClick={() => zoomTo(1)} aria-label="Přizpůsobit oknu (0)" title="Přizpůsobit oknu (0)">
            <Maximize size={20} aria-hidden="true" />
          </button>
          <button type="button" className={toolBtn} onClick={onClose} aria-label="Zavřít (Esc)" title="Zavřít (Esc)" autoFocus>
            <X size={22} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        className={`relative flex min-h-0 flex-1 items-center justify-center overflow-hidden ${scale > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'}`}
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onDoubleClick={() => zoomTo(scale > 1 ? 1 : 2.5)}
        onClick={(e) => {
          if (e.target === e.currentTarget && scale === 1) onClose();
        }}
      >
        {missing ? (
          <p className="rounded-xl bg-white/10 px-6 py-10 text-white/80">Obrázek chybí</p>
        ) : url ? (
          <img
            src={url}
            alt={item.caption ?? ''}
            draggable={false}
            className="max-h-full max-w-full select-none object-contain transition-transform duration-75"
            style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})` }}
          />
        ) : null}
        {count > 1 && (
          <>
            <button type="button" className={`${toolBtn} absolute top-1/2 left-3 -translate-y-1/2`} onClick={() => onGo(-1)} aria-label="Předchozí obrázek (←)" title="Předchozí (←)">
              <ChevronLeft size={24} aria-hidden="true" />
            </button>
            <button type="button" className={`${toolBtn} absolute top-1/2 right-3 -translate-y-1/2`} onClick={() => onGo(1)} aria-label="Další obrázek (→)" title="Další (→)">
              <ChevronRight size={24} aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {(item.caption || item.source) && (
        <div className="p-4 text-center">
          {item.caption && <p className="text-base">{item.caption}</p>}
          {item.source && <p className="mt-0.5 text-sm text-white/70">Zdroj: <SourceText source={item.source} /></p>}
        </div>
      )}
    </div>
  );
}
