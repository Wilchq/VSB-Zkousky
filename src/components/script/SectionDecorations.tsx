import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { SectionPriority } from '../../lib/model';
import type { NoteSectionInfo } from '../../lib/sections';
import { PriorityControl } from './PriorityControl';

interface HeadingBox {
  line: number;
  top: number;
  height: number;
}

/**
 * Priority sekcí uvnitř vykreslené poznámky: sekcím (`<section data-sec-line>` z rendereru) nastaví atributy
 * pro CSS (pruh „Na zkoušku“, sbalení „Nepotřebuju“, filtr) a k nadpisům přidá volbu priority na okraji.
 * Markdown se kvůli tomu znovu nevykresluje.
 */
export function SectionDecorations({
  sections,
  own,
  effective,
  children,
}: {
  sections: readonly NoteSectionInfo[];
  own: ReadonlyMap<string, SectionPriority>;
  effective: ReadonlyMap<string, SectionPriority | null>;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [boxes, setBoxes] = useState<HeadingBox[]>([]);
  const [open, setOpen] = useState<ReadonlySet<number>>(() => new Set());
  const byLine = useMemo(() => new Map(sections.filter((s) => s.index >= 0).map((s) => [s.line, s])), [sections]);

  useEffect(() => {
    const wrapper = ref.current;
    if (!wrapper) return;
    let frame = 0;
    const measure = () => {
      const origin = wrapper.getBoundingClientRect();
      const next: HeadingBox[] = [];
      wrapper.querySelectorAll<HTMLElement>('section[data-sec-line]').forEach((el) => {
        const heading = el.firstElementChild;
        if (!heading) return;
        const r = heading.getBoundingClientRect();
        if (r.height === 0) return;
        next.push({ line: Number(el.dataset.secLine), top: r.top - origin.top, height: r.height });
      });
      setBoxes((prev) => (prev.length === next.length && prev.every((b, i) => b.line === next[i].line && Math.abs(b.top - next[i].top) < 1) ? prev : next));
    };
    const apply = () => {
      frame = 0;
      wrapper.querySelectorAll<HTMLElement>('section[data-sec-line]').forEach((el) => {
        const line = Number(el.dataset.secLine);
        const s = byLine.get(line);
        const mine = s ? own.get(s.key) : undefined;
        if (mine) el.dataset.own = mine;
        else delete el.dataset.own;
        el.dataset.eff = s && effective.get(s.key) === 'exam' ? 'exam' : 'other';
        if (open.has(line)) el.dataset.open = '';
        else delete el.dataset.open;
      });
      measure();
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    schedule();
    const mutations = new MutationObserver(schedule);
    mutations.observe(wrapper, { childList: true, subtree: true });
    const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    resize?.observe(wrapper);
    return () => {
      cancelAnimationFrame(frame);
      mutations.disconnect();
      resize?.disconnect();
    };
  }, [byLine, own, effective, open]);

  const toggle = (line: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(line)) next.delete(line);
      else next.add(line);
      return next;
    });

  return (
    <div ref={ref} className="relative">
      {children}
      {boxes.map((b) => {
        const s = byLine.get(b.line);
        if (!s) return null;
        const mine = own.get(s.key);
        const expanded = open.has(b.line);
        return (
          <div key={s.key}>
            <div className="absolute right-0" style={{ top: b.top + Math.max(0, (b.height - 28) / 2) }}>
              <PriorityControl section={s} own={mine} effective={effective.get(s.key) ?? null} />
            </div>
            {mine === 'skip' && (
              <button
                type="button"
                className="absolute left-0 inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-xs text-muted hover:bg-surface-2 hover:text-text print:hidden"
                style={{ top: b.top + b.height + 2 }}
                aria-expanded={expanded}
                onClick={() => toggle(b.line)}
              >
                {expanded ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
                {expanded ? 'Sbalit (nepotřebuju)' : 'Sbaleno – nepotřebuju. Zobrazit'}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
