import type { ReactNode } from 'react';
import { Check, X } from 'lucide-react';

export type OptionState = 'idle' | 'selected' | 'correct' | 'wrong' | 'other';

const STYLES: Record<OptionState, string> = {
  idle: 'border-border bg-surface hover:border-accent hover:bg-accent-soft',
  selected: 'border-accent bg-accent-soft',
  correct: 'border-success bg-success/10',
  wrong: 'border-danger bg-danger/10',
  other: 'border-border opacity-60',
};

interface OptionButtonProps {
  number?: number;
  state: OptionState;
  disabled?: boolean;
  onClick?: () => void;
  center?: boolean;
  children: ReactNode;
  /** Pro skupiny typu radio (test). */
  role?: 'radio';
}

export function OptionButton({ number, state, disabled, onClick, center, children, role }: OptionButtonProps) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={role === 'radio' ? state === 'selected' : undefined}
      disabled={disabled}
      onClick={onClick}
      aria-keyshortcuts={number !== undefined ? String(number) : undefined}
      className={`flex min-h-13 w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-[17px] transition-colors disabled:cursor-default ${STYLES[state]} ${center ? 'justify-center font-semibold' : ''}`}
    >
      {number !== undefined && !center && (
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-surface-2 text-sm font-bold text-muted">{number}</span>
      )}
      <span className={`min-w-0 flex-1 ${center ? 'text-center' : ''}`}>{children}</span>
      {state === 'correct' && <Check className="shrink-0 text-success" size={22} aria-label="správná odpověď" />}
      {state === 'wrong' && <X className="shrink-0 text-danger" size={22} aria-label="tvoje odpověď" />}
    </button>
  );
}
