import { useId, useState, type ReactNode } from 'react';
import { CheckCircle2, CircleHelp, Eye, Footprints, Lightbulb, MessageSquareText, RotateCcw, SquareTerminal, Telescope, XCircle } from 'lucide-react';
import type { BlockResponse, CheckBlock, LessonBlock, SelfRating } from '../../lib/model';
import { responseOutcome, type ResponsePatch } from '../../lib/lesson/blocks';
import { Markdown } from '../Markdown';
import { OptionButton, type OptionState } from '../practice/OptionButton';
import { buttonClass, inputClass } from '../styles';
import { BLOCK_LABELS } from './blockLabels';
import { BlockFrame } from './BlockFrame';

/**
 * Interaktivní bloky lekce (zadání v3, sekce 4.4 a 5): odpověď se ukládá hned,
 * po návratu je blok ve stavu, ve kterém ho uživatel opustil, a jde zkusit znovu.
 */

export type SaveResponse = (patch: ResponsePatch, newAttempt: boolean) => void;

export interface InteractiveProps<B extends LessonBlock> {
  block: B;
  response: BlockResponse | undefined;
  onSave: SaveResponse;
}

const textareaClass = `${inputClass} min-h-24 resize-y font-sans leading-relaxed`;

function RetryButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={buttonClass('ghost', 'sm', 'gap-1.5 font-sans')} onClick={onClick}>
      <RotateCcw size={16} aria-hidden="true" />
      Zkusit znovu
    </button>
  );
}

function Answer({ label, children, tone = 'plain' }: { label: string; children: ReactNode; tone?: 'plain' | 'model' }) {
  return (
    <div className={`rounded-xl border p-3 ${tone === 'model' ? 'border-success/40 bg-success/5' : 'border-border bg-surface'}`}>
      <p className="mb-1 font-sans text-sm font-semibold text-muted">{label}</p>
      {children}
    </div>
  );
}

function OwnText({ text }: { text: string | undefined }) {
  if (!text?.trim()) return <p className="text-muted italic">— bez odpovědi —</p>;
  return <p className="whitespace-pre-wrap">{text}</p>;
}

const SELF_LABELS: Record<SelfRating, string> = { ano: 'Rozumím tomu', castecne: 'Částečně', ne: 'Ještě ne' };
const SELF_CHECK_LABELS: Record<SelfRating, string> = { ano: 'Měl/a jsem to správně', castecne: 'Částečně', ne: 'Špatně' };
const SELF_TASK_LABELS: Record<SelfRating, string> = { ano: 'Zvládl/a jsem', castecne: 'Částečně', ne: 'Ne' };

function SelfRatingButtons({ labels, value, onRate, question }: { labels: Record<SelfRating, string>; value: SelfRating | undefined; onRate: (r: SelfRating) => void; question: string }) {
  const id = useId();
  const tones: Record<SelfRating, string> = {
    ano: 'aria-pressed:border-success aria-pressed:bg-success/15',
    castecne: 'aria-pressed:border-warning aria-pressed:bg-warning/15',
    ne: 'aria-pressed:border-danger aria-pressed:bg-danger/15',
  };
  return (
    <div className="font-sans" role="group" aria-labelledby={id}>
      <p id={id} className="mb-2 text-sm font-semibold">
        {question}
      </p>
      <div className="flex flex-wrap gap-2">
        {(['ano', 'castecne', 'ne'] as const).map((r) => (
          <button key={r} type="button" aria-pressed={value === r} className={buttonClass('secondary', 'sm', `border-2 ${tones[r]}`)} onClick={() => onRate(r)}>
            {labels[r]}
          </button>
        ))}
      </div>
    </div>
  );
}

function Feedback({ correct, children }: { correct: boolean | null; children?: ReactNode }) {
  return (
    <div aria-live="polite" className="space-y-2">
      {correct !== null && (
        <p className={`flex items-center gap-2 font-sans font-semibold ${correct ? 'text-success' : 'text-danger'}`}>
          {correct ? <CheckCircle2 size={20} aria-hidden="true" /> : <XCircle size={20} aria-hidden="true" />}
          {correct ? 'Správně' : 'Špatně'}
        </p>
      )}
      {children}
    </div>
  );
}

