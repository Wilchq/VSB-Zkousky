import { Layers } from 'lucide-react';
import { db } from '../../db/db';
import { releaseLessonCards } from '../../db/repo/lessons';
import type { Lesson } from '../../lib/model';
import { toast } from '../../store/toast';
import { currentTime } from '../clock';
import { buttonClass, type ButtonSize } from '../styles';

/**
 * „Zařadit karty lekce do opakování“ – i bez přečtení lekce (zadání v3, sekce 7.1).
 * Když už jsou karty uvolněné, ukáže jen stav.
 */
export function ReleaseCardsButton({
  lesson,
  cards,
  released,
  size = 'sm',
  className = '',
}: {
  lesson: Pick<Lesson, 'id' | 'subjectId' | 'title'>;
  cards: number;
  released: boolean;
  size?: ButtonSize;
  className?: string;
}) {
  if (cards === 0) return null;
  if (released) return <span className={`text-sm text-muted ${className}`}>Karty jsou v opakování ({cards})</span>;
  return (
    <button
      type="button"
      className={buttonClass('secondary', size, `gap-1.5 ${className}`)}
      title={`Zařadit karty lekce „${lesson.title}“ do opakování`}
      onClick={() =>
        void releaseLessonCards(db, lesson, currentTime()).then(() => toast(`Karty lekce jsou v opakování (${cards}).`, 'success'))
      }
    >
      <Layers size={16} aria-hidden="true" />
      Zařadit karty do opakování ({cards})
    </button>
  );
}
