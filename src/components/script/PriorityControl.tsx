import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, EyeOff, Flag, Minus, Target } from 'lucide-react';
import { db } from '../../db/db';
import { setSectionPriority } from '../../db/repo/sectionMarks';
import type { SectionPriority } from '../../lib/model';
import { priorityLabel, SECTION_PRIORITIES, type NoteSectionInfo } from '../../lib/sections';
import { currentTime } from '../clock';

const ICONS = { exam: Target, minor: Minus, skip: EyeOff } as const;

/**
 * Volba priority sekce na okraji (Na zkoušku / Okrajově / Nepotřebuju / podle nadřazené).
 * Bez vlastní priority je ikona nevýrazná; zděděná priorita se uvádí v popisku.
 */
export function PriorityControl({
  section,
  own,
  effective,
  className = '',
}: {
  section: NoteSectionInfo;
  own: SectionPriority | undefined;
  effective: SectionPriority | null;
  className?: string;
}) {
  // Poloha menu v dokumentu (menu je v <body>: poznámka s content-visibility by ho ořízla).
  const [open, setOpen] = useState<{ x: number; y: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node) && !menuRef.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(null);
        ref.current?.querySelector<HTMLElement>('button')?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    (menuRef.current?.querySelector<HTMLElement>('[aria-checked="true"]') ?? menuRef.current?.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choose = (priority: SectionPriority | null) => {
    setOpen(null);
    ref.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    void setSectionPriority(db, section, priority, currentTime());
  };

  const Icon = own ? ICONS[own] : Flag;
  const state = own ? priorityLabel(own) : effective ? `${priorityLabel(effective)} (zděděno)` : 'bez priority';
  const what = section.index < 0 ? `poznámky „${section.heading}“` : `sekce „${section.heading}“`;

  return (
    <div ref={ref} className={`relative print:hidden ${className}`}>
      <button
        type="button"
        className={`flex h-7 w-7 items-center justify-center rounded-lg hover:bg-surface-2 ${
          own === 'exam' ? 'text-subject' : own ? 'text-text' : 'text-muted opacity-60 hover:opacity-100 focus-visible:opacity-100'
        }`}
        aria-haspopup="menu"
        aria-expanded={!!open}
        aria-controls={open ? menuId : undefined}
        aria-label={`Priorita ${what}: ${state}`}
        title={`Priorita na zkoušku: ${state}`}
        onClick={(e) => {
          if (open) return setOpen(null);
          const r = e.currentTarget.getBoundingClientRect();
          setOpen({ x: Math.max(8, r.right - 240) + window.scrollX, y: r.bottom + 4 + window.scrollY });
        }}
      >
        <Icon size={15} aria-hidden="true" />
      </button>
      {open &&
        createPortal(
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={`Priorita ${what}`}
          className="absolute z-40 w-60 rounded-xl border border-border bg-surface p-1 shadow-lg print:hidden"
          style={{ left: open.x, top: open.y }}
        >
          {SECTION_PRIORITIES.map((p) => {
            const PIcon = ICONS[p.priority];
            return (
              <button
                key={p.priority}
                type="button"
                role="menuitemradio"
                aria-checked={own === p.priority}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface-2"
                onClick={() => choose(p.priority)}
              >
                <PIcon size={15} aria-hidden="true" className={p.priority === 'exam' ? 'text-subject' : 'text-muted'} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{p.label}</span>
                  <span className="block text-xs text-muted">{p.hint}</span>
                </span>
                {own === p.priority && <Check size={14} aria-hidden="true" />}
              </button>
            );
          })}
          <button
            type="button"
            role="menuitemradio"
            aria-checked={!own}
            className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-border px-2 py-1.5 text-left text-sm hover:bg-surface-2"
            onClick={() => choose(null)}
          >
            <Flag size={15} aria-hidden="true" className="text-muted" />
            <span className="min-w-0 flex-1">{section.index < 0 ? 'Bez priority' : 'Podle nadřazené sekce'}</span>
            {!own && <Check size={14} aria-hidden="true" />}
          </button>
        </div>,
        document.body,
      )}
    </div>
  );
}
