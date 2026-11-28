import type { ItemAction, MergePlan, PlanCounts } from '../lib/import/merge';
import { CARD_TYPE_LABELS } from '../lib/model';
import { plural, WORDS } from '../lib/plural';
import { Markdown } from './Markdown';
import { cardClass } from './styles';

const ACTION_LABEL: Record<ItemAction, string> = { new: 'nová', update: 'aktualizace', unchanged: 'beze změny' };
const ACTION_STYLE: Record<ItemAction, string> = {
  new: 'bg-accent-soft text-accent',
  update: 'bg-warning/15 text-warning',
  unchanged: 'bg-surface-2 text-muted',
};

function CountsLine({ counts }: { counts: PlanCounts }) {
  const parts = [
    `nové karty ${counts.newCards}`,
    `aktualizované ${counts.updatedCards}`,
    `beze změny ${counts.unchangedCards}`,
  ];
  if (counts.newNotes + counts.updatedNotes + counts.unchangedNotes > 0) {
    parts.push(`nové poznámky ${counts.newNotes}`, `aktualizované poznámky ${counts.updatedNotes}`);
  }
  return <p className="text-sm text-muted">{parts.join(' · ')}</p>;
}

export function ImportPreview({ plan }: { plan: MergePlan }) {
  const t = plan.totals;
  return (
    <div className="space-y-3">
      <div className={`${cardClass} p-4`}>
        <p className="text-sm text-muted">Předmět</p>
        <p className="text-lg font-bold">
          {plan.subject.name}{' '}
          <span className={`ml-1 rounded-full px-2 py-0.5 align-middle text-xs font-semibold ${plan.subject.existingId ? 'bg-surface-2 text-muted' : 'bg-accent-soft text-accent'}`}>
            {plan.subject.existingId ? 'existující' : 'nový'}
          </span>
        </p>
        <p className="mt-2 font-medium">
          Karty: nové {t.newCards} · aktualizované {t.updatedCards} · beze změny {t.unchangedCards}
        </p>
        {t.newNotes + t.updatedNotes + t.unchangedNotes > 0 && (
          <p className="font-medium">
            Poznámky: nové {t.newNotes} · aktualizované {t.updatedNotes} · beze změny {t.unchangedNotes}
          </p>
        )}
        <p className="mt-1 text-sm text-muted">Celkem {plural(t.newCards + t.updatedCards + t.unchangedCards, WORDS.card)} v souboru. Import nic nemaže.</p>
      </div>

      {plan.topics.map((topic, i) => (
        <details key={i} className={`${cardClass} group`}>
          <summary className="flex cursor-pointer list-none items-start justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
            <div className="min-w-0">
              <p className="font-semibold">
                {topic.name}{' '}
                <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-semibold ${topic.existingId ? 'bg-surface-2 text-muted' : 'bg-accent-soft text-accent'}`}>
                  {topic.existingId ? 'existující okruh' : 'nový okruh'}
                </span>
              </p>
              <CountsLine counts={topic.counts} />
            </div>
            <span className="shrink-0 text-sm font-medium text-accent group-open:hidden">Zobrazit karty</span>
            <span className="hidden shrink-0 text-sm font-medium text-accent group-open:inline">Skrýt</span>
          </summary>
          <ul className="divide-y divide-border border-t border-border">
            {topic.notes.map((n, j) => (
              <li key={`n${j}`} className="flex items-start gap-2 px-4 py-2 text-sm">
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${ACTION_STYLE[n.action]}`}>{ACTION_LABEL[n.action]}</span>
                <span className="text-muted">Poznámka:</span> <span className="font-medium">{n.title}</span>
              </li>
            ))}
            {topic.cards.map((c, j) => (
              <li key={`c${j}`} className="flex items-start gap-2 px-4 py-2 text-sm">
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${ACTION_STYLE[c.action]}`}>{ACTION_LABEL[c.action]}</span>
                <span className="min-w-0 flex-1">
                  <Markdown inline>{c.content.question}</Markdown>
                  <span className="ml-1 text-xs text-muted">({CARD_TYPE_LABELS[c.content.type]})</span>
                </span>
              </li>
            ))}
            {topic.cards.length + topic.notes.length === 0 && <li className="px-4 py-2 text-sm text-muted">Okruh je bez karet a poznámek.</li>}
          </ul>
        </details>
      ))}
    </div>
  );
}

export function MessageList({ title, items, tone }: { title: string; items: string[]; tone: 'error' | 'warning' }) {
  if (items.length === 0) return null;
  const color = tone === 'error' ? 'border-danger text-danger' : 'border-warning text-warning';
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl border p-4 ${color}`}>
      <p className="mb-2 font-semibold">
        {title} ({items.length})
      </p>
      <ul className="max-h-80 list-disc space-y-1 overflow-y-auto pl-5 text-sm text-text">
        {items.map((m, i) => (
          <li key={i}>{m}</li>
        ))}
      </ul>
    </div>
  );
}
