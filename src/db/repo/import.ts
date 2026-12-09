import type { AppDB } from '../db';
import { newId } from '../db';
import type { ExistingData, MergePlan, PlanCounts } from '../../lib/import/merge';
import type { Card, Lesson, MapEdge, MapNode, Note, Subject, SubjectKind, Topic, TopicImage } from '../../lib/model';
import type { MapPlanCounts } from '../../lib/map/importPlan';
import { mapRefIndex } from '../../lib/map/refs';
import { normalizeName } from '../../lib/normalize';
import { deleteUnusedImages, imageTables, putImage, type PreparedImage } from './images';
import { PALETTE_KEYS, type PaletteKey } from '../../lib/palette';
import { buildCard } from './content';
import { collectImageRefs, collectLessonImageRefs } from '../../lib/images';

/** Načte data potřebná pro sestavení plánu sloučení. */
export async function loadExistingForMerge(db: AppDB): Promise<ExistingData> {
  const [subjects, topics, cards, notes, topicImages, lessons, mapNodes, mapEdges] = await Promise.all([
    db.subjects.toArray(),
    db.topics.toArray(),
    db.cards.toArray(),
    db.notes.toArray(),
    db.topicImages.toArray(),
    db.lessons.toArray(),
    db.mapNodes.where('sourceKey').above('').toArray(),
    db.mapEdges.where('sourceKey').above('').toArray(),
  ]);
  return { subjects, topics, cards, notes, topicImages, lessons, mapNodes, mapEdges };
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
  subjectKind: SubjectKind;
  totals: PlanCounts;
  /** Počty uzlů a vazeb mapy (verze 5). */
  map?: MapPlanCounts;
}

/**
 * Zapíše plán sloučení v JEDNÉ transakci. Nic nemaže; aktualizované karty si nechají
 * id, hvězdičku, datum vytvoření, stav opakování i záznamy; aktualizované lekce pořadí,
 * postup čtení i odpovědi z bloků. Plán s chybami (kruh v předpokladech) se nezapíše.
 */
