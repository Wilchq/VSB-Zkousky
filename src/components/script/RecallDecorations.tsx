import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, RotateCcw } from 'lucide-react';
import { db } from '../../db/db';
import { setSectionState } from '../../db/repo/sectionStates';
import type { SectionRecall } from '../../lib/model';
import type { NoteSectionInfo } from '../../lib/sections';
import { useCoverStore } from '../../store/cover';
import { currentTime } from '../clock';

/** Tlačítka „Umím / Ještě ne“ na konci sekce (v režimu zakrytí). */
function RecallButtons({ unit, status }: { unit: NoteSectionInfo; status: SectionRecall | undefined }) {
  const set = (next: SectionRecall) => void setSectionState(db, unit, status === next ? null : next, currentTime());
  const base = 'inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold transition-colors';
  return (
    <div className="recall-bar mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-border px-3 py-2 font-sans print:hidden" data-hl-ignore="" role="group" aria-label={`Jak umíš sekci ${unit.heading}`}>
      <span className="text-sm text-muted">Jak to umíš?</span>
      <button
        type="button"
        aria-pressed={status === 'known'}
        className={`${base} ${status === 'known' ? 'border-success bg-success text-white' : 'border-border bg-surface hover:bg-surface-2'}`}
        onClick={() => set('known')}
      >
        <Check size={16} aria-hidden="true" /> Umím
      </button>
      <button
        type="button"
        aria-pressed={status === 'notYet'}
        className={`${base} ${status === 'notYet' ? 'border-warning bg-warning text-white' : 'border-border bg-surface hover:bg-surface-2'}`}
        onClick={() => set('notYet')}
      >
        <RotateCcw size={15} aria-hidden="true" /> Ještě ne
      </button>
    </div>
  );
}

/**
 * Stav vybavování sekcí uvnitř vykreslené poznámky: sekcím (`<section data-sec-line>`) nastaví `data-recall`
 * (filtr „Jen ještě neumím“) a v režimu zakrytí na jejich konec vloží tlačítka Umím / Ještě ne (portál do sekce,
 * Markdown se znovu nevykresluje). Poznámka bez nadpisů má tlačítka pod textem.
 */
export function RecallDecorations({ units, status, children }: { units: readonly NoteSectionInfo[]; status: ReadonlyMap<string, SectionRecall>; children: ReactNode }) {
  const on = useCoverStore((s) => s.on);
  const ref = useRef<HTMLDivElement>(null);
  const [slots, setSlots] = useState<ReadonlyMap<number, HTMLElement>>(new Map());
  const headingUnits = useMemo(() => units.filter((u) => u.index >= 0), [units]);
  const rootUnit = units.find((u) => u.index < 0);

  useEffect(() => {
    const wrapper = ref.current;
    if (!wrapper) return;
    const byLine = new Map(headingUnits.map((u) => [u.line, u]));
    let frame = 0;
    const apply = () => {
      frame = 0;
      const next = new Map<number, HTMLElement>();
      wrapper.querySelectorAll<HTMLElement>('section[data-sec-line]').forEach((el) => {
        const line = Number(el.dataset.secLine);
        const unit = byLine.get(line);
        const st = unit ? status.get(unit.key) : undefined;
        if (st) el.dataset.recall = st;
        else delete el.dataset.recall;
        let slot = el.querySelector<HTMLElement>(':scope > [data-recall-slot]');
        if (on && unit) {
          if (!slot) {
            slot = document.createElement('div');
            slot.dataset.recallSlot = '';
            slot.dataset.hlIgnore = '';
            el.appendChild(slot);
          }
          next.set(line, slot);
        } else slot?.remove();
      });
      setSlots((prev) => (prev.size === next.size && [...next].every(([k, v]) => prev.get(k) === v) ? prev : next));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    schedule();
    const mutations = new MutationObserver((records) => {
      // Vlastní vložení slotu nespouští další kolo.
      if (records.every((r) => [...r.addedNodes, ...r.removedNodes].every((n) => n instanceof HTMLElement && n.hasAttribute('data-recall-slot')))) return;
      schedule();
    });
    mutations.observe(wrapper, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      mutations.disconnect();
    };
  }, [headingUnits, status, on]);

  return (
    <div ref={ref}>
      {children}
      {on && rootUnit && <RecallButtons unit={rootUnit} status={status.get(rootUnit.key)} />}
      {on &&
        headingUnits.map((u) => {
          const slot = slots.get(u.line);
          return slot ? createPortal(<RecallButtons unit={u} status={status.get(u.key)} />, slot, u.key) : null;
        })}
    </div>
  );
}
