import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  /** Ve FocusLayout (bez záhlaví stránky) je titulek hlavním nadpisem. */
  heading?: 'h1' | 'p';
  children?: ReactNode;
}

export function EmptyState({ title, heading = 'p', children }: EmptyStateProps) {
  const Title = heading;
  return (
    <div className="rounded-2xl border border-dashed border-border bg-surface px-6 py-10 text-center">
      <Title className="text-lg font-semibold">{title}</Title>
      {children && <div className="mt-3 text-muted">{children}</div>}
    </div>
  );
}
