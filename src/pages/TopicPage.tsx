import { cardFront } from '../lib/cloze';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BookOpen, BookOpenText, ChevronRight, FilePlus2, ListPlus, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { BackLink } from '../components/BackLink';
import { BulkAddDialog } from '../components/BulkAddDialog';
import { TopicGallery } from '../components/images/TopicGallery';
import { TopicLessons } from '../components/book/TopicLessons';
import { ReleaseCardsButton } from '../components/book/ReleaseCardsButton';
import { lessonUrl } from '../components/book/links';
import { CardStatusBadge } from '../components/CardStatusBadge';
import { EmptyState } from '../components/EmptyState';
import { PageFallback } from '../components/Layout';
import { Markdown } from '../components/Markdown';
import { TextPromptDialog } from '../components/TextPromptDialog';
import { buttonClass, cardClass } from '../components/styles';
import { db } from '../db/db';
import { countTopicContent, deleteTopic, renameTopic } from '../db/repo/content';
import { useCards, useNotes, useReviewStates, useSubject, useSubjectBook, useTopic } from '../db/hooks';
import { cardStatus } from '../lib/cardStatus';
import { CARD_TYPE_LABELS } from '../lib/model';
import { subjectColorStyle } from '../lib/palette';
import { plural, WORDS } from '../lib/plural';
import { confirmDialog } from '../store/dialog';
import { toast } from '../store/toast';

type Tab = 'lessons' | 'notes' | 'cards' | 'images';

const iconBtn = 'grid size-11 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-text';

