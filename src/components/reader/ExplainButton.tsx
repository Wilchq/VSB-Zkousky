import { lazy, Suspense, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookOpen } from 'lucide-react';
import { db } from '../../db/db';
import type { Card } from '../../lib/model';
import { explainTarget } from '../../lib/lesson/blocks';
import { buttonClass, type ButtonSize, type ButtonVariant } from '../styles';

const ExplainDialog = lazy(() => import('./ExplainDialog'));

/**
 * Tlačítko „Vysvětlit znovu“ u karty navázané na lekci (zadání v3, sekce 7.4).
 * Bez lekce (nebo když byla smazaná) se nezobrazí.
 */
export function ExplainButton({
  card,
  size = 'sm',
  variant = 'secondary',
  className = '',
}: {
  card: Pick<Card, 'lessonId' | 'lessonPageId'>;
  size?: ButtonSize;
  variant?: ButtonVariant;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const lesson = useLiveQuery(async () => (card.lessonId ? ((await db.lessons.get(card.lessonId)) ?? null) : null), [card.lessonId]);
  if (!lesson) return null;
  const target = explainTarget(card, new Map([[lesson.id, lesson]]));
  if (!target) return null;
  return (
    <>
      <button
        type="button"
        className={buttonClass(variant, size, `gap-1.5 ${className}`)}
        title={`Vysvětlit znovu – lekce „${lesson.title}“`}
        aria-label={`Vysvětlit znovu – lekce „${lesson.title}“`}
        onClick={() => setOpen(true)}
      >
        <BookOpen size={size === 'lg' ? 20 : 16} aria-hidden="true" />
        Vysvětlit znovu
      </button>
      {open && (
        <Suspense fallback={null}>
          <ExplainDialog lessonId={target.lessonId} pageIndex={target.pageIndex} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