/** Odhadni: nejdřív vlastní odhad, teprve pak odkrýt. Neznámkuje se. */
export function EstimateBlock({ block, response, onSave }: InteractiveProps<Extract<LessonBlock, { type: 'estimate' }>>) {
  const [retry, setRetry] = useState(false);
  const [text, setText] = useState('');
  const [choice, setChoice] = useState<number | null>(null);
  const done = response?.revealed && !retry;
  const id = useId();
  const canReveal = block.options ? choice !== null : text.trim() !== '';

  function reveal() {
    onSave(block.options ? { answerIndex: choice ?? undefined, revealed: true } : { answerText: text.trim(), revealed: true }, true);
    setRetry(false);
  }

  return (
    <BlockFrame icon={Telescope} label={BLOCK_LABELS.estimate} tone="accent">
      <Markdown>{block.question}</Markdown>
      {!done ? (
        <div className="mt-3 space-y-3 font-sans">
          {block.options ? (
            <div className="grid gap-2" role="radiogroup" aria-label="Tvůj odhad">
              {block.options.map((o, i) => (
                <OptionButton key={i} number={i + 1} role="radio" state={choice === i ? 'selected' : 'idle'} onClick={() => setChoice(i)}>
                  <Markdown inline>{o}</Markdown>
                </OptionButton>
              ))}
            </div>
          ) : (
            <>
              <label htmlFor={id} className="text-sm font-semibold">
                Tvůj odhad
              </label>
              <textarea id={id} className={textareaClass} value={text} onChange={(e) => setText(e.target.value)} placeholder="Napiš, co si myslíš – nevadí, když to nevíš." />
            </>
          )}
          <button type="button" className={buttonClass('primary', 'md')} disabled={!canReveal} onClick={reveal} title={canReveal ? undefined : 'Nejdřív odhadni'}>
            <Eye size={18} aria-hidden="true" />
            Odkrýt
          </button>
        </div>
      ) : (
        <div className="mt-3 space-y-3" aria-live="polite">
          <Answer label="Tvůj odhad">
            {block.options && response?.answerIndex !== undefined ? <Markdown inline>{block.options[response.answerIndex] ?? ''}</Markdown> : <OwnText text={response?.answerText} />}
          </Answer>
          <Answer label="Jak to je" tone="model">
            <Markdown>{block.reveal}</Markdown>
          </Answer>
          <RetryButton
            onClick={() => {
              setRetry(true);
              setText('');
              setChoice(null);
            }}
          />
        </div>
      )}
    </BlockFrame>
  );
}

/** Proč?: volitelně vlastní vysvětlení, pak vzorová odpověď s logikou. */
export function WhyBlock({ block, response, onSave }: InteractiveProps<Extract<LessonBlock, { type: 'why' }>>) {
  const [retry, setRetry] = useState(false);
  const [text, setText] = useState('');
  const done = response?.revealed && !retry;
  const id = useId();
  return (
    <BlockFrame icon={CircleHelp} label={BLOCK_LABELS.why} tone="accent">
      <Markdown>{block.question}</Markdown>
      {!done ? (
        <div className="mt-3 space-y-3 font-sans">
          <label htmlFor={id} className="text-sm font-semibold">
            Tvoje vysvětlení <span className="font-normal text-muted">(nepovinné)</span>
          </label>
          <textarea id={id} className={textareaClass} value={text} onChange={(e) => setText(e.target.value)} placeholder="Zkus nejdřív sám/sama: proč to tak je?" />
          <button
            type="button"
            className={buttonClass('primary', 'md')}
            onClick={() => {
              onSave({ answerText: text.trim() || undefined, revealed: true }, true);
              setRetry(false);
            }}
          >
            <Eye size={18} aria-hidden="true" />
            Ukázat odpověď
          </button>
        </div>
      ) : (
        <div className="mt-3 space-y-3" aria-live="polite">
          {response?.answerText && (
            <Answer label="Tvoje vysvětlení">
              <OwnText text={response.answerText} />
            </Answer>
          )}
          <Answer label="Odpověď" tone="model">
            <Markdown>{block.answer}</Markdown>
          </Answer>
          <RetryButton
            onClick={() => {
              setRetry(true);
              setText('');
            }}
          />
        </div>
      )}
    </BlockFrame>
  );
}

