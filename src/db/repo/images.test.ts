import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDB } from '../db';
import { imageUrl } from '../../lib/images';
import type { ProcessedImage } from '../../lib/imageProcessing';
import { createCard, createSubject, createTopic, deleteCard, deleteNote, deleteTopic, saveNote, updateCard } from './content';
import { addTopicImage, cleanUpUnusedImages, findUnusedImages, removeTopicImage, saveImage } from './images';

let db: AppDB;
let n = 0;
beforeEach(() => {
  db = createDb(`images-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});

const img = (byte: number): ProcessedImage => ({
  data: new Uint8Array([byte, byte, byte]).buffer,
  mime: 'image/png',
  width: 10,
  height: 5,
  thumb: new Uint8Array([byte]).buffer,
});

async function seed() {
  const s = await createSubject(db, { name: 'Bio', color: 'green' }, 0);
  const t = await createTopic(db, s.id, 'A');
  const a = await saveImage(db, img(1), 0);
  const b = await saveImage(db, img(2), 0);
  return { s, t, a, b };
}

describe('obrázky v databázi', () => {
  it('deduplikace podle hash', async () => {
    const a1 = await saveImage(db, img(1), 0);
    const a2 = await saveImage(db, img(1), 5);
    expect(a1).toBe(a2);
    expect(a1).toMatch(/^[0-9a-f]{64}$/);
    expect(await db.images.count()).toBe(1);
    expect(await db.imageBlobs.count()).toBe(1);
  });

  it('imageRefs se počítají při uložení karty a poznámky', async () => {
    const { t, a, b } = await seed();
    const card = await createCard(db, t.id, { type: 'flashcard', question: `![x](${imageUrl(b)})`, answer: 'A', tags: [], image: { imageId: a, alt: 'Obrázek' } }, 0);
    expect(card.imageRefs).toEqual([a, b]);
    const noteId = await saveNote(db, { topicId: t.id, title: 'N', content: `![y](${imageUrl(a)})` }, 0);
    expect((await db.notes.get(noteId))?.imageRefs).toEqual([a]);
  });

  it('úklid smaže jen obrázky, na které nic neodkazuje', async () => {
    const { t, a, b } = await seed();
    const card = await createCard(db, t.id, { type: 'flashcard', question: 'Q', answer: 'A', tags: [], image: { imageId: a, alt: 'x' } }, 0);
    const noteId = await saveNote(db, { topicId: t.id, title: 'N', content: `![a](${imageUrl(a)}) ![b](${imageUrl(b)})` }, 0);

    await deleteCard(db, card.id);
    expect(await db.images.get(a)).toBeDefined(); // pořád v poznámce

    await saveNote(db, { id: noteId, topicId: t.id, title: 'N', content: `![a](${imageUrl(a)})` }, 1);
    expect(await db.images.get(b)).toBeUndefined(); // úprava poznámky odebrala jediný odkaz
    expect(await db.imageBlobs.get(b)).toBeUndefined();

    await deleteNote(db, noteId);
    expect(await db.images.count()).toBe(0);
  });

  it('galerie drží obrázek; odebrání z galerie a smazání okruhu uklidí', async () => {
    const { t, a, b } = await seed();
    const item = await addTopicImage(db, { topicId: t.id, imageId: a, caption: 'Schéma' });
    await addTopicImage(db, { topicId: t.id, imageId: b, caption: 'Druhý' });
    expect((await findUnusedImages(db)).length).toBe(0);
    await removeTopicImage(db, item.id);
    expect(await db.images.get(a)).toBeUndefined();
    await deleteTopic(db, t.id);
    expect(await db.images.count()).toBe(0);
    expect(await db.topicImages.count()).toBe(0);
  });

  it('úprava karty bez obrázku a ruční úklid', async () => {
    const { t, a, b } = await seed();
    const card = await createCard(db, t.id, { type: 'flashcard', question: 'Q', answer: 'A', tags: [], image: { imageId: a, alt: 'x' } }, 0);
    await updateCard(db, card.id, { type: 'flashcard', question: 'Q', answer: 'A', tags: [] }, 1);
    expect(await db.images.get(a)).toBeUndefined();
    expect(await cleanUpUnusedImages(db)).toBe(1); // b nebyl nikde použit
    expect(await db.images.get(b)).toBeUndefined();
  });
});
