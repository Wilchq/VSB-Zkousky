import { CheckCircle2, Circle, CircleDot } from 'lucide-react';
import { DIFFICULTY_LABELS, LEARNING_STYLE_LABELS, type Difficulty, type LearningStyle } from '../../lib/model';
import { LEARNING_STYLE_HINTS } from './links';
import { LESSON_STATUS_LABELS, type LessonStatus } from '../../lib/lesson/path';

/** Drobné sdílené prvky Učebnice (štítek stylu, stav lekce, obtížnost). */

export function StyleBadge({ style, className = '' }: { style: LearningStyle; className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full border border-border bg-surface-2 px-2 py-0.5 text-xs font-semibold text-muted ${className}`} title={LEARNING_STYLE_HINTS[style]}>
      {LEARNING_STYLE_LABELS[style]}
    </span>
  );
}

const STATUS_ICON = { unread: Circle, reading: CircleDot, done: CheckCircle2 } as const;
const STATUS_COLOR: Record<LessonStatus, string> = { unread: 'text-muted', reading: 'text-accent', done: 'text-success' };

/** Stav lekce ikonou i textem (ne jen barvou). */
export function LessonStatusLabel({ status, className = '' }: { status: LessonStatus; className?: string }) {
  const Icon = STATUS_ICON[status];
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${STATUS_COLOR[status]} ${className}`}>
      <Icon size={14} aria-hidden="true" />
      {LESSON_STATUS_LABELS[status]}
    </span>
  );
}

export function DifficultyDots({ value }: { value: Difficulty }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted">
      <span className="flex gap-0.5" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <span key={i} className={`size-1.5 rounded-full ${i <= value ? 'bg-text/70' : 'bg-border'}`} />
        ))}
      </span>
      {DIFFICULTY_LABELS[value]}
    </span>
  );
}
