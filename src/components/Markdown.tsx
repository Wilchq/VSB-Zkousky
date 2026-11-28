import { lazy, Suspense } from 'react';

// Renderer (react-markdown + KaTeX) se načítá dynamicky – není v hlavním balíčku.
const MarkdownRenderer = lazy(() => import('./MarkdownRenderer'));

interface MarkdownProps {
  children: string;
  /** Řádkový režim (bez odstavců) – pro možnosti, krátké texty. */
  inline?: boolean;
  className?: string;
}

/** Markdown + GFM + vzorce KaTeX ($…$, $$…$$). */
export function Markdown({ children, inline, className = '' }: MarkdownProps) {
  const fallback = inline ? (
    <span className={className}>{children}</span>
  ) : (
    <div className={`md whitespace-pre-wrap ${className}`}>{children}</div>
  );
  return (
    <Suspense fallback={fallback}>
      <MarkdownRenderer inline={inline} className={className}>
        {children}
      </MarkdownRenderer>
    </Suspense>
  );
}
