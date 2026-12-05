import { BookMarked, ChevronDown, Link2, ListChecks, Sparkles } from 'lucide-react';
import type { BlockResponse, LessonBlock, LessonPage } from '../../lib/model';
import { Markdown } from '../Markdown';
import { BLOCK_LABELS } from './blockLabels';
import { BlockFrame } from './BlockFrame';
import { CheckBlockView, EstimateBlock, OwnWordsBlock, StepsBlock, TaskBlock, WhyBlock, type SaveResponse } from './InteractiveBlocks';

/** Vykreslení bloku lekce: statické bloky přímo, interaktivní přes InteractiveBlocks. */

export interface BlockViewProps {
  block: LessonBlock;
  pages: readonly LessonPage[];
  /** Přechod na stránku obsahu podle id (odkaz z pojmů). */
  onGoToPage: (pageId: string) => void;
  /** Uložená odpověď interaktivního bloku. */
  response?: BlockResponse;
  onSave: SaveResponse;
}

export function BlockView({ block, pages, onGoToPage, response, onSave }: BlockViewProps) {
  switch (block.type) {
    case 'text':
      return <Markdown>{block.content}</Markdown>;
    case 'expand':
      return (
        <details className="group rounded-2xl border border-border bg-surface">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-semibold hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
            <ChevronDown size={18} aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180" />
            <Markdown inline>{block.title}</Markdown>
          </summary>
          <div className="border-t border-border px-4 py-3">
            <Markdown>{block.content}</Markdown>
          </div>
        </details>
      );
    case 'mnemonic':
      return (
        <BlockFrame icon={Sparkles} label={BLOCK_LABELS.mnemonic} tone="warning">
          <Markdown>{block.content}</Markdown>
        </BlockFrame>
      );
    case 'hook':
      return (
        <BlockFrame icon={Link2} label={BLOCK_LABELS.hook} tone="muted">
          <Markdown>{block.content}</Markdown>
        </BlockFrame>
      );
    case 'summary':
      return (
        <BlockFrame icon={ListChecks} label={BLOCK_LABELS.summary} tone="success">
          <ul className="list-disc space-y-1 pl-5">
            {block.points.map((p, i) => (
              <li key={i}>
                <Markdown inline>{p}</Markdown>
              </li>
            ))}
          </ul>
        </BlockFrame>
      );
    case 'terms':
      return (
        <BlockFrame icon={BookMarked} label={BLOCK_LABELS.terms} tone="muted">
          <dl className="divide-y divide-border">
            {block.terms.map((t, i) => {
              const target = t.pageId ? pages.find((p) => p.id === t.pageId) : undefined;
              return (
                <div key={i} className="grid gap-x-4 py-2 sm:grid-cols-[minmax(8rem,14rem)_1fr]">
                  <dt className="font-semibold">
                    {target ? (
                      <button type="button" className="text-left text-accent underline-offset-2 hover:underline" onClick={() => onGoToPage(target.id)} title="Přejít na stránku s výkladem">
                        <Markdown inline>{t.term}</Markdown>
                      </button>
                    ) : (
                      <Markdown inline>{t.term}</Markdown>
                    )}
                  </dt>
                  <dd>
                    <Markdown inline>{t.meaning}</Markdown>
                  </dd>
                </div>
              );
            })}
          </dl>
        </BlockFrame>
      );
    case 'estimate':
      return <EstimateBlock block={block} response={response} onSave={onSave} />;
    case 'why':
      return <WhyBlock block={block} response={response} onSave={onSave} />;
    case 'check':
      return <CheckBlockView block={block} response={response} onSave={onSave} />;
    case 'ownWords':
      return <OwnWordsBlock block={block} response={response} onSave={onSave} />;
    case 'steps':
      return <StepsBlock block={block} response={response} onSave={onSave} />;
    case 'task':
      return <TaskBlock block={block} response={response} onSave={onSave} />;
  }
}
