import { useEffect, useRef, useState } from 'react';
import { useLessonView } from '../../db/hooks';
import { clampPage } from '../../lib/lesson/pages';
import { PageFallback } from '../Layout';
import { LessonReader } from './LessonReader';

/**
 * „Vysvětlit znovu“: čtečka lekce v dialogu přes celé okno (zadání v3, sekce 7.4).
 * Sezení učení pod ním zůstává, jak bylo, a po zavření pokračuje.
 */
export default function ExplainDialog({ lessonId, pageIndex, onClose }: { lessonId: string; pageIndex: number; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const view = useLessonView(lessonId);
  const [page, setPage] = useState(pageIndex + 2);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const previous = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      previous?.focus?.();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={view ? `Vysvětlení: ${view.lesson.title}` : 'Vysvětlení z lekce'}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto bg-bg p-0 text-text backdrop:bg-black/50"
    >
      {view === undefined ? (
        <PageFallback />
      ) : view === null ? (
        <div className="p-8">
          <p>Lekce už neexistuje.</p>
          <button type="button" className="mt-4 font-semibold text-accent underline" onClick={onClose}>
            Zavřít
          </button>
        </div>
      ) : (
        <LessonReader view={view} pageNumber={clampPage(page, view.lesson.pages.length)} onGo={setPage} mode="dialog" onClose={onClose} />
      )}
    </dialog>
  );
}
