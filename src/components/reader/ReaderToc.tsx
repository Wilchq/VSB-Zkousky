import { CircleCheck, CircleDashed, CircleHelp, Flag, Info } from 'lucide-react';
import type { BlockResponse, LessonPage } from '../../lib/model';
import { pageProgress, type PageProgress } from '../../lib/lesson/blocks';
import { pageTitle, readerPageCount } from '../../lib/lesson/pages';

const STATUS: Record<Exclude<PageProgress, 'none'>, { icon: typeof CircleHelp; label: string; className: string }> = {
  todo: { icon: CircleHelp, label: 'otázky na porozumění – nezodpovězeno', className: 'text-muted' },
  started: { icon: CircleDashed, label: 'otázky na porozumění – zodpovězena část', className: 'text-warning' },
  done: { icon: CircleCheck, label: 'otázky na porozumění – zodpovězeno', className: 'text-success' },
};

/** Obsah lekce: úvod, stránky obsahu se stavem otázek, konec. Aktuální stránka zvýrazněná (zadání v3, sekce 3.5). */
export function ReaderToc({
  pages,
  current,
  onGo,
  responses,
}: {
  pages: readonly LessonPage[];
  current: number;
  onGo: (page: number) => void;
  responses: ReadonlyMap<string, BlockResponse>;
}) {
  const total = readerPageCount(pages.length);
  const item = (n: number, label: string, icon?: React.ReactNode) => (
    <li key={n}>
      <button
        type="button"
        aria-current={current === n ? 'page' : undefined}
        onClick={() => onGo(n)}
        className={`flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left text-[15px] leading-snug ${
          current === n ? 'bg-accent-soft font-semibold text-accent' : 'text-text hover:bg-surface-2'
        }`}
      >
        <span className="w-5 shrink-0 pt-px text-right text-xs tabular-nums text-muted">{n}</span>
        <span className="min-w-0 flex-1">{label}</span>
        {icon}
      </button>
    </li>
  );
  return (
    <ol className="space-y-0.5">
      {item(1, 'Úvod', <Info size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />)}
      {pages.map((p, i) => {
        const progress = pageProgress(p, responses);
        if (progress === 'none') return item(i + 2, pageTitle(p, i));
        const { icon: Icon, label, className } = STATUS[progress];
        return item(i + 2, pageTitle(p, i), <Icon size={15} className={`mt-0.5 shrink-0 ${className}`} aria-label={label} role="img" />);
      })}
      {item(total, 'Konec lekce', <Flag size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />)}
    </ol>
  );
}
