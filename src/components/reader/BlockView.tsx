import type { ReactNode } from 'react';
import { BookMarked, ChevronDown, CircleHelp, Footprints, Lightbulb, Link2, ListChecks, MessageSquareText, Sparkles, Telescope, type LucideIcon } from 'lucide-react';
import type { LessonBlock, LessonPage } from '../../lib/model';
import { Markdown } from '../Markdown';
import { BLOCK_LABELS } from './blockLabels';

/**
 * Vykreslení bloků lekce. V milníku B jsou interaktivní bloky zatím statické: otázka
 * a odpověď pod rozbalením (plné ovládání s ukládáním odpovědí přijde v milníku C).
 */

interface FrameProps {
  icon: LucideIcon;
  label: string;
  tone: 'accent' | 'warning' | 'success' | 'muted';
  children: ReactNode;
}

const TONES: Record<FrameProps['tone'], string> = {
  accent: 'border-accent/40 bg-accent-soft/40 [&_.frame-label]:text-accent',
  warning: 'border-warning/40 bg-warning/5 [&_.frame-label]:text-warning',
  success: 'border-success/40 bg-success/5 [&_.frame-label]:text-success',
  muted: 'border-border bg-surface-2/50 [&_.frame-label]:text-muted',
};

/** Rámeček interaktivního / zvýrazněného bloku s ikonou a názvem typu. */
export function BlockFrame({ icon: Icon, label, tone, children }: FrameProps) {
  return (
    <section className={`rounded-2xl border p-4 sm:p-5 ${TONES[tone]}`} aria-label={label}>
      <p className="frame-label mb-2 flex items-center gap-2 text-sm font-semibold tracking-wide uppercase">
        <Icon size={16} aria-hidden="true" />
        {label}
      </p>
      {children}
    </section>
  );
}

function Reveal({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="group mt-3">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-semibold hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
        <ChevronDown size={16} aria-hidden="true" className="transition-transform group-open:rotate-180" />
        {summary}
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}


export interface BlockViewProps {
  block: LessonBlock;
  pages: readonly LessonPage[];
  /** Přechod na stránku obsahu podle id (odkaz z pojmů). */
  onGoToPage: (pageId: string) => void;
}

export function BlockView({ block, pages, onGoToPage }: BlockViewProps) {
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
      return (
        <BlockFrame icon={Telescope} label={BLOCK_LABELS.estimate} tone="accent">
          <Markdown>{block.question}</Markdown>
          {block.options && (
            <ul className="mt-2 list-disc pl-5">
              {block.options.map((o, i) => (
                <li key={i}>
                  <Markdown inline>{o}</Markdown>
                </li>
              ))}
            </ul>
          )}
          <Reveal summary="Odkrýt">
            <Markdown>{block.reveal}</Markdown>
          </Reveal>
        </BlockFrame>
      );
    case 'why':
      return (
        <BlockFrame icon={CircleHelp} label={BLOCK_LABELS.why} tone="accent">
          <Markdown>{block.question}</Markdown>
          <Reveal summary="Ukázat odpověď">
            <Markdown>{block.answer}</Markdown>
          </Reveal>
        </BlockFrame>
      );
    case 'check':
      return (
        <BlockFrame icon={Lightbulb} label={BLOCK_LABELS.check} tone="accent">
          <Markdown>{block.question}</Markdown>
          {block.kind === 'mcq' && (
            <ol className="mt-2 list-[upper-alpha] pl-6">
              {block.options.map((o, i) => (
                <li key={i}>
                  <Markdown inline>{o}</Markdown>
                </li>
              ))}
            </ol>
          )}
          {block.kind === 'truefalse' && <p className="mt-2 text-sm text-muted">Pravda, nebo nepravda?</p>}
          <Reveal summary="Ukázat odpověď">
            <p className="font-semibold">
              {block.kind === 'mcq' && <>Správně: {String.fromCharCode(65 + block.correctIndex)}</>}
              {block.kind === 'truefalse' && (block.correctBool ? 'Pravda' : 'Nepravda')}
            </p>
            {block.kind === 'open' && <Markdown>{block.answer}</Markdown>}
            <div className="mt-2">
              <Markdown>{block.explanation}</Markdown>
            </div>
          </Reveal>
        </BlockFrame>
      );
    case 'ownWords':
      return (
        <BlockFrame icon={MessageSquareText} label={BLOCK_LABELS.ownWords} tone="accent">
          <Markdown>{block.prompt}</Markdown>
          <Reveal summary="Ukázat vzor">
            <Markdown>{block.model}</Markdown>
          </Reveal>
        </BlockFrame>
      );
    case 'steps':
      return (
        <BlockFrame icon={Footprints} label={block.title ? `${BLOCK_LABELS.steps}: ${block.title}` : BLOCK_LABELS.steps} tone="accent">
          {block.intro && <Markdown>{block.intro}</Markdown>}
          <Reveal summary="Ukázat postup">
            <ol className="space-y-3">
              {block.steps.map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-surface text-sm font-bold" aria-hidden="true">
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <span className="sr-only">Krok {i + 1}: </span>
                    <Markdown>{s.content}</Markdown>
                    <div className="mt-1 text-[0.9em] text-muted">
                      <Markdown>{`**Proč:** ${s.why}`}</Markdown>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </Reveal>
        </BlockFrame>
      );
  }
}