export async function applyMergePlan(
  db: AppDB,
  plan: MergePlan,
  now: number,
  options: { color?: PaletteKey; isSample?: boolean; images?: ReadonlyMap<string, PreparedImage> } = {},
): Promise<ApplyResult> {
  if (plan.errors.length > 0) throw new Error(plan.errors.join(' '));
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
        kind: plan.subject.kind,
        ...(plan.course && { course: plan.course.info }),
        color: options.color ?? PALETTE_KEYS[count % PALETTE_KEYS.length],
        isSample: options.isSample ?? false,
        createdAt: now,
        ...(plan.style && { style: plan.style.value }),
      };
      await db.subjects.add(subject);
      subjectId = subject.id;
    } else {
      const current = await db.subjects.get(subjectId);
      // Kurz a předmět se nemíchají (plán s kolizí má chybu, tohle je pojistka).
      if (current && current.kind !== plan.subject.kind) throw new Error(`„${current.name}“ je jiného druhu než importovaný soubor.`);
      if (current && plan.style?.apply && !current.style) await db.subjects.update(subjectId, { style: plan.style.value });
      if (current && plan.course?.changed) await db.subjects.update(subjectId, { course: plan.course.info });
    }

    // Id lekcí: uložené lekce předmětu podle id ze souboru + nové lekce z plánu.
    const subjectLessons = await db.lessons.where('subjectId').equals(subjectId).toArray();
    const lessonIdByKey = new Map(subjectLessons.filter((l) => l.sourceKey).map((l) => [l.sourceKey as string, l.id]));
    const planLessonIds = new Map<string, string>();
    for (const tp of plan.topics) {
      for (const lp of tp.lessons) {
        const id = lp.existingId && subjectLessons.some((l) => l.id === lp.existingId) ? lp.existingId : newId();
        planLessonIds.set(lp.sourceKey, id);
        lessonIdByKey.set(lp.sourceKey, id);
      }
    }
    const resolveKeys = (keys: readonly string[]) => keys.map((k) => lessonIdByKey.get(k)).filter((id): id is string => !!id);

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
        // Původní znění se při změně obsahu uloží (přepínač „Původní znění“), nic se neztratí.
        if (existing && existing.content !== np.content) {
          note.previousContent = existing.content;
          note.previousAt = now;
        } else if (existing?.previousContent !== undefined) {
          note.previousContent = existing.previousContent;
          note.previousAt = existing.previousAt;
        }
        if (note.previousContent) note.imageRefs = collectImageRefs(np.content, note.previousContent);
        await db.notes.put(note);
      }

      const topicLessons = subjectLessons.filter((l) => l.topicId === topicId);
      let nextLessonOrder = topicLessons.reduce((m, l) => Math.max(m, l.order), -1) + 1;
      for (const lp of tp.lessons) {
        if (lp.action === 'unchanged') continue;
        const id = planLessonIds.get(lp.sourceKey) as string;
        const existing = subjectLessons.find((l) => l.id === id);
        if (existing) replacedRefs.push(...existing.imageRefs);
        const lesson: Lesson = {
          ...lp.content,
          id,
          subjectId,
          topicId,
          // Pořadí uložené lekce zůstane (i ručně změněné); nová jde na konec okruhu.
          order: existing && existing.topicId === topicId ? existing.order : nextLessonOrder++,
          prerequisites: [...new Set([...resolveKeys(lp.prerequisiteKeys), ...lp.keptPrerequisites])].filter((x) => x !== id),
          followUps: [...new Set([...resolveKeys(lp.followUpKeys), ...lp.keptFollowUps])].filter((x) => x !== id),
          sourceKey: lp.sourceKey,
          imageRefs: collectLessonImageRefs(lp.content),
          createdAt: existing?.createdAt ?? now + seq++,
          updatedAt: now,
        };
        await db.lessons.put(lesson);
      }

      for (const cp of tp.cards) {
        if (cp.action === 'unchanged') continue;
        const existing = cp.existingId ? await db.cards.get(cp.existingId) : undefined;
        if (existing) replacedRefs.push(...(existing.imageRefs ?? []));
        const lessonId = cp.lessonLink ? lessonIdByKey.get(cp.lessonLink.key) : undefined;
        const link = lessonId ? { lessonId, lessonPageId: cp.lessonLink?.pageId } : { lessonId: existing?.lessonId, lessonPageId: existing?.lessonPageId };
        const card: Card = existing
          ? buildCard(cp.content, { ...existing, ...link, topicId, sourceKey: cp.sourceKey ?? existing.sourceKey }, now)
          : buildCard(cp.content, { id: newId(), topicId, starred: false, createdAt: now + seq++, sourceKey: cp.sourceKey, ...link }, now);
        await db.cards.put(card);
      }
    }

    // Mapa (verze 5): odkazy z osnovy se dohledají až teď, kdy je obsah souboru zapsaný.
    // Ruční uzly a vazby se nemění, pozice uzlů zůstanou, nic se nemaže.
    if (plan.map) {
      const topics = await db.topics.where('subjectId').equals(subjectId).toArray();
      const lessons = await db.lessons.where('subjectId').equals(subjectId).toArray();
      const notes = await db.notes.where('topicId').anyOf(topics.map((t) => t.id)).toArray();
      const subjectRow = (await db.subjects.get(subjectId)) as Subject;
      const refs = mapRefIndex({ subject: subjectRow, topics, lessons, notes });
      const topicByName = new Map(topics.map((t) => [normalizeName(t.name), t.id]));
      const nodeIdByFile = new Map<string, string>();
      for (const np of plan.map.nodes) {
        const existing = np.existingId ? await db.mapNodes.get(np.existingId) : undefined;
        const id = existing?.id ?? newId();
        nodeIdByFile.set(np.fileId, id);
        if (np.action === 'unchanged' && existing) continue;
        const topicId = np.group ? (np.group.startsWith('okruh:') ? refs.get(np.group)?.topicId : topicByName.get(normalizeName(np.group))) : undefined;
        const link = np.link ? refs.get(np.link)?.link : undefined;
        const node: MapNode = {
          id,
          subjectId,
          origin: 'import',
          sourceKey: np.fileId,
          title: np.title,
          ...(np.description && { description: np.description }),
          ...(topicId && { topicId }),
          ...(link && { link, linkId: link.kind === 'lesson' ? link.lessonId : link.noteId }),
          ...(existing?.x !== undefined && existing.y !== undefined && { x: existing.x, y: existing.y }),
          updatedAt: now,
        };
        await db.mapNodes.put(node);
      }
      const end = (value: string) => nodeIdByFile.get(value) ?? refs.get(value)?.nodeId;
      for (const ep of plan.map.edges) {
        if (ep.action === 'unchanged') continue;
        const from = end(ep.from);
        const to = end(ep.to);
        if (!from || !to || from === to) continue;
        const existing = ep.existingId ? await db.mapEdges.get(ep.existingId) : undefined;
        const edge: MapEdge = {
          id: existing?.id ?? newId(),
          subjectId,
          origin: 'import',
          sourceKey: ep.sourceKey,
          from,
          to,
          type: ep.type,
          ...(ep.label && { label: ep.label }),
          updatedAt: now,
        };
        await db.mapEdges.put(edge);
      }
    }

    // Obrázky, které po aktualizaci už nic nepoužívá (např. změněný obrázek pod stejnou cestou).
    await deleteUnusedImages(db, replacedRefs);
    return { subjectId, subjectName: plan.subject.name, subjectKind: plan.subject.kind, totals: plan.totals, ...(plan.map && { map: plan.map.counts }) };
  });
}
