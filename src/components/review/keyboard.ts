import { useEffect, useRef } from 'react';
import { useDialogStore } from '../../store/dialog';

/** Klávesové zkratky aktivní jen mimo textová pole a když není otevřený dialog. */
export function useStudyKeys(handler: (e: KeyboardEvent) => void): void {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (useDialogStore.getState().pending || document.querySelector('dialog[open]')) return;
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable);
      if (typing && e.key !== 'Escape') return;
      ref.current(e);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
