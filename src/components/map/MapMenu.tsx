import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { buttonClass } from '../styles';

export interface MapMenuItem {
  label: string;
  hint?: string;
  icon?: ReactNode;
  onSelect: () => void;
}

/** Tlačítko s rozbalovací nabídkou (Procvičit, Export). Zavře se klikem mimo nebo Esc. */
export function MapMenu({ label, icon, items }: { label: string; icon: ReactNode; items: readonly MapMenuItem[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuId = useId();
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        ref.current?.querySelector<HTMLElement>('button')?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        className={buttonClass('secondary', 'sm')}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        {icon}
        {label}
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div id={menuId} role="menu" aria-label={label} className="absolute right-0 z-30 mt-1 w-64 rounded-xl border border-border bg-surface p-1 shadow-lg">
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className="flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2 focus-visible:bg-surface-2"
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
            >
              <span className="mt-0.5 shrink-0 text-muted">{item.icon}</span>
              <span>
                <span className="block font-medium">{item.label}</span>
                {item.hint && <span className="block text-xs text-muted">{item.hint}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
