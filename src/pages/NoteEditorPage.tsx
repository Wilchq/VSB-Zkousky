import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { BackLink } from '../components/BackLink';
import { EmptyState } from '../components/EmptyState';
import { PageFallback } from '../components/Layout';
import { Markdown } from '../components/Markdown';
import { buttonClass, cardClass, inputClass, labelClass } from '../components/styles';
import { db } from '../db/db';
import { useNote, useTopic } from '../db/hooks';
import { deleteNote, saveNote } from '../db/repo/content';
import type { Note } from '../lib/model';
import { confirmDialog } from '../store/dialog';
import { toast } from '../store/toast';

export default function NoteEditorPage() {
  const { subjectId, topicId, noteId } = useParams();
  const isNew = noteId === 'new';
  const topic = useTopic(topicId);
  const note = useNote(isNew ? undefined : noteId);

  if (topic === undefined || (!isNew && note === undefined)) return <PageFallback />;
  if (!topic || (!isNew && !note)) return <EmptyState title="Poznámka nenalezena" />;

  return <NoteEditor key={noteId} subjectId={subjectId!} topicId={topic.id} topicName={topic.name} note={note ?? undefined} />;
}

function NoteEditor({ subjectId, topicId, topicName, note }: { subjectId: string; topicId: string; topicName: string; note?: Note }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState(note?.title ?? '');
  const [content, setContent] = useState(note?.content ?? '');
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [error, setError] = useState('');
  const back = `/subjects/${subjectId}/topics/${topicId}?tab=notes`;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError('Vyplň nadpis.');
      return;
    }
    await saveNote(db, { id: note?.id, topicId, title, content }, Date.now());
    toast('Poznámka byla uložena.', 'success');
    navigate(back);
  }

  async function onDelete() {
    if (!note) return;
    const ok = await confirmDialog({ title: `Smazat poznámku ${note.title}?`, confirmLabel: 'Smazat', danger: true });
    if (!ok) return;
    await deleteNote(db, note.id);
    toast('Poznámka byla smazána.', 'success');
    navigate(back);
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="lg:-mx-4 lg:max-w-none">
      <BackLink to={back} label={topicName} />
      <h1 className="mb-4 text-2xl font-bold">{note ? 'Upravit poznámku' : 'Nová poznámka'}</h1>

      <label htmlFor="note-title" className={labelClass}>
        Nadpis
      </label>
      <input
        id="note-title"
        className={inputClass}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        aria-invalid={!!error}
        aria-describedby={error ? 'note-title-error' : undefined}
      />
      {error && (
        <p id="note-title-error" className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}

      {/* Přepínač Upravit / Náhled – jen na mobilu */}
      <div role="tablist" aria-label="Režim editoru" className="mt-4 flex gap-1 rounded-xl bg-surface-2 p-1 lg:hidden">
        {(['edit', 'preview'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${mode === m ? 'bg-surface shadow-sm' : 'text-muted'}`}
          >
            {m === 'edit' ? 'Upravit' : 'Náhled'}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className={mode === 'edit' ? '' : 'hidden lg:block'}>
          <label htmlFor="note-content" className={labelClass}>
            Obsah <span className="font-normal text-muted">(Markdown, vzorce $…$)</span>
          </label>
          <textarea
            id="note-content"
            className={`${inputClass} min-h-[50dvh] font-mono text-[15px] leading-relaxed lg:h-[calc(100dvh-19rem)] lg:resize-none`}
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        </div>
        <div className={mode === 'preview' ? '' : 'hidden lg:block'}>
          <p className={labelClass}>Náhled</p>
          <div className={`${cardClass} min-h-[50dvh] overflow-y-auto p-4 lg:h-[calc(100dvh-19rem)]`}>
            {content.trim() ? <Markdown>{content}</Markdown> : <p className="text-muted">Zatím prázdné.</p>}
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap justify-between gap-2">
        {note ? (
          <button type="button" className={buttonClass('ghost', 'md', 'text-danger')} onClick={() => void onDelete()}>
            <Trash2 size={18} aria-hidden="true" />
            Smazat
          </button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <button type="button" className={buttonClass('secondary')} onClick={() => navigate(back)}>
            Zrušit
          </button>
          <button type="submit" className={buttonClass('primary')}>
            Uložit
          </button>
        </div>
      </div>
    </form>
  );
}