/** Zkontroluj se: výběr, pravda/nepravda nebo otevřená otázka se sebehodnocením. */
export function CheckBlockView({ block, response, onSave }: InteractiveProps<CheckBlock>) {
  const [retry, setRetry] = useState(false);
  const [text, setText] = useState('');
  const id = useId();
  const current = retry ? undefined : response;
  const outcome = responseOutcome(block, current);
  const answered = block.kind === 'open' ? current?.revealed === true : outcome !== null;

  const submit = (patch: ResponsePatch) => {
    onSave({ ...patch, revealed: true }, true);
    setRetry(false);
  };

  const optionState = (i: number): OptionState => {
    if (!answered || block.kind !== 'mcq') return 'idle';
    if (i === block.correctIndex) return 'correct';
    if (i === current?.answerIndex) return 'wrong';
    return 'other';
  };
  const boolState = (value: boolean): OptionState => {
    if (!answered || block.kind !== 'truefalse') return 'idle';
    if (value === block.correctBool) return 'correct';
    if (value === current?.answerBool) return 'wrong';
    return 'other';
  };

  return (
    <BlockFrame
      icon={Lightbulb}
      label={BLOCK_LABELS.check}
      tone="accent"
      badge={block.required ? <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold tracking-normal text-accent-contrast normal-case">povinná otázka</span> : undefined}
    >
      <Markdown>{block.question}</Markdown>
      <div className="mt-3 space-y-3 font-sans">
        {block.kind === 'mcq' && (
          <div className="grid gap-2">
            {block.options.map((o, i) => (
              <OptionButton key={i} number={i + 1} state={optionState(i)} disabled={answered} onClick={() => submit({ answerIndex: i, correct: i === block.correctIndex })}>
                <Markdown inline>{o}</Markdown>
              </OptionButton>
            ))}
          </div>
        )}
        {block.kind === 'truefalse' && (
          <div className="grid grid-cols-2 gap-2">
            {[true, false].map((v) => (
              <OptionButton key={String(v)} center state={boolState(v)} disabled={answered} onClick={() => submit({ answerBool: v, correct: v === block.correctBool })}>
                {v ? 'Pravda' : 'Nepravda'}
              </OptionButton>
            ))}
          </div>
        )}
        {block.kind === 'open' && !answered && (
          <>
            <label htmlFor={id} className="text-sm font-semibold">
              Tvoje odpověď
            </label>
            <textarea id={id} className={textareaClass} value={text} onChange={(e) => setText(e.target.value)} />
            <button type="button" className={buttonClass('primary', 'md')} onClick={() => submit({ answerText: text.trim() || undefined })}>
              <Eye size={18} aria-hidden="true" />
              Ukázat odpověď
            </button>
          </>
        )}
      </div>
      {answered && (
        <div className="mt-3 space-y-3">
          {block.kind === 'open' ? (
            <>
              <div className="grid gap-3 md:grid-cols-2">
                <Answer label="Tvoje odpověď">
                  <OwnText text={current?.answerText} />
                </Answer>
                <Answer label="Vzorová odpověď" tone="model">
                  <Markdown>{block.answer}</Markdown>
                </Answer>
              </div>
              <SelfRatingButtons labels={SELF_CHECK_LABELS} value={current?.selfRating} question="Jak jsi na tom?" onRate={(r) => onSave({ selfRating: r }, false)} />
              <Feedback correct={null}>
                {current?.selfRating && (
                  <div className="rounded-xl bg-surface-2 p-3">
                    <Markdown>{block.explanation}</Markdown>
                  </div>
                )}
              </Feedback>
            </>
          ) : (
            <Feedback correct={outcome === 'correct'}>
              <div className="rounded-xl bg-surface-2 p-3">
                <Markdown>{block.explanation}</Markdown>
              </div>
            </Feedback>
          )}
          <RetryButton
            onClick={() => {
              setRetry(true);
              setText('');
            }}
          />
        </div>
      )}
    </BlockFrame>
  );
}

/** Vysvětli vlastními slovy: vlastní text → Porovnat → vzor vedle → sebehodnocení. */
export function OwnWordsBlock({ block, response, onSave }: InteractiveProps<Extract<LessonBlock, { type: 'ownWords' }>>) {
  const [retry, setRetry] = useState(false);
  const [text, setText] = useState('');
  const done = response?.revealed && !retry;
  const id = useId();
  return (
    <BlockFrame icon={MessageSquareText} label={BLOCK_LABELS.ownWords} tone="accent">
      <Markdown>{block.prompt}</Markdown>
      {!done ? (
        <div className="mt-3 space-y-3 font-sans">
          <label htmlFor={id} className="text-sm font-semibold">
            Tvoje vysvětlení
          </label>
          <textarea id={id} className={`${textareaClass} min-h-32`} value={text} onChange={(e) => setText(e.target.value)} />
          <button
            type="button"
            className={buttonClass('primary', 'md')}
            disabled={!text.trim()}
            title={text.trim() ? undefined : 'Nejdřív napiš své vysvětlení'}
            onClick={() => {
              onSave({ answerText: text.trim(), revealed: true }, true);
              setRetry(false);
            }}
          >
            Porovnat
          </button>
        </div>
      ) : (
        <div className="mt-3 space-y-3" aria-live="polite">
          <div className="grid gap-3 md:grid-cols-2">
            <Answer label="Tvoje vysvětlení">
              <OwnText text={response?.answerText} />
            </Answer>
            <Answer label="Vzor" tone="model">
              <Markdown>{block.model}</Markdown>
            </Answer>
          </div>
          <SelfRatingButtons labels={SELF_LABELS} value={response?.selfRating} question="Pochopil/a jsi to?" onRate={(r) => onSave({ selfRating: r }, false)} />
          <RetryButton
            onClick={() => {
              setRetry(true);
              setText('');
            }}
          />
        </div>
      )}
    </BlockFrame>
  );
}

/** Úkol: zadání → volitelná nápověda → Ukázat řešení → sebehodnocení. Kód se nespouští. */
export function TaskBlock({ block, response, onSave }: InteractiveProps<Extract<LessonBlock, { type: 'task' }>>) {
  const [hint, setHint] = useState(false);
  const [retry, setRetry] = useState(false);
  const solved = response?.revealed && !retry;
  return (
    <BlockFrame icon={SquareTerminal} label={BLOCK_LABELS.task} tone="accent">
      <Markdown>{block.prompt}</Markdown>
      {block.hint && !solved && (
        <div className="mt-3 font-sans">
          {hint ? (
            <Answer label="Nápověda">
              <Markdown>{block.hint}</Markdown>
            </Answer>
          ) : (
            <button type="button" className={buttonClass('ghost', 'sm', 'gap-1.5')} onClick={() => setHint(true)}>
              <Lightbulb size={16} aria-hidden="true" />
              Nápověda
            </button>
          )}
        </div>
      )}
      {!solved ? (
        <div className="mt-3 font-sans">
          <button
            type="button"
            className={buttonClass('primary', 'md', 'gap-2')}
            onClick={() => {
              onSave({ revealed: true }, true);
              setRetry(false);
            }}
          >
            <Eye size={18} aria-hidden="true" />
            Ukázat řešení
          </button>
        </div>
      ) : (
        <div className="mt-3 space-y-3" aria-live="polite">
          <Answer label="Řešení" tone="model">
            <Markdown>{block.solution}</Markdown>
          </Answer>
          <SelfRatingButtons labels={SELF_TASK_LABELS} value={response?.selfRating} question="Jak se ti úkol povedl?" onRate={(r) => onSave({ selfRating: r }, false)} />
          <RetryButton
            onClick={() => {
              setRetry(true);
              setHint(false);
            }}
          />
        </div>
      )}
    </BlockFrame>
  );
}

/** Krok za krokem: kroky se odkrývají po jednom, u každého zdůvodnění. */
export function StepsBlock({ block, response, onSave }: InteractiveProps<Extract<LessonBlock, { type: 'steps' }>>) {
  const total = block.steps.length;
  const saved = response?.revealed ? total : Math.min(response?.answerIndex ?? 0, total);
  const [shown, setShown] = useState(saved);
  const show = (n: number, newAttempt = false) => {
    setShown(n);
    onSave({ answerIndex: n, revealed: n >= total }, newAttempt);
  };
  return (
    <BlockFrame icon={Footprints} label={block.title ? `${BLOCK_LABELS.steps}: ${block.title}` : BLOCK_LABELS.steps} tone="accent">
      {block.intro && <Markdown>{block.intro}</Markdown>}
      <ol className="mt-3 space-y-3" aria-live="polite">
        {block.steps.slice(0, shown).map((s, i) => (
          <li key={i} className="flex gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-surface font-sans text-sm font-bold" aria-hidden="true">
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
      <div className="mt-3 flex flex-wrap items-center gap-2 font-sans">
        {shown < total ? (
          <>
            <button type="button" className={buttonClass('primary', 'md')} onClick={() => show(shown + 1)}>
              {shown === 0 ? 'Ukázat první krok' : 'Další krok'}
            </button>
            <button type="button" className={buttonClass('ghost', 'sm')} onClick={() => show(total)}>
              Ukázat vše
            </button>
            <span className="text-sm text-muted">
              {shown} / {total}
            </span>
          </>
        ) : (
          <RetryButton onClick={() => show(0, true)} />
        )}
      </div>
    </BlockFrame>
  );
}
