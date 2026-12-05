import { cardFront } from '../../lib/cloze';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDown, ArrowUp, ImagePlus, Pencil, Trash2 } from 'lucide-react';
import { db } from '../../db/db';
import { addTopicImage, moveTopicImage, removeTopicImage, updateTopicImage } from '../../db/repo/images';
import { markdownImages, parseImageUrl } from '../../lib/images';
import type { TopicImage } from '../../lib/model';
import { confirmDialog } from '../../store/dialog';
import { promptDialog } from '../../store/prompt';
import { toast } from '../../store/toast';
import { openImageViewer, type ViewerItem } from '../../store/viewer';
import { EmptyState } from '../EmptyState';
import { buttonClass, cardClass } from '../styles';
import { captionFromFileName, imageFilesFrom, storeImageFiles } from './imageActions';
import { StoredImage } from './StoredImage';
import { SourceText } from '../SourceText';

interface GalleryEntry {
  imageId: string;
  caption: string;
  source?: string;
  /** Položka galerie (lze upravit); obrázky jen z poznámek ji nemají. */
  item?: TopicImage;
  fromNote?: string;
}

interface Usage {
  notes: { id: string; title: string; topicId: string }[];
  cards: { id: string; question: string; topicId: string }[];
}

const iconBtn = 'grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-text disabled:opacity-30';

