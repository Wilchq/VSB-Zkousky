import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

interface FrameProps {
  icon: LucideIcon;
  label: string;
  tone: 'accent' | 'warning' | 'success' | 'muted';
  /** Doplněk vedle názvu (např. „povinná otázka“). */
  badge?: ReactNode;
  children: ReactNode;
}

const TONES: Record<FrameProps['tone'], string> = {
  accent: 'border-accent/40 bg-accent-soft/40 [&_.frame-label]:text-accent',
  warning: 'border-warning/40 bg-warning/5 [&_.frame-label]:text-warning',
  success: 'border-success/40 bg-success/5 [&_.frame-label]:text-success',
  muted: 'border-border bg-surface-2/50 [&_.frame-label]:text-muted',
};

/** Rámeček interaktivního / zvýrazněného bloku s ikonou a názvem typu (zadání v3, sekce 5.1). */
export function BlockFrame({ icon: Icon, label, tone, badge, children }: FrameProps) {
  return (
    <section className={`rounded-2xl border p-4 sm:p-5 ${TONES[tone]}`} aria-label={label}>
      <p className="frame-label mb-2 flex flex-wrap items-center gap-2 font-sans text-sm font-semibold tracking-wide uppercase">
        <Icon size={16} aria-hidden="true" />
        {label}
        {badge}
      </p>
      {children}
    </section>
  );
}
