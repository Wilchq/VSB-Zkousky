import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { COVER_SELECTORS, coverStrategy } from '../../lib/recall';
import { useCoverStore } from '../../store/cover';

/** Prvky, které se v režimu zakrytí dají odkrýt (místa {{…}} nebo náhradní cíle s atributem data-cover). */
const TARGET = '.md-cloze, [data-cover]';

/**
 * Režim zakrytí nad vykresleným Markdownem: místa {{…}} (nebo u textu bez nich tučné pojmy a sloupce tabulek
 * kromě prvního) se rozmažou; klik / Enter / mezerník je odkryje. Mění jen atributy – text v DOM zůstává stejný,
 * zvýraznění se dál kreslí. `content` = Markdown uvnitř (podle něj se volí, co zakrývat).
 */
export function CoverLayer({ content, children, className = '' }: { content: string; children: ReactNode; className?: string }) {
  const on = useCoverStore((s) => s.on);
  const ref = useRef<HTMLDivElement>(null);
  const strategy = useMemo(() => coverStrategy(content), [content]);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const clear = () => {
      root.querySelectorAll<HTMLElement>(TARGET).forEach((el) => {
        delete el.dataset.revealed;
        if (el.hasAttribute('data-cover')) el.removeAttribute('data-cover');
        el.removeAttribute('tabindex');
        el.removeAttribute('role');
        el.removeAttribute('aria-label');
      });
    };
    if (!on) {
      clear();
      return;
    }
    const mark = () => {
      const selector = COVER_SELECTORS[strategy];
      root.querySelectorAll<HTMLElement>(selector).forEach((el) => {
        if (el.closest('[data-hl-ignore], .katex, pre, code') && !el.classList.contains('md-cloze')) return;
        if (strategy === 'fallback') el.dataset.cover = '';
        if (el.dataset.revealed === undefined && !el.hasAttribute('tabindex')) {
          el.tabIndex = 0;
          el.setAttribute('role', 'button');
          el.setAttribute('aria-label', el.dataset.hint ? `Zakryto, nápověda: ${el.dataset.hint}. Odkrýt` : 'Zakryto – odkrýt');
        }
      });
    };
    mark();
    // Markdown se načítá líně – po vykreslení označit znovu.
    const mutations = new MutationObserver(() => mark());
    mutations.observe(root, { childList: true, subtree: true });
    const reveal = (el: HTMLElement) => {
      el.dataset.revealed = '';
      el.removeAttribute('role');
      el.removeAttribute('aria-label');
    };
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>(TARGET);
      if (!el || !root.contains(el) || el.dataset.revealed !== undefined) return;
      e.preventDefault();
      e.stopPropagation();
      reveal(el);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const el = e.target instanceof HTMLElement ? e.target : null;
      if (!el?.matches(TARGET) || el.dataset.revealed !== undefined) return;
      e.preventDefault();
      reveal(el);
    };
    root.addEventListener('click', onClick, true);
    root.addEventListener('keydown', onKey);
    return () => {
      mutations.disconnect();
      root.removeEventListener('click', onClick, true);
      root.removeEventListener('keydown', onKey);
    };
  }, [on, strategy]);

  return (
    <div ref={ref} className={`${on ? 'cover-on' : ''} ${className}`}>
      {children}
    </div>
  );
}
