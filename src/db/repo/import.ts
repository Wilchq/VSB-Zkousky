import type { AppDB } from '../db';
import { newId } from '../db';
import type { ExistingData, MergePlan, PlanCounts } from '../../lib/import/merge';
import type { Card, Note, Subject, Topic, TopicImage } from '../../lib/model';
import { deleteUnusedImages, imageTables, putImage, type PreparedImage } from './images';
import { PALETTE_KEYS, type PaletteKey } from '../../lib/palette';
import { buildCard } from './content';
import { collectImageRefs } from '../../lib/images';

/** Načte data potřebná pro sestavení plánu sloučení. */
export async function loadExistingForMerge(db: AppDB): Promise<ExistingData> {
  const [subjects, topics, cards, notes, topicImages] = await Promise.all([
    db.subjects.toArray(),
    db.topics.toArray(),
    db.cards.toArray(),
    db.notes.toArray(),
    db.topicImages.toArray(),
  ]);
  return { subjects, topics, cards, notes, topicImages };
}

/** Kolik obrázků balíčku už v databázi je (pro náhled importu). */
export async function existingImageIds(db: AppDB, ids: Iterable<string>): Promise<Set<string>> {
  const list = [...new Set(ids)];
  const found = await db.images.bulkGet(list);
  return new Set(found.filter((x) => !!x).map((x) => x!.id));
}

export interface ApplyResult {
  subjectId: string;
  subjectName: string;
  totals: PlanCounts;
}

/**
 * Zapíše plán sloučení v JEDNÉ transakci. Nic nemaže; aktualizované karty si nechají
 * id, hvězdičku, datum vytvoření, stav opakování i záznamy.
 */
export async function applyMergePlan(
  db: AppDB,
  plan: MergePlan,
  now: number,
  options: { color?: PaletteKey; isSample?: boolean; images?: ReadonlyMap<string, PreparedImage> } = {},
): Promise<ApplyResult> {
  return db.transaction('rw', [db.subjects, ...imageTables(db), db.topics], async () => {
    // Obrázky i data v jedné transakci – když cokoli selže, nezapíše se nic.
    for (const image of options.images?.values() ?? []) await putImage(db, image, now);
    const replacedRefs: string[] = [];

    let subjectId = plan.subject.existingId;
    if (!subjectId || !(await db.subjects.get(subjectId))) {
      const count = await db.subjects.count();
      const subject: Subject = {
        id: newId(),
        name: plan.subject.name,
        color: options.color ?? PALETTE_KEYS[count % PALETTE_KEYS.length],
        isSample: options.isSample ?? false,
        createdAt: now,
      };
      await db.subjects.add(subject);
      subjectId = subject.id;
    }

    const siblings = await db.topics.where('subjectId').equals(subjectId).toArray();
    let nextOrder = siblings.reduce((m, t) => Math.max(m, t.order), -1) + 1;
    let seq = 0;

    for (const tp of plan.topics) {
      let topicId = tp.existingId;
      if (!topicId || !(await db.topics.get(topicId))) {
        const topic: Topic = { id: newId(), subjectId, name: tp.name, order: nextOrder++ };
        await db.topics.add(topic);
        topicId = topic.id;
      }

      const gallery = await db.topicImages.where('topicId').equals(topicId).toArray();
      let nextGalleryOrder = gallery.reduce((m, g) => Math.max(m, g.order), -1) + 1;
      for (const gp of tp.gallery) {
        if (gp.action === 'unchanged') continue;
        const existing = gp.existingId ? await db.topicImages.get(gp.existingId) : undefined;
        if (existing && existing.imageId !== gp.imageId) replacedRefs.push(existing.imageId);
        const item: TopicImage = {
          id: existing?.id ?? newId(),
          topicId,
          imageId: gp.imageId,
          caption: gp.caption,
          source: gp.source,
          order: existing?.order ?? nextGalleryOrder++,
          sourceKey: gp.sourceKey,
        };
        await db.topicImages.put(item);
      }

      for (const np of tp.notes) {
        if (np.action === 'unchanged') continue;
        const existing = np.existingId ? await db.notes.get(np.existingId) : undefined;
        if (existing) replacedRefs.push(...(existing.imageRefs ?? []));
        const note: Note = {
          id: existing?.id ?? newId(),
          topicId,
          title: np.title,
          content: np.content,
          sourceKey: np.sourceKey,
          source: np.source,
          imageRefs: collectImageRefs(np.content),
          updatedAt: now,
        };
        await db.notes.put(note);
      }

      for (const cp of tp.cards) {
        if (cp.action === 'unchanged') continue;
        const existing = cp.existingId ? await db.cards.get(cp.existingId) : undefined;
        if (existing) replacedRefs.push(...(existing.imageRefs ?? []));
        const card: Card = existing
          ? buildCard(cp.content, { ...existing, topicId, sourceKey: cp.sourceKey ?? existing.sourceKey }, now)
          : buildCard(cp.content, { id: newId(), topicId, starred: false, createdAt: now + seq++, sourceKey: cp.sourceKey }, now);
        await db.cards.put(card);
      }
    }

    // Obrázky, které po aktualizaci už nic nepoužívá (např. změněný obrázek pod stejnou cestou).
    await deleteUnusedImages(db, replacedRefs);
    return { subjectId, subjectName: plan.subject.name, totals: plan.totals };
  });
}
