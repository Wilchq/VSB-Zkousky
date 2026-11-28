import { SAMPLE_DATA } from '../../data/sample';
import { SAMPLE_CELL_SVG, SAMPLE_METAPHASE_SVG } from '../../data/sampleImages';
import { importCardToContent } from '../../lib/import/convert';
import { collectImageRefs, imageUrl, rewriteImageTargets, svgSize } from '../../lib/images';
import { addDays } from '../../lib/studyDay';
import type { Card, Note, Subject, Topic, TopicImage } from '../../lib/model';
import type { AppDB } from '../db';
import { newId } from '../db';
import { buildCard } from './content';
import { prepareImage, putImage, type PreparedImage } from './images';

async function svgImage(svg: string): Promise<PreparedImage> {
  const data = new TextEncoder().encode(svg).buffer as ArrayBuffer;
  const { width, height } = svgSize(svg);
  return prepareImage({ data, mime: 'image/svg+xml', width, height, thumb: data.slice(0) });
}

/** Načte ukázkový předmět (zkouška = dnes + 14 dní) včetně dvou vlastních SVG obrázků. Vrací id předmětu. */
export async function loadSampleData(db: AppDB, now: number, today: string): Promise<string> {
  const cell = await svgImage(SAMPLE_CELL_SVG);
  const metaphase = await svgImage(SAMPLE_METAPHASE_SVG);
  const paths = new Map([['obrazky/bunka.svg', imageUrl(cell.id)]]);

  const subject: Subject = {
    id: newId(),
    name: SAMPLE_DATA.predmet,
    color: 'green',
    examDate: addDays(today, 14),
    examNote: 'Ukázková zkouška – písemný test.',
    isSample: true,
    createdAt: now,
  };
  const topics: Topic[] = [];
  const notes: Note[] = [];
  const cards: Card[] = [];
  const gallery: TopicImage[] = [];

  SAMPLE_DATA.okruhy.forEach((t, order) => {
    const topic: Topic = { id: newId(), subjectId: subject.id, name: t.nazev, order };
    topics.push(topic);
    for (const n of t.poznamky ?? []) {
      const content = rewriteImageTargets(n.obsah, paths);
      notes.push({ id: newId(), topicId: topic.id, title: n.nadpis, content, imageRefs: collectImageRefs(content), updatedAt: now });
    }
    (t.karty ?? []).forEach((c, i) => {
      // createdAt s posunem, aby se zachovalo pořadí karet z dat.
      cards.push(buildCard(importCardToContent(c), { id: newId(), topicId: topic.id, starred: false, createdAt: now + i }, now));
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

  await db.transaction('rw', [db.subjects, db.topics, db.notes, db.cards, db.images, db.imageBlobs, db.imageThumbs, db.topicImages], async () => {
    await putImage(db, cell, now);
    await putImage(db, metaphase, now);
    await db.subjects.add(subject);
    await db.topics.bulkAdd(topics);
    await db.notes.bulkAdd(notes);
    await db.cards.bulkAdd(cards);
    await db.topicImages.bulkAdd(gallery);
  });
  return subject.id;
}