/** Galerie okruhu: položky galerie + obrázky z poznámek (ne z karet, aby neprozrazovaly odpovědi). */
export function TopicGallery({ topicId, subjectId }: { topicId: string; subjectId: string }) {
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  const data = useLiveQuery(async () => {
    const items = (await db.topicImages.where('topicId').equals(topicId).toArray()).sort((a, b) => a.order - b.order);
    const notes = await db.notes.where('topicId').equals(topicId).toArray();
    const inGallery = new Set(items.map((i) => i.imageId));
    const entries: GalleryEntry[] = items.map((item) => ({ imageId: item.imageId, caption: item.caption, source: item.source, item }));
    for (const note of notes) {
      for (const img of markdownImages(note.content)) {
        const id = parseImageUrl(img.target);
        if (!id || inGallery.has(id)) continue;
        inGallery.add(id);
        entries.push({ imageId: id, caption: img.alt, source: note.source, fromNote: note.title });
      }
    }
    const usage = new Map<string, Usage>();
    for (const e of entries) {
      const [n, c] = await Promise.all([db.notes.where('imageRefs').equals(e.imageId).toArray(), db.cards.where('imageRefs').equals(e.imageId).toArray()]);
      usage.set(e.imageId, {
        notes: n.map((x) => ({ id: x.id, title: x.title, topicId: x.topicId })),
        cards: c.map((x) => ({ id: x.id, question: cardFront(x), topicId: x.topicId })),
      });
    }
    const topics = new Map((await db.topics.toArray()).map((t) => [t.id, t.subjectId]));
    return { entries, usage, topics };
  }, [topicId]);

  async function addFiles(files: File[]) {
    if (files.length === 0) return;
    setBusy(true);
    try {
      const stored = await storeImageFiles(files);
      for (const s of stored) {
        const answer = await promptDialog({
          title: 'Přidat do galerie',
          fields: [
            { key: 'caption', label: 'Popis (co je na obrázku)', initial: captionFromFileName(s.fileName), required: true },
            { key: 'source', label: 'Zdroj (nepovinné)', hint: 'Např. „Přednáška 3, str. 12“' },
          ],
          submitLabel: 'Přidat',
        });
        if (answer) await addTopicImage(db, { topicId, imageId: s.imageId, caption: answer.caption, source: answer.source });
      }
    } finally {
      setBusy(false);
    }
  }

  async function edit(item: TopicImage) {
    const answer = await promptDialog({
      title: 'Upravit obrázek v galerii',
      fields: [
        { key: 'caption', label: 'Popis', initial: item.caption, required: true },
        { key: 'source', label: 'Zdroj (nepovinné)', initial: item.source ?? '' },
      ],
    });
    if (answer) await updateTopicImage(db, item.id, { caption: answer.caption, source: answer.source });
  }

  async function remove(item: TopicImage) {
    const ok = await confirmDialog({
      title: 'Odebrat obrázek z galerie?',
      message: 'Pokud obrázek nepoužívá žádná poznámka ani karta, smaže se úplně.',
      confirmLabel: 'Odebrat',
      danger: true,
    });
    if (!ok) return;
    await removeTopicImage(db, item.id);
    toast('Obrázek byl odebrán z galerie.', 'success');
  }

  if (!data) return null;
  const { entries, usage, topics } = data;
  const viewerItems: ViewerItem[] = entries.map((e) => ({ imageId: e.imageId, caption: e.caption, source: e.source }));
  const linkFor = (tId: string) => `/subjects/${topics.get(tId) ?? subjectId}/topics/${tId}`;
  const galleryCount = entries.filter((e) => e.item).length;

  return (
    <div
      onDragOver={(e) => {
        if ([...e.dataTransfer.types].includes('Files')) {
          e.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void addFiles(imageFilesFrom(e.dataTransfer));
      }}
      className={dragging ? 'rounded-2xl outline-2 outline-dashed outline-accent' : ''}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">Přetáhni obrázky sem, nebo je vyber. Obrázky z karet se tu nezobrazují, aby neprozradily odpovědi.</p>
        <input
          id={`gallery-add-${topicId}`}
          type="file"
          multiple
          accept="image/webp,image/png,image/jpeg,image/svg+xml"
          className="sr-only"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = '';
            void addFiles(files);
          }}
        />
        <label htmlFor={`gallery-add-${topicId}`} className={buttonClass('primary', 'sm', 'cursor-pointer')} aria-busy={busy}>
          <ImagePlus size={16} aria-hidden="true" />
          {busy ? 'Zpracovávám…' : 'Přidat obrázky'}
        </label>
      </div>

      {entries.length === 0 ? (
        <EmptyState title="Zatím tu nejsou žádné obrázky">Importuj balíček nebo je přidej ručně.</EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {entries.map((e, i) => {
            const u = usage.get(e.imageId);
            const galleryIndex = e.item ? entries.slice(0, i).filter((x) => x.item).length : -1;
            return (
              <li key={e.imageId} className={`${cardClass} flex flex-col overflow-hidden`}>
                <div className="flex h-48 items-center justify-center bg-surface-2/60 p-2">
                  <StoredImage
                    imageId={e.imageId}
                    alt={e.caption}
                    variant="thumb"
                    maxHeight="11rem"
                    onOpen={(el) => openImageViewer(viewerItems, i, el)}
                  />
                </div>
                <div className="flex flex-1 flex-col gap-1 p-3 text-sm">
                  <p className="font-medium">{e.caption || <span className="text-muted">Bez popisu</span>}</p>
                  {e.source && <p className="text-xs text-muted">Zdroj: <SourceText source={e.source} /></p>}
                  {e.fromNote && <p className="text-xs text-muted">Z poznámky „{e.fromNote}“ (není v galerii)</p>}
                  {u && u.notes.length + u.cards.length > 0 && (
                    <p className="text-xs text-muted">
                      Použito v:{' '}
                      {[
                        ...u.notes.map((n) => (
                          <Link key={`n${n.id}`} to={`${linkFor(n.topicId)}/notes/${n.id}`} className="text-accent underline">
                            poznámka {n.title}
                          </Link>
                        )),
                        ...u.cards.map((c, k) => (
                          <Link key={`c${c.id}`} to={`${linkFor(c.topicId)}/cards/${c.id}`} className="text-accent underline">
                            karta {k + 1}
                          </Link>
                        )),
                      ].flatMap((el, k) => (k === 0 ? [el] : [<span key={`s${k}`}>, </span>, el]))}
                    </p>
                  )}
                  {e.item && (
                    <div className="mt-auto flex justify-end gap-1 pt-2">
                      <button type="button" className={iconBtn} title="Posunout dříve" aria-label={`Posunout obrázek ${e.caption} dříve`} disabled={galleryIndex === 0} onClick={() => void moveTopicImage(db, e.item!.id, -1)}>
                        <ArrowUp size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={iconBtn}
                        title="Posunout později"
                        aria-label={`Posunout obrázek ${e.caption} později`}
                        disabled={galleryIndex === galleryCount - 1}
                        onClick={() => void moveTopicImage(db, e.item!.id, 1)}
                      >
                        <ArrowDown size={16} aria-hidden="true" />
                      </button>
                      <button type="button" className={iconBtn} title="Upravit popis a zdroj" aria-label={`Upravit obrázek ${e.caption}`} onClick={() => void edit(e.item!)}>
                        <Pencil size={16} aria-hidden="true" />
                      </button>
                      <button type="button" className={iconBtn} title="Odebrat z galerie" aria-label={`Odebrat obrázek ${e.caption}`} onClick={() => void remove(e.item!)}>
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
