import { SAMPLE_DATA } from '../../data/sample';
import { importCardToContent } from '../../lib/import/convert';
import { addDays } from '../../lib/studyDay';
import type { Card, Note, Subject, Topic } from '../../lib/model';
import type { AppDB } from '../db';
import { newId } from '../db';
import { buildCard } from './content';

/** Načte ukázkový předmět (zkouška = dnes + 14 dní). Vrací id předmětu. */
export async function loadSampleData(db: AppDB, now: number, today: string): Promise<string> {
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

  SAMPLE_DATA.okruhy.forEach((t, order) => {
    const topic: Topic = { id: newId(), subjectId: subject.id, name: t.nazev, order };
    topics.push(topic);
    for (const n of t.poznamky ?? []) {
      notes.push({ id: newId(), topicId: topic.id, title: n.nadpis, content: n.obsah, updatedAt: now });
    }
    (t.karty ?? []).forEach((c, i) => {
      // createdAt s posunem, aby se zachovalo pořadí karet z dat.
      cards.push(buildCard(importCardToContent(c), { id: newId(), topicId: topic.id, starred: false, createdAt: now + i }, now));
    });
  });

  await db.transaction('rw', [db.subjects, db.topics, db.notes, db.cards], async () => {
    await db.subjects.add(subject);
    await db.topics.bulkAdd(topics);
    await db.notes.bulkAdd(notes);
    await db.cards.bulkAdd(cards);
  });
  return subject.id;
}
