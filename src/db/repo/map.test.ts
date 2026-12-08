import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDB } from '../db';
import { createSubject, createTopic, deleteLesson, deleteNote, deleteSubject, deleteTopic, saveNote } from './content';
import { addMapEdge, addMapNode, deleteMapEdge, deleteMapNode, resetMapPositions, saveNodePositions, undoMapChange, updateMapEdge, updateMapNode } from './map';
import { composeMap, autoEdgeId } from '../../lib/map/graph';
import { buildSkeleton } from '../../lib/map/skeleton';

let db: AppDB;
let n = 0;
beforeEach(() => {
  db = createDb(`map-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});
const NOW = 1_700_000_000_000;

async function seed() {
  const s = await createSubject(db, { name: 'Bio', color: 'green' }, NOW);
  const t = await createTopic(db, s.id, 'Buňka');
  const noteId = await saveNote(db, { topicId: t.id, title: 'Organely', content: '## Jádro\ntext' }, NOW);
  await db.lessons.add({ id: 'l1', subjectId: s.id, topicId: t.id, order: 0, title: 'Lekce', goals: ['x'], prerequisites: [], followUps: [], pages: [{ id: 'p', blocks: [] }], imageRefs: [], createdAt: NOW, updatedAt: NOW } as never);
  return { s, t, noteId };
}

async function graph(subjectId: string) {
  const [subject, topics, lessons, notes, nodes, edges] = await Promise.all([
    db.subjects.get(subjectId),
    db.topics.where('subjectId').equals(subjectId).toArray(),
    db.lessons.where('subjectId').equals(subjectId).toArray(),
    db.notes.toArray(),
    db.mapNodes.where('subjectId').equals(subjectId).toArray(),
    db.mapEdges.where('subjectId').equals(subjectId).toArray(),
  ]);
  return composeMap(buildSkeleton({ subject: subject!, topics, lessons, notes }), nodes, edges);
}

describe('úpravy mapy', () => {
  it('pozice, srovnat znovu a Vrátit', async () => {
    const { s, t } = await seed();
    const topicNode = { id: `a:t:${t.id}`, origin: 'auto' as const };
    const undo = await saveNodePositions(db, s.id, [{ node: topicNode, x: 10.4, y: 20.6 }], NOW);
    expect((await graph(s.id)).nodes.find((x) => x.id === topicNode.id)).toMatchObject({ x: 10, y: 21 });
    await resetMapPositions(db, s.id, NOW);
    expect(await db.mapNodes.count()).toBe(0); // prázdná úprava kostry zmizí
    await saveNodePositions(db, s.id, [{ node: topicNode, x: 1, y: 2 }], NOW);
    await undoMapChange(db, undo);
    expect(await db.mapNodes.count()).toBe(0);
  });

  it('ruční uzel s vazbou, úprava, smazání a Vrátit', async () => {
    const { s, t } = await seed();
    const { id, undo: addUndo } = await addMapNode(db, s.id, { title: ' Energie ', description: 'Co buňka spotřebuje', topicId: t.id }, NOW, { id: `a:t:${t.id}`, type: 'leadsTo', label: 'potřebuje' });
    let g = await graph(s.id);
    expect(g.nodes.find((x) => x.id === id)).toMatchObject({ title: 'Energie', kind: 'custom', topicId: t.id });
    expect(g.edges.find((e) => e.to === id)).toMatchObject({ type: 'leadsTo', label: 'potřebuje' });

    await updateMapNode(db, s.id, { id, origin: 'manual' }, { title: 'ATP', description: '' }, NOW);
    expect(await db.mapNodes.get(id)).not.toHaveProperty('description');

    const delUndo = await deleteMapNode(db, s.id, { id, origin: 'manual' }, NOW);
    expect(await db.mapNodes.get(id)).toBeUndefined();
    expect(await db.mapEdges.count()).toBe(0);
    await undoMapChange(db, delUndo);
    g = await graph(s.id);
    expect(g.nodes.find((x) => x.id === id)?.title).toBe('ATP');
    expect(g.edges.some((e) => e.to === id)).toBe(true);

    await undoMapChange(db, addUndo);
    expect(await db.mapNodes.count()).toBe(0);
    expect(await db.mapEdges.count()).toBe(0);
  });

  it('uzel a vazba kostry se jen skryjí / upraví', async () => {
    const { s, t } = await seed();
    const g = await graph(s.id);
    const topicNode = g.nodes.find((x) => x.id === `a:t:${t.id}`)!;
    await updateMapNode(db, s.id, topicNode, { title: 'Stavba buňky' }, NOW);
    expect((await graph(s.id)).nodes.find((x) => x.id === topicNode.id)).toMatchObject({ title: 'Stavba buňky', edited: true });

    const edge = g.edges.find((e) => e.id === autoEdgeId('contains', `a:s:${s.id}`, topicNode.id))!;
    await updateMapEdge(db, s.id, edge, { type: 'related', label: 'zahrnuje' }, NOW);
    expect((await graph(s.id)).edges.find((e) => e.id === edge.id)).toMatchObject({ type: 'related', label: 'zahrnuje' });
    const undo = await deleteMapEdge(db, s.id, edge, NOW);
    expect((await graph(s.id)).edges.some((e) => e.id === edge.id)).toBe(false);
    await undoMapChange(db, undo);
    expect((await graph(s.id)).edges.find((e) => e.id === edge.id)?.type).toBe('related');

    await deleteMapNode(db, s.id, topicNode, NOW);
    const after = await graph(s.id);
    expect(after.nodes.some((x) => x.id === topicNode.id)).toBe(false);
    // obsah okruhu zůstal (lekce, poznámka)
    expect(after.nodes.some((x) => x.kind === 'lesson')).toBe(true);
  });
});

describe('mazání obsahu a mapa', () => {
  it('smazaná lekce / poznámka zruší odkaz ručního uzlu, úpravy kostry z nich zmizí', async () => {
    const { s, t, noteId } = await seed();
    const { id } = await addMapNode(db, s.id, { title: 'Jádro', link: { kind: 'note', noteId, slug: 'jadro' } }, NOW);
    const { id: id2 } = await addMapNode(db, s.id, { title: 'L', link: { kind: 'lesson', lessonId: 'l1' } }, NOW);
    await saveNodePositions(db, s.id, [{ node: { id: 'a:l:l1', origin: 'auto' }, x: 1, y: 1 }], NOW);
    await addMapEdge(db, s.id, 'a:l:l1', id, 'related', NOW);

    await deleteNote(db, noteId);
    expect(await db.mapNodes.get(id)).toMatchObject({ title: 'Jádro' });
    expect((await db.mapNodes.get(id))?.link).toBeUndefined();

    await deleteLesson(db, 'l1');
    expect(await db.mapNodes.get('a:l:l1')).toBeUndefined();
    expect((await db.mapNodes.get(id2))?.link).toBeUndefined();
    expect(await db.mapEdges.count()).toBe(0);
    expect(t).toBeDefined();
  });

  it('smazání okruhu smaže uzly jeho skupiny, smazání předmětu celou mapu', async () => {
    const { s, t } = await seed();
    const other = await createTopic(db, s.id, 'Genetika');
    await addMapNode(db, s.id, { title: 'V okruhu', topicId: t.id }, NOW);
    const { id: keep } = await addMapNode(db, s.id, { title: 'Jinde', topicId: other.id }, NOW);
    await saveNodePositions(db, s.id, [{ node: { id: `a:t:${t.id}`, origin: 'auto' }, x: 1, y: 1 }], NOW);
    await db.mapResults.add({ id: 'r', subjectId: s.id, mode: 'assemble', score: 1, correct: 1, missing: 0, extra: 0, total: 1, finishedAt: NOW, studyDay: '2026-01-01' });

    await deleteTopic(db, t.id);
    expect((await db.mapNodes.toArray()).map((x) => x.id)).toEqual([keep]);

    await deleteSubject(db, s.id);
    expect(await db.mapNodes.count()).toBe(0);
    expect(await db.mapEdges.count()).toBe(0);
    expect(await db.mapResults.count()).toBe(0);
  });
});