export default function TopicPage() {
  const { subjectId, topicId } = useParams();
  const subject = useSubject(subjectId);
  const topic = useTopic(topicId);
  const cards = useCards(topicId);
  const notes = useNotes(topicId);
  const states = useReviewStates(cards?.map((c) => c.id));
  const [params, setParams] = useSearchParams();
  const tabParam = params.get('tab');
  const book = useSubjectBook(subjectId);
  const lessons = book?.entries.filter((e) => e.lesson.topicId === topicId) ?? [];
  const tab: Tab = tabParam === 'cards' || tabParam === 'images' || (tabParam === 'lessons' && lessons.length > 0) ? tabParam : 'notes';
  const navigate = useNavigate();
  const [renaming, setRenaming] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);

  if (subject === undefined || topic === undefined || !cards || !notes) return <PageFallback />;
  if (!subject || !topic) {
    return (
      <EmptyState title="Okruh nenalezen">
        <Link to="/subjects" className="font-semibold text-accent underline">
          Zpět na předměty
        </Link>
      </EmptyState>
    );
  }

  const base = `/subjects/${subject.id}/topics/${topic.id}`;
  const currentTopic = topic;
  // Lekce, na které jsou karty okruhu navázané (i z jiných okruhů předmětu).
  const lessonEntries = new Map(book?.entries.map((e) => [e.lesson.id, e]) ?? []);
  const cardLessons = [...new Set(cards.map((c) => c.lessonId).filter((id) => id !== undefined))]
    .map((id) => lessonEntries.get(id))
    .filter((e) => !!e);
  const heldLessons = cardLessons.filter((e) => e.progress?.cardsReleasedAt === undefined);

  async function onDelete() {
    const c = await countTopicContent(db, currentTopic.id);
    const ok = await confirmDialog({
      title: `Smazat okruh ${currentTopic.name} a ${plural(c.cards, WORDS.card)}?`,
      message: `Smaže se také ${plural(c.notes, WORDS.note)}${c.lessons ? `, ${plural(c.lessons, WORDS.lesson)} i s postupem čtení` : ''} a postup učení těchto karet.`,
      confirmLabel: 'Smazat okruh',
      danger: true,
    });
    if (!ok) return;
    await deleteTopic(db, currentTopic.id);
    toast(`Okruh „${currentTopic.name}“ byl smazán.`, 'success');
    navigate(`/subjects/${currentTopic.subjectId}`);
  }
  const tabs: { id: Tab; label: string; count?: number }[] = [
    ...(lessons.length > 0 ? [{ id: 'lessons' as const, label: 'Lekce', count: lessons.length }] : []),
    { id: 'notes', label: 'Poznámky', count: notes.length },
    { id: 'cards', label: 'Karty', count: cards.length },
    { id: 'images', label: 'Obrázky' },
  ];

  return (
    <div className="subject-color" style={subjectColorStyle(subject.color)}>
      <BackLink to={`/subjects/${subject.id}`} label={subject.name} />
      <div className="mb-4 flex items-start justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{topic.name}</h1>
        <div className="flex shrink-0 gap-1">
          <button type="button" className={iconBtn} aria-label="Přejmenovat okruh" title="Přejmenovat okruh" onClick={() => setRenaming(true)}>
            <Pencil size={20} aria-hidden="true" />
          </button>
          <button type="button" className={iconBtn} aria-label="Smazat okruh" title="Smazat okruh" onClick={() => void onDelete()}>
            <Trash2 size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div role="tablist" aria-label="Obsah okruhu" className="mb-4 flex gap-1 rounded-xl bg-surface-2 p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => setParams(t.id === 'notes' ? {} : { tab: t.id }, { replace: true })}
            className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${tab === t.id ? 'bg-surface text-text shadow-sm' : 'text-muted hover:text-text'}`}
          >
            {t.label}
            {t.count !== undefined && ` (${t.count})`}
          </button>
        ))}
      </div>

      {tab === 'lessons' && (
        <section role="tabpanel" id="panel-lessons" aria-labelledby="tab-lessons">
          <TopicLessons entries={lessons} subjectId={subject.id} />
        </section>
      )}
      {tab === 'images' && (
        <section role="tabpanel" id="panel-images" aria-labelledby="tab-images">
          <TopicGallery topicId={topic.id} subjectId={subject.id} />
        </section>
      )}
      {tab === 'cards' && (
        <section role="tabpanel" id="panel-cards" aria-labelledby="tab-cards">
          <div className="mb-3 flex flex-wrap justify-end gap-2">
            <button type="button" className={buttonClass('secondary', 'sm')} onClick={() => setBulkOpen(true)}>
              <ListPlus size={16} aria-hidden="true" />
              Hromadně přidat
            </button>
            <Link to={`${base}/cards/new`} className={buttonClass('primary', 'sm')}>
              <Plus size={16} aria-hidden="true" />
              Přidat kartu
            </Link>
          </div>
          {heldLessons.length > 0 && (
            <ul className="mb-3 space-y-2" aria-label="Karty čekající na lekci">
              {heldLessons.map((e) => {
                const count = cards.filter((c) => c.lessonId === e.lesson.id).length;
                return (
                  <li key={e.lesson.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/40 bg-warning/5 px-4 py-2.5 text-sm">
                    <span>
                      Karty lekce{' '}
                      <Link to={lessonUrl(subject.id, e.lesson.id)} className="font-semibold hover:underline">
                        {e.lesson.title}
                      </Link>{' '}
                      ({count}) se zařadí do opakování až po jejím přečtení.
                    </span>
                    <ReleaseCardsButton lesson={e.lesson} cards={count} released={false} />
                  </li>
                );
              })}
            </ul>
          )}
          {cards.length === 0 ? (
            <EmptyState title="Zatím nemáš žádné karty">Importuj je nebo přidej ručně.</EmptyState>
          ) : (
            <ul className={`${cardClass} divide-y divide-border`}>
              {cards.map((card) => (
                <li key={card.id}>
                  <Link to={`${base}/cards/${card.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2/60">
                    <div className="min-w-0 flex-1">
                      <div className="line-clamp-2">
                        <Markdown inline>{cardFront(card)}</Markdown>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                        <span>{CARD_TYPE_LABELS[card.type]}</span>
                        {states && <CardStatusBadge status={cardStatus(states.get(card.id))} />}
                        {card.starred && <Star size={14} className="fill-current text-warning" aria-label="Označená hvězdičkou" />}
                        {card.lessonId && lessonEntries.has(card.lessonId) && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5">
                            <BookOpen size={12} aria-hidden="true" />
                            {lessonEntries.get(card.lessonId)?.lesson.title}
                          </span>
                        )}
                        {card.lessonId && lessonEntries.get(card.lessonId)?.progress?.cardsReleasedAt === undefined && states && !states.get(card.id) && (
                          <span className="rounded-full bg-warning/15 px-2 py-0.5 text-warning">čeká na lekci</span>
                        )}
                        {card.tags.map((tag) => (
                          <span key={tag}>#{tag}</span>
                        ))}
                      </div>
                    </div>
                    <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {tab === 'notes' && (
        <section role="tabpanel" id="panel-notes" aria-labelledby="tab-notes">
          <div className="mb-3 flex flex-wrap justify-end gap-2">
            {notes.length > 0 && (
              <Link to={`${base}/read`} className={buttonClass('secondary', 'sm')}>
                <BookOpenText size={16} aria-hidden="true" />
                Číst poznámky
              </Link>
            )}
            <Link to={`${base}/notes/new`} className={buttonClass('primary', 'sm')}>
              <FilePlus2 size={16} aria-hidden="true" />
              Nová poznámka
            </Link>
          </div>
          {notes.length === 0 ? (
            <EmptyState title="Zatím tu nejsou žádné poznámky">Napiš si shrnutí v Markdownu, nebo poznámky importuj.</EmptyState>
          ) : (
            <ul className={`${cardClass} divide-y divide-border`}>
              {notes.map((note) => (
                <li key={note.id}>
                  <Link to={`${base}/notes/${note.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2/60">
                    <span className="min-w-0 flex-1 truncate font-semibold">{note.title}</span>
                    <span className="text-sm text-muted">Upravit</span>
                    <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <BulkAddDialog open={bulkOpen} onClose={() => setBulkOpen(false)} subject={subject} topic={topic} />
      <TextPromptDialog
        open={renaming}
        title="Přejmenovat okruh"
        label="Název okruhu"
        initialValue={topic.name}
        onClose={() => setRenaming(false)}
        onSubmit={async (name) => {
          await renameTopic(db, currentTopic.id, name);
        }}
      />
    </div>
  );
}
