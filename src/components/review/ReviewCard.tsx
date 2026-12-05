import { useState } from 'react';
import { Check, X } from 'lucide-react';
import type { Card, Rating } from '../../lib/model';
import { CARD_TYPE_LABELS } from '../../lib/model';
import { shuffle } from '../../lib/shuffle';
import { cardFront, clozeBack } from '../../lib/cloze';
import { Markdown } from '../Markdown';
import { buttonClass, inputClass } from '../styles';
import { useStudyKeys } from './keyboard';
import { CardQuestionImage } from '../images/CardQuestionImage';
import { RatingBar } from './RatingBar';
import { ExplainButton } from '../reader/ExplainButton';
import { SourceText } from '../SourceText';

interface ReviewCardProps {
  card: Card;
  preview: Record<Rating, string>;
  onRate: (rating: Rating) => void;
  busy?: boolean;
}

/** Jedna karta v opakování (všech 5 typů). Komponenta se pro každé zobrazení karty vytváří znovu (key). */
export function ReviewCard({ card, preview, onRate, busy }: ReviewCardProps) {
  if (card.type === 'flashcard' || card.type === 'open' || card.type === 'cloze') return <FlipCard card={card} preview={preview} onRate={onRate} busy={busy} />;
  return <ChoiceCard card={card} preview={preview} onRate={onRate} busy={busy} />;
}

function Question({ card, withImage = true }: { card: Card; withImage?: boolean }) {
  return (
    <>
      <p className="mb-3 text-xs font-semibold tracking-wide text-muted uppercase">{CARD_TYPE_LABELS[card.type]}</p>
      {withImage && <CardQuestionImage card={card} />}
      <Markdown className="text-[22px] leading-snug font-semibold sm:text-2xl">{cardFront(card)}</Markdown>
    </>
  );
}

function Explanation({ text, source }: { text?: string; source?: string }) {
  if (!text && !source) return null;
  if (!text) return <p className="mt-4 text-sm text-muted">Zdroj: {source && <SourceText source={source} />}</p>;
  return (
    <div className="mt-4 rounded-xl bg-surface-2 p-3 text-[15px]">
      <p className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">Vysvětlení</p>
      <Markdown>{text}</Markdown>
      {source && (
        <p className="mt-2 text-sm text-muted">
          Zdroj: <SourceText source={source} />
        </p>
      )}
    </div>
  );
}

const faceClass = 'flip-face rounded-2xl border border-border bg-surface p-5 sm:p-7 shadow-sm';

function FlipCard({ card, preview, onRate, busy }: ReviewCardProps & { card: Extract<Card, { type: 'flashcard' | 'open' | 'cloze' }> }) {
  const [flipped, setFlipped] = useState(false);
  const [own, setOwn] = useState('');

  useStudyKeys((e) => {
    if (!flipped && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault();
      setFlipped(true);
    } else if (flipped && ['1', '2', '3', '4'].includes(e.key) && !busy) {
      e.preventDefault();
      onRate(Number(e.key) as Rating);
    }
  });

  return (
    <div className="flex flex-1 flex-col">
      <div className={`flip subject-accent ${flipped ? 'flipped' : ''}`}>
        <div className="flip-inner">
          <div className={`${faceClass} flip-front`} inert={flipped}>
            <Question card={card} />
            {card.type === 'open' && (
              <div className="mt-5">
                <label htmlFor="own-answer" className="mb-1.5 block text-sm font-semibold">
                  Tvoje odpověď <span className="font-normal text-muted">(nepovinné)</span>
                </label>
                <textarea id="own-answer" rows={3} className={inputClass} value={own} onChange={(e) => setOwn(e.target.value)} />
              </div>
            )}
            <button
              type="button"
              className="mt-6 w-full rounded-xl py-3 text-sm font-medium text-muted hover:bg-surface-2"
              onClick={() => setFlipped(true)}
            >
              Klepni nebo stiskni mezerník pro odpověď
            </button>
          </div>
          <div className={`${faceClass} flip-back`} inert={!flipped} aria-live="polite">
            {card.type === 'cloze' ? (
              <>
                <p className="mb-3 text-xs font-semibold tracking-wide text-muted uppercase">{CARD_TYPE_LABELS.cloze}</p>
                <Markdown className="cloze-back text-[22px] leading-snug sm:text-2xl">{clozeBack(card.question, card.clozeIndex)}</Markdown>
              </>
            ) : (
              <>
                <Question card={card} withImage={false} />
                <hr className="my-4 border-border" />
              </>
            )}
            {card.type === 'cloze' ? null : card.type === 'open' && own.trim() ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">Tvoje odpověď</p>
                  <p className="whitespace-pre-wrap">{own}</p>
                </div>
                <div>
                  <p className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">Správná odpověď</p>
                  <Markdown className="text-lg">{card.answer}</Markdown>
                </div>
              </div>
            ) : (
              <Markdown className="text-xl">{card.answer}</Markdown>
            )}
            <Explanation text={card.explanation} source={card.source} />
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 mt-auto bg-bg/95 pt-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:static lg:mt-6 lg:bg-transparent lg:backdrop-blur-none">
        {flipped ? (
          <RatingBar ratings={[1, 2, 3, 4]} preview={preview} onRate={onRate} disabled={busy} />
        ) : (
          <button type="button" className={buttonClass('primary', 'lg', 'w-full')} onClick={() => setFlipped(true)}>
            Ukázat odpověď
          </button>
        )}
      </div>
    </div>
  );
}

