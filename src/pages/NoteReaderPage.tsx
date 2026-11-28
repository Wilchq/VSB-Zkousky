import { Link, useParams } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { BackLink } from '../components/BackLink';
import { EmptyState } from '../components/EmptyState';
import { PageFallback } from '../components/Layout';
import { Markdown } from '../components/Markdown';
import { useNotes, useSubject, useTopic } from '../db/hooks';

/** Režim čtení: všechny poznámky okruhu pod sebou. */
export default function NoteReaderPage() {
  const { subjectId, topicId } = useParams();
  const subject = useSubject(subjectId);
  const topic = useTopic(topicId);
  const notes = useNotes(topicId);

  if (subject === undefined || topic === undefined || !notes) return <PageFallback />;
  if (!subject || !topic) return <EmptyState title="Okruh nenalezen" />;
  const base = `/subjects/${subject.id}/topics/${topic.id}`;

  return (
    <article className="prose-width mx-auto">
      <BackLink to={`${base}?tab=notes`} label={topic.name} />
      <p className="text-sm font-medium text-muted">{subject.name}</p>
      <h1 className="mb-6 text-3xl font-bold tracking-tight">{topic.name}</h1>
      {notes.length === 0 && <EmptyState title="Zatím tu nejsou žádné poznámky" />}
      {notes.map((note) => (
        <section key={note.id} className="mb-10">
          <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-border pb-2">
            <h2 className="text-xl font-bold">{note.title}</h2>
            <Link
              to={`${base}/notes/${note.id}`}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-sm text-muted hover:bg-surface-2"
              aria-label={`Upravit poznámku ${note.title}`}
            >
              <Pencil size={14} aria-hidden="true" />
              Upravit
            </Link>
          </div>
          <Markdown className="text-[17px]">{note.content}</Markdown>
        </section>
      ))}
    </article>
  );
}
