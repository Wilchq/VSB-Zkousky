import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePendingImport } from '../../store/importFile';

/** Ctrl+V mimo textové pole předá text ze schránky Importu (náhled se zkontroluje hned). */
export function usePasteToImport(): void {
  const navigate = useNavigate();
  const setText = usePendingImport((s) => s.setText);
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable)) return;
      const pasted = e.clipboardData?.getData('text/plain');
      if (!pasted?.trim()) return;
      e.preventDefault();
      setText(pasted);
      navigate('/import');
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [navigate, setText]);
}
