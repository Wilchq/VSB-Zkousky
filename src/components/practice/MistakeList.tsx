import { cardFront } from '../../lib/cloze';
import type { Card } from '../../lib/model';
import { correctAnswerText } from '../../lib/practice';
import { Markdown } from '../Markdown';
import { cardClass } from '../styles';
import { ExplainButton } from '../reader/ExplainButton';

export interface Mistake {
  card: Card;
  given: string;
}

/** Seznam chyb s tvou odpovědí, správnou odpovědí a vysvětlením. */
export function MistakeList({ mistakes }: { mistakes: Mistake[] }) {
  if (mistakes.length === 0) return <p className="rounded-xl bg-success/10 p-4 font-medium text-success">Bez chyby, skvělé! 🎉</p>;
  return (
    <ol className="space-y-3">
      {mistakes.map(({ card, given }, i) => (
        <li key={`${card.id}-${i}`} className={`${cardClass} p-4`}>
          <Markdown className="font-semibold">{cardFront(card)}</Markdown>
          <dl className="mt-2 grid gap-1 text-[15px] sm:grid-cols-[auto_1fr] sm:gap-x-3">
            <dt className="text-muted">Tvoje odpověď:</dt>
            <dd className="text-danger">{given.trim() ? given : '— bez odpovědi —'}</dd>
            <dt className="text-muted">Správně:</dt>
            <dd className="text-success">
              <Markdown inline>{correctAnswerText(card)}</Markdown>
            </dd>
          </dl>
          {card.explanation && (
            <div className="mt-2 rounded-lg bg-surface-2 p-2 text-sm">
              <Markdown>{card.explanation}</Markdown>
            </div>
          )}
          <ExplainButton card={card} className="mt-3" />
        </li>
      ))}
    </ol>
  );
}
