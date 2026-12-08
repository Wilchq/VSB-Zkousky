import { SAMPLE_DATA } from '../../data/sample';
import { SAMPLE_CELL_SVG, SAMPLE_METAPHASE_SVG, SAMPLE_MITOCHONDRION_SVG } from '../../data/sampleImages';
import { SAMPLE_LESSONS } from '../../data/sampleLessons';
import { SAMPLE_COURSE } from '../../data/sampleCourse';
import { buildMergePlan } from '../../lib/import/merge';
import { applyMergePlan, loadExistingForMerge } from './import';
import { importCardToContents, importLessonToContent } from '../../lib/import/convert';
import { collectImageRefs, collectLessonImageRefs, imageUrl, rewriteImageTargets, svgSize } from '../../lib/images';
import { addDays } from '../../lib/studyDay';
import type { Card, Lesson, Note, Subject, Topic, TopicImage } from '../../lib/model';
import type { AppDB } from '../db';
import { newId } from '../db';
import { buildCard } from './content';
import { prepareImage, putImage, type PreparedImage } from './images';

async function svgImage(svg: string): Promise<PreparedImage> {
  const data = new TextEncoder().encode(svg).buffer as ArrayBuffer;
  const { width, height } = svgSize(svg);
  return prepareImage({ data, mime: 'image/svg+xml', width, height, thumb: data.slice(0) });
}

/**
 * Načte ukázkový předmět (zkouška = dnes + 14 dní) včetně ukázkových lekcí a tří vlastních SVG obrázků
 * s malou myšlenkovou mapou (import verze 5) a ukázkový kurz (import verze 4). Vrací id předmětu.
 */
export async function loadSampleData(db: AppDB, now: number, today: string): Promise<string> {
  const cell = await svgImage(SAMPLE_CELL_SVG);
  const metaphase = await svgImage(SAMPLE_METAPHASE_SVG);
  const mito = await svgImage(SAMPLE_MITOCHONDRION_SVG);
  const paths = new Map([
    ['obrazky/bunka.svg', imageUrl(cell.id)],
    ['obrazky/mitochondrie.svg', imageUrl(mito.id)],
  ]);
  const rewrite = (text: string) => rewriteImageTargets(text, paths);

  const subject: Subject = {
    id: newId(),
    name: SAMPLE_DATA.predmet,
    kind: 'subject',
    color: 'green',
    examDate: addDays(today, 14),
    examNote: 'Ukázková zkouška – písemný test.',
    isSample: true,
    style: 'mix',
    createdAt: now,
  };
  const topics: Topic[] = [];
  const notes: Note[] = [];
  const cards: Card[] = [];
  const gallery: TopicImage[] = [];
  const lessons: Lesson[] = [];
  // Id lekcí podle klíče ze souboru – kvůli předpokladům a vazbám karet.
  const lessonIds = new Map(Object.values(SAMPLE_LESSONS).flatMap((t) => t.lessons.map((l) => [l.id, newId()] as const)));
  const keysToIds = (keys: readonly string[] = []) => keys.map((k) => lessonIds.get(k)).filter((id): id is string => !!id);

  SAMPLE_DATA.okruhy.forEach((t, order) => {
    const topic: Topic = { id: newId(), subjectId: subject.id, name: t.nazev, order };
    topics.push(topic);
    for (const n of t.poznamky ?? []) {
      const content = rewriteImageTargets(n.obsah, paths);
      notes.push({ id: newId(), topicId: topic.id, title: n.nadpis, content, imageRefs: collectImageRefs(content), updatedAt: now });
    }
    (t.karty ?? []).forEach((c, i) => {
      // createdAt s posunem, aby se zachovalo pořadí karet z dat.
      // Doplňovačka dá kartu na každou mezeru.
      importCardToContents(c).forEach((content, k) => {
        cards.push(buildCard(content, { id: newId(), topicId: topic.id, starred: false, createdAt: now + i + k / 100 }, now));
      });
    });
    const extra = SAMPLE_LESSONS[t.nazev];
    extra?.lessons.forEach((l, i) => {
      const content = importLessonToContent(l, { rewrite });
      lessons.push({
        ...content,
        id: lessonIds.get(l.id) as string,
        subjectId: subject.id,
        topicId: topic.id,
        order: i,
        prerequisites: keysToIds(l.predpoklady),
        followUps: keysToIds(l.navaznosti),
        sourceKey: l.id,
        imageRefs: collectLessonImageRefs(content),
        createdAt: now + i,
        updatedAt: now,
      });
    });
    extra?.cards.forEach((c, i) => {
      const lessonId = c.lekce ? lessonIds.get(c.lekce) : undefined;
      for (const content of importCardToContents(c)) {
        cards.push(buildCard(content, { id: newId(), topicId: topic.id, starred: false, createdAt: now + 50 + i, ...(lessonId && { lessonId, lessonPageId: c.stranka }) }, now));
      }
    });
    if (order === 0) {
      gallery.push({
        id: newId(),
        topicId: topic.id,
        imageId: cell.id,
        caption: 'Schéma živočišné buňky s jádrem, mitochondriemi a ribozomy',
        source: 'Ukázková data',
        order: 0,
      });
      gallery.push({ id: newId(), topicId: topic.id, imageId: mito.id, caption: 'Řez mitochondrií se zvrásněnou vnitřní membránou (kristy)', source: 'Ukázková data', order: 1 });
      cards.push(
        buildCard(
          {
            type: 'mcq',
            question: 'Která fáze mitózy je na obrázku?',
            options: ['Profáze', 'Metafáze', 'Anafáze', 'Telofáze'],
            correctIndex: 1,
            explanation: 'Chromozomy jsou seřazené v ekvatoriální rovině mezi póly dělicího vřeténka.',
            tags: ['mitóza'],
            image: { imageId: metaphase.id, alt: 'Dělící se buňka s dělicím vřeténkem' },
            source: 'Ukázková data',
          },
          { id: newId(), topicId: topic.id, starred: false, createdAt: now + 100 },
          now,
        ),
      );
    }
  });

  await db.transaction('rw', [db.subjects, db.topics, db.notes, db.cards, db.images, db.imageBlobs, db.imageThumbs, db.topicImages, db.lessons], async () => {
    await putImage(db, cell, now);
    await putImage(db, metaphase, now);
    await putImage(db, mito, now);
    await db.subjects.add(subject);
    await db.topics.bulkAdd(topics);
    await db.notes.bulkAdd(notes);
    await db.cards.bulkAdd(cards);
    await db.topicImages.bulkAdd(gallery);
    await db.lessons.bulkAdd(lessons);
  });
  // Malá myšlenková mapa (import verze 5) – odkazy se dohledají v právě zapsaném obsahu.
  const { SAMPLE_MAP } = await import('../../data/sampleMap');
  await applyMergePlan(db, buildMergePlan(SAMPLE_MAP, await loadExistingForMerge(db)), now);
  await loadSampleCourse(db, now);
  return subject.id;
}

/** Ukázkový kurz přes stejný plán sloučení jako import (kurz už existuje = jen se doplní). */
export async function loadSampleCourse(db: AppDB, now: number): Promise<string> {
  const plan = buildMergePlan(SAMPLE_COURSE, await loadExistingForMerge(db));
  const result = await applyMergePlan(db, plan, now, { color: 'blue', isSample: true });
  return result.subjectId;
}
