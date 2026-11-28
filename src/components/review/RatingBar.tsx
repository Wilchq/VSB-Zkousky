import type { Rating } from '../../lib/model';
import { RATING_LABELS } from '../../lib/srs';

const STYLES: Record<Rating, string> = {
  1: 'border-rate-again text-rate-again bg-rate-again/10 hover:bg-rate-again/20',
  2: 'border-rate-hard text-rate-hard bg-rate-hard/10 hover:bg-rate-hard/20',
  3: 'border-rate-good text-rate-good bg-rate-good/10 hover:bg-rate-good/20',
  4: 'border-rate-easy text-rate-easy bg-rate-easy/10 hover:bg-rate-easy/20',
};

interface RatingBarProps {
  ratings: Rating[];
  preview: Record<Rating, string>;
  onRate: (rating: Rating) => void;
  disabled?: boolean;
}

/** Hodnoticí tlačítka – vždy s textem, pod každým interval do dalšího zobrazení. */
export function RatingBar({ ratings, preview, onRate, disabled }: RatingBarProps) {
  return (
    <div className={`grid gap-2 ${ratings.length === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
      {ratings.map((r) => (
        <button
          key={r}
          type="button"
          disabled={disabled}
          onClick={() => onRate(r)}
          aria-keyshortcuts={String(r)}
          aria-label={`${RATING_LABELS[r]}, další zobrazení ${preview[r]} (klávesa ${r})`}
          className={`flex min-h-14 flex-col items-center justify-center rounded-xl border-2 px-1 py-1.5 font-semibold transition-colors disabled:opacity-50 ${STYLES[r]}`}
        >
          <span className="text-[15px] leading-tight">{RATING_LABELS[r]}</span>
          <span className="text-xs font-medium opacity-90">{preview[r]}</span>
        </button>
      ))}
    </div>
  );
}
