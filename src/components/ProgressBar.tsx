interface ProgressBarProps {
  value: number;
  label: string;
  className?: string;
}

/** Ukazatel průběhu v barvě předmětu (rodič musí mít třídu `subject-color`, jinak barva akcentu). */
export function ProgressBar({ value, label, className = '' }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className={`h-2.5 overflow-hidden rounded-full bg-surface-2 ${className}`}
    >
      <div className="h-full rounded-full bg-subject transition-[width] duration-500" style={{ width: `${clamped}%` }} />
    </div>
  );
}
