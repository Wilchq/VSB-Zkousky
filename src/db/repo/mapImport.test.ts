import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDB } from '../db';
import { buildMergePlan } from '../../lib/import/merge';
import { validateImportValue } from '../../lib/import/parse';
import { lessonL1 } from '../../lib/import/v3.fixture';
import { applyMergePlan, loadExistingForMerge } from './import';
import { addMapNode, saveNodePositions } from './map';

let db: AppDB;
let n = 0;
beforeEach(() => {
  db = createDb(`map-import-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});

const NOW = 1_700_000_000_000;

async function importValue(value: unknown, now = NOW) {
  const parsed = validateImportValue(value);
  if (!parsed.data) throw new Error(parsed.errors.join('\n'));
  const plan = buildMergePlan(parsed.data, await loadExistingForMerge(db));
  return { plan, result: await applyMergePlan(db, plan, now) };
}

const mapa = (popis = 'Buňka platí ATP.') => ({
  uzly: [
    { id: 'energie', nazev: 'Energie v buňce', popis, skupina: 'Buňka', odkaz: 'lekce:bio-l1#energie' },
    { id: 'dychani', nazev: 'Buněčné dýchání' },
  ],
  vazby: [
    { z: 'energie', do: 'pojem:atp', typ: 'vede-k', popis: 'ukládá se do' },
    { z: 'dychani', do: 'energie', typ: 'vede-k', popis: 'uvolňuje' },
    { z: 'okruh:bunka', do: 'dychani', typ: 'obsahuje' },
    { z: 'lekce:bio-l1', do: 'dychani', typ: 'souvisi' },
  ],
});

describe('import mapy (verze 5)', () => {
  it('obsah i mapa v jednom souboru: odkazy se dohledají po zápisu obsahu', async () => {
    const { result } = await importValue({ verze: 5, predmet: 'Biologie', okruhy: [{ nazev: 'Buňka', lekce: [lessonL1()] }], mapa: mapa() });
    expect(result.map).toMatchObject({ newNodes: 2, newEdges: 4 });
    const lesson = (await db.lessons.toArray())[0];
    const topic = (await db.topics.toArray())[0];
    const nodes = await db.mapNodes.toArray();
    const energie = nodes.find((x) => x.sourceKey === 'energie')!;
    expect(energie).toMatchObject({ origin: 'import', subjectId: result.subjectId, topicId: topic.id, link: { kind: 'lesson', lessonId: lesson.id, pageId: 'energie' }, linkId: lesson.id });
    const dychani = nodes.find((x) => x.sourceKey === 'dychani')!;
    const edges = await db.mapEdges.toArray();
    expect(edges.map((e) => [e.from, e.to, e.type]).sort()).toEqual(
      [
        [energie.id, `a:p:${result.subjectId}:atp`, 'leadsTo'],
        [dychani.id, energie.id, 'leadsTo'],
        [`a:t:${topic.id}`, dychani.id, 'contains'],
        [`a:l:${lesson.id}`, dychani.id, 'related'],
      ].sort(),
    );
  });

  it('opakovaný import aktualizuje text podle id, nezmění pozice a ruční uzly, nic nemaže', async () => {
    const { result } = await importValue({ verze: 5, predmet: 'Biologie', okruhy: [{ nazev: 'Buňka', lekce: [lessonL1()] }], mapa: mapa() });
    const sid = result.subjectId;
    const energie = (await db.mapNodes.toArray()).find((x) => x.sourceKey === 'energie')!;
    await saveNodePositions(db, sid, [{ node: { id: energie.id, origin: 'import' }, x: 300, y: -40 }], NOW);
    const manual = await addMapNode(db, sid, { title: 'Můj uzel' }, NOW, { id: energie.id, type: 'example' });

    // Druhý soubor jen s mapou: změněný popis, jedna vazba méně.
    const second = mapa('Nový popis.');
    second.vazby.pop();
    const { plan } = await importValue({ verze: 5, predmet: 'Biologie', mapa: second }, NOW + 1);
    expect(plan.map?.counts).toEqual({ newNodes: 0, updatedNodes: 1, unchangedNodes: 1, newEdges: 0, updatedEdges: 0, unchangedEdges: 3 });

    const nodes = await db.mapNodes.toArray();
    expect(nodes.filter((x) => x.origin === 'import')).toHaveLength(2);
    expect(nodes.find((x) => x.id === energie.id)).toMatchObject({ description: 'Nový popis.', x: 300, y: -40 });
    expect(nodes.find((x) => x.id === manual.id)).toMatchObject({ origin: 'manual', title: 'Můj uzel' });
    // Vazba, která v druhém souboru chybí, zůstala; ruční vazba také.
    expect(await db.mapEdges.count()).toBe(5);
  });
});
