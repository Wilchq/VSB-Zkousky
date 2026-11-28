import { CARD_STATUS_LABELS, type CardStatus } from '../lib/cardStatus';

const STYLES: Record<CardStatus, string> = {
  new: 'bg-surface-2 text-muted',
  learning: 'bg-accent-soft text-accent',
  learned: 'bg-subject/15 text-subject',
};

export function CardStatusBadge({ status }: { status: CardStatus }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STYLES[status]}`}>{CARD_STATUS_LABELS[status]}</span>;
}