function ChoiceCard({ card, preview, onRate, busy }: ReviewCardProps & { card: Extract<Card, { type: 'mcq' | 'truefalse' }> }) {
  // Možnosti mcq v náhodném pořadí – při každém zobrazení jiném.
  const [order] = useState<number[]>(() =>
    card.type === 'mcq' ? shuffle(card.options.map((_, i) => i), Math.random) : [0, 1],
  );
  const [chosen, setChosen] = useState<number | null>(null);

  const labels = card.type === 'mcq' ? order.map((i) => card.options[i]) : ['Pravda', 'Nepravda'];
  const correctPos = card.type === 'mcq' ? order.indexOf(card.correctIndex) : card.correctBool ? 0 : 1;
  const answered = chosen !== null;
  const isCorrect = chosen === correctPos;

  useStudyKeys((e) => {
    if (busy) return;
    const n = Number(e.key);
    if (!answered) {
      if (Number.isInteger(n) && n >= 1 && n <= labels.length) {
        e.preventDefault();
        setChosen(n - 1);
      }
      return;
    }
    if (!isCorrect) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === '1') {
        e.preventDefault();
        onRate(1);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      onRate(3);
    } else if (['2', '3', '4'].includes(e.key)) {
      e.preventDefault();
      onRate(n as Rating);
    }
  });

  return (
    <div className="flex flex-1 flex-col">
      <div className="subject-accent rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-7">
        <Question card={card} />
        <div className={`mt-5 grid gap-2 ${card.type === 'truefalse' ? 'grid-cols-2' : ''}`} role="group" aria-label="Možnosti odpovědi">
          {labels.map((label, i) => {
            const state = !answered ? 'idle' : i === correctPos ? 'correct' : i === chosen ? 'wrong' : 'other';
            const style = {
              idle: 'border-border bg-surface hover:border-accent hover:bg-accent-soft',
              correct: 'border-success bg-success/10',
              wrong: 'border-danger bg-danger/10',
              other: 'border-border opacity-60',
            }[state];
            return (
              <button
                key={i}
                type="button"
                disabled={answered}
                onClick={() => setChosen(i)}
                aria-keyshortcuts={String(i + 1)}
                className={`flex min-h-13 items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-[17px] transition-colors disabled:cursor-default ${style} ${card.type === 'truefalse' ? 'justify-center font-semibold' : ''}`}
              >
                {card.type === 'mcq' && (
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-surface-2 text-sm font-bold text-muted">{i + 1}</span>
                )}
                <span className={`min-w-0 flex-1 ${card.type === 'truefalse' ? 'text-center' : ''}`}>
                  {card.type === 'mcq' ? <Markdown inline>{label}</Markdown> : label}
                </span>
                {state === 'correct' && <Check className="shrink-0 text-success" size={22} aria-label="správná odpověď" />}
                {state === 'wrong' && <X className="shrink-0 text-danger" size={22} aria-label="tvoje odpověď" />}
              </button>
            );
          })}
        </div>
        <div aria-live="assertive">
          {answered && (
            <p className={`mt-4 text-lg font-bold ${isCorrect ? 'text-success' : 'text-danger'}`}>
              {isCorrect ? 'Správně!' : `Špatně – správně je: ${labels[correctPos]}`}
            </p>
          )}
        </div>
        {answered && <Explanation text={card.explanation} source={card.source} />}
      </div>

      <div className="sticky bottom-0 mt-auto bg-bg/95 pt-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:static lg:mt-6 lg:bg-transparent lg:backdrop-blur-none">
        {!answered ? (
          <p className="py-3 text-center text-sm text-muted">Vyber odpověď (klávesy 1–{labels.length})</p>
        ) : isCorrect ? (
          <RatingBar ratings={[2, 3, 4]} preview={preview} onRate={onRate} disabled={busy} />
        ) : (
          <div className="flex gap-2">
            <ExplainButton card={card} size="lg" className="shrink-0" />
            <button type="button" className={buttonClass('primary', 'lg', 'min-w-0 flex-1')} disabled={busy} onClick={() => onRate(1)} autoFocus>
              Pokračovat
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
