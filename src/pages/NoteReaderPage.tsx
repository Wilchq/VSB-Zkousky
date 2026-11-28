import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { BackLink } from '../components/BackLink';
import { EmptyState } from '../components/EmptyState';
import { PageFallback } from '../components/Layout';
import { Markdown } from '../components/Markdown';
import { useNotes, useSubject, useTopic } from '../db/hooks';
import { extractHeadings, headingId } from '../lib/toc';

interface TocEntry {
  id: string;
  text: string;
  level: 1 | 2 | 3;
}

/** Sleduje, která sekce je právě na obrazovce (pro zvýraznění v obsahu). */
function useActiveSection(ids: string[]): string | null {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join('|');
  useEffect(() => {
    const list = key ? key.split('|') : [];
    let frame = 0;
    const update = () => {
      frame = 0;
      let current: string | null = list[0] ?? null;
      for (const id of list) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 120) current = id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [key]);
  return active;
}

/** Režim čtení: všechny poznámky okruhu pod sebou, na širokém monitoru s obsahem vpravo. */
export default function NoteReaderPage() {
  const { subjectId, topicId } = useParams();
  const subject = useSubject(subjectId);
  const topic = useTopic(topicId);
  const notes = useNotes(topicId);

  const toc = useMemo<TocEntry[]>(
    () =>
      (notes ?? []).flatMap((note) => [
        { id: `note-${note.id}`, text: note.title, level: 1 as const },
        ...extractHeadings(note.content).map((h) => ({ id: headingId(`n-${note.id}`, h.line), text: h.text, level: h.level })),
      ]),
    [notes],
  );
  const active = useActiveSection(toc.map((t) => t.id));

  if (subject === undefined || topic === undefined || !notes) return <PageFallback />;
  if (!subject || !topic) return <EmptyState title="Okruh nenalezen" />;
  const base = `/subjects/${subject.id}/topics/${topic.id}`;

  return (
    <div className="mx-auto flex max-w-[calc(72ch+20rem)] gap-10">
      <article className="prose-width min-w-0 flex-1">
        <BackLink to={`${base}?tab=notes`} label={topic.name} />
        <p className="text-sm font-medium text-muted">{subject.name}</p>
        <h1 className="mb-6 text-3xl font-bold tracking-tight">{topic.name}</h1>
        {notes.length === 0 && <EmptyState title="Zatím tu nejsou žádné poznámky" />}
        {notes.map((note) => (
          <section key={note.id} className="mb-10">
            <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-border pb-2">
              <h2 id={`note-${note.id}`} className="scroll-mt-6 text-xl font-bold">
                {note.title}
              </h2>
              <Link
                to={`${base}/notes/${note.id}`}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-sm text-muted hover:bg-surface-2 hover:text-text"
                aria-label={`Upravit poznámku ${note.title}`}
                title="Upravit poznámku"
              >
                <Pencil size={14} aria-hidden="true" />
                Upravit
              </Link>
            </div>
            <Markdown className="text-[17px]" headingIdPrefix={`n-${note.id}`}>
              {note.content}
            </Markdown>
            {note.source && <p className="mt-3 text-sm text-muted">Zdroj: {note.source}</p>}
          </section>
        ))}
      </article>

      {toc.length > 1 && (
        <nav aria-label="Obsah poznámek" className="sticky top-8 hidden max-h-[calc(100dvh-4rem)] w-64 shrink-0 self-start overflow-y-auto xl:block">
          <p className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Obsah</p>
          <ul className="space-y-0.5 border-l border-border text-sm">
            {toc.map((t) => (
              <li key={t.id}>
                <a
                  href={`#${t.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(t.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  aria-current={active === t.id ? 'location' : undefined}
                  className={`-ml-px block border-l-2 py-1 pr-2 hover:text-text ${t.level === 1 ? 'pl-3 font-semibold' : t.level === 2 ? 'pl-5' : 'pl-8 text-[13px]'} ${
                    active === t.id ? 'border-accent text-accent' : 'border-transparent text-muted'
                  }`}
                >
                  {t.text}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
