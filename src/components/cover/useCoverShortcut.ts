import { useEffect } from 'react';
import { useCoverStore } from '../../store/cover';

function isTyping(el: EventTarget | null): boolean {
  return el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
}

/** Klávesa Z přepíná režim zakrytí (mimo textová pole a bez modifikátorů). */
export function useCoverShortcut(): void {
  const toggle = useCoverStore((s) => s.toggle);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'z' || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      if (document.querySelector('dialog[open]')) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle]);
  // Po odchodu ze stránky se zakrytí vypne.
  useEffect(() => () => useCoverStore.getState().set(false), []);
}

