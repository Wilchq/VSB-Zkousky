import type { AppDB } from '../db';
import { newId } from '../db';
import type { ExistingData, MergePlan, PlanCounts } from '../../lib/import/merge';
import type { Card, Note, Subject, Topic } from '../../lib/model';
import { PALETTE_KEYS, type PaletteKey } from '../../lib/palette';
import { buildCard } from './content';
import { collectImageRefs } from '../../lib/images';

/** Načte data potřebná pro sestavení plánu sloučení. */
export async function loadExistingForMerge(db: AppDB): Promise<ExistingData> {
  const [subjects, topics, cards, notes] = await Promise.all([db.subjects.toArray(), db.topics.toArray(), db.cards.toArray(), db.notes.toArray()]);
  return { subjects, topics, cards, notes };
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
  options: { color?: PaletteKey; isSample?: boolean } = {},
): Promise<ApplyResult> {
  return db.transaction('rw', [db.subjects, db.topics, db.notes, db.cards], async () => {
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

      for (const np of tp.notes) {
        if (np.action === 'unchanged') continue;
        const existing = np.existingId ? await db.notes.get(np.existingId) : undefined;
        const note: Note = {
          id: existing?.id ?? newId(),
          topicId,
          title: np.title,
          content: np.content,
          sourceKey: np.sourceKey,
          source: np.source ?? existing?.source,
          imageRefs: collectImageRefs(np.content),
          updatedAt: now,
        };
        await db.notes.put(note);
      }

      for (const cp of tp.cards) {
        if (cp.action === 'unchanged') continue;
        const existing = cp.existingId ? await db.cards.get(cp.existingId) : undefined;
        const card: Card = existing
          ? buildCard(cp.content, { ...existing, topicId, sourceKey: cp.sourceKey ?? existing.sourceKey }, now)
          : buildCard(cp.content, { id: newId(), topicId, starred: false, createdAt: now + seq++, sourceKey: cp.sourceKey }, now);
        await db.cards.put(card);
      }
    }

    return { subjectId, subjectName: plan.subject.name, totals: plan.totals };
  });
}
