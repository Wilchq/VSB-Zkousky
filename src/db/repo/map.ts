import type { AppDB } from '../db';
import { newId } from '../db';
import type { MapEdge, MapEdgeType, MapLink, MapNode, MapResult } from '../../lib/model';
import type { GraphEdge, GraphNode } from '../../lib/map/graph';

/**
 * Úpravy myšlenkové mapy. Uzly a vazby kostry se ukládají jen jako úprava pod svým id (origin 'auto'),
 * ruční a importované celé. Každá změna vrací stav dotčených řádků před změnou – „Vrátit“ ho obnoví.
 */
export interface MapUndo {
  nodes: [string, MapNode | undefined][];
  edges: [string, MapEdge | undefined][];
}

const mapTables = (db: AppDB) => [db.mapNodes, db.mapEdges];

async function snapshot(db: AppDB, nodeIds: string[], edgeIds: string[]): Promise<MapUndo> {
  const nodes = await db.mapNodes.bulkGet(nodeIds);
  const edges = await db.mapEdges.bulkGet(edgeIds);
  return { nodes: nodeIds.map((id, i) => [id, nodes[i]]), edges: edgeIds.map((id, i) => [id, edges[i]]) };
}

/** Obnoví řádky ze snímku (Vrátit). */
export async function undoMapChange(db: AppDB, undo: MapUndo): Promise<void> {
  await db.transaction('rw', mapTables(db), async () => {
    for (const [id, row] of undo.nodes) {
      if (row) await db.mapNodes.put(row);
      else await db.mapNodes.delete(id);
    }
    for (const [id, row] of undo.edges) {
      if (row) await db.mapEdges.put(row);
      else await db.mapEdges.delete(id);
    }
  });
}

/** Řádek uzlu k úpravě: uložený, nebo nový řádek úpravy kostry. */
function nodeRow(existing: MapNode | undefined, subjectId: string, node: Pick<GraphNode, 'id' | 'origin'>, now: number): MapNode {
  return existing ? { ...existing, updatedAt: now } : { id: node.id, subjectId, origin: node.origin, updatedAt: now };
}

/** Uloží pozice přetažených uzlů. */
export async function saveNodePositions(db: AppDB, subjectId: string, nodes: { node: Pick<GraphNode, 'id' | 'origin'>; x: number; y: number }[], now: number): Promise<MapUndo> {
  return db.transaction('rw', mapTables(db), async () => {
    const before = await snapshot(db, nodes.map((n) => n.node.id), []);
    for (const [i, { node, x, y }] of nodes.entries()) {
      await db.mapNodes.put({ ...nodeRow(before.nodes[i][1], subjectId, node, now), x: Math.round(x), y: Math.round(y) });
    }
    return before;
  });
}

/** „Srovnat znovu“: zapomene uložené pozice; prázdné úpravy kostry smaže. */
export async function resetMapPositions(db: AppDB, subjectId: string, now: number): Promise<MapUndo> {
  return db.transaction('rw', mapTables(db), async () => {
    const rows = await db.mapNodes.where('subjectId').equals(subjectId).filter((n) => n.x !== undefined || n.y !== undefined).toArray();
    const before: MapUndo = { nodes: rows.map((r) => [r.id, r]), edges: [] };
    for (const row of rows) {
      const next: MapNode = { ...row, updatedAt: now };
      delete next.x;
      delete next.y;
      const empty = next.origin === 'auto' && next.title === undefined && next.description === undefined && !next.deleted;
      if (empty) await db.mapNodes.delete(row.id);
      else await db.mapNodes.put(next);
    }
    return before;
  });
}

export interface NewMapNode {
  title: string;
  description?: string;
  topicId?: string;
  link?: MapLink;
  x?: number;
  y?: number;
}

const linkId = (link: MapLink | undefined) => (link ? (link.kind === 'lesson' ? link.lessonId : link.noteId) : undefined);

/** Přidá ruční uzel (volitelně rovnou s vazbou z rodiče). */
export async function addMapNode(
  db: AppDB,
  subjectId: string,
  input: NewMapNode,
  now: number,
  connectFrom?: { id: string; type: MapEdgeType; label?: string },
): Promise<{ id: string; undo: MapUndo }> {
  const id = newId();
  const node: MapNode = {
    id,
    subjectId,
    origin: 'manual',
    title: input.title.trim(),
    ...(input.description?.trim() ? { description: input.description.trim() } : {}),
    ...(input.topicId ? { topicId: input.topicId } : {}),
    ...(input.link ? { link: input.link, linkId: linkId(input.link) } : {}),
    ...(input.x !== undefined && input.y !== undefined ? { x: Math.round(input.x), y: Math.round(input.y) } : {}),
    updatedAt: now,
  };
  return db.transaction('rw', mapTables(db), async () => {
    await db.mapNodes.add(node);
    const undo: MapUndo = { nodes: [[id, undefined]], edges: [] };
    if (connectFrom) {
      const edgeId = newId();
      await db.mapEdges.add({ id: edgeId, subjectId, origin: 'manual', from: connectFrom.id, to: id, type: connectFrom.type, ...(connectFrom.label ? { label: connectFrom.label } : {}), updatedAt: now });
      undo.edges.push([edgeId, undefined]);
    }
    return { id, undo };
  });
}

/** Změní název, popis nebo skupinu uzlu (u kostry jako úprava). */
export async function updateMapNode(
  db: AppDB,
  subjectId: string,
  node: Pick<GraphNode, 'id' | 'origin'>,
  patch: { title?: string; description?: string; topicId?: string | null },
  now: number,
): Promise<MapUndo> {
  return db.transaction('rw', mapTables(db), async () => {
    const before = await snapshot(db, [node.id], []);
    const row = nodeRow(before.nodes[0][1], subjectId, node, now);
    if (patch.title !== undefined) row.title = patch.title.trim();
    if (patch.description !== undefined) {
      if (patch.description.trim()) row.description = patch.description.trim();
      else if (node.origin === 'auto') row.description = '';
      else delete row.description;
    }
    if (patch.topicId !== undefined && node.origin !== 'auto') {
      if (patch.topicId) row.topicId = patch.topicId;
      else delete row.topicId;
    }
    await db.mapNodes.put(row);
    return before;
  });
}

/**
 * Smaže uzel: ruční / importovaný i s jeho uloženými vazbami, uzel kostry se jen skryje (`deleted`).
 */
export async function deleteMapNode(db: AppDB, subjectId: string, node: Pick<GraphNode, 'id' | 'origin'>, now: number): Promise<MapUndo> {
  return db.transaction('rw', mapTables(db), async () => {
    const edgeIds = [...new Set([...((await db.mapEdges.where('from').equals(node.id).primaryKeys()) as string[]), ...((await db.mapEdges.where('to').equals(node.id).primaryKeys()) as string[])])];
    const before = await snapshot(db, [node.id], node.origin === 'auto' ? [] : edgeIds);
    if (node.origin === 'auto') {
      await db.mapNodes.put({ ...nodeRow(before.nodes[0][1], subjectId, node, now), deleted: true });
    } else {
      await db.mapNodes.delete(node.id);
      await db.mapEdges.bulkDelete(edgeIds);
    }
    return before;
  });
}

/** Přidá ruční vazbu. */
export async function addMapEdge(db: AppDB, subjectId: string, from: string, to: string, type: MapEdgeType, now: number, label?: string): Promise<{ id: string; undo: MapUndo }> {
  const id = newId();
  await db.mapEdges.add({ id, subjectId, origin: 'manual', from, to, type, ...(label?.trim() ? { label: label.trim() } : {}), updatedAt: now });
  return { id, undo: { nodes: [], edges: [[id, undefined]] } };
}

function edgeRow(existing: MapEdge | undefined, subjectId: string, edge: GraphEdge, now: number): MapEdge {
  return existing
    ? { ...existing, updatedAt: now }
    : { id: edge.id, subjectId, origin: edge.origin, from: edge.from, to: edge.to, type: edge.type, ...(edge.label ? { label: edge.label } : {}), updatedAt: now };
}

/** Změní typ nebo popisek vazby. */
export async function updateMapEdge(db: AppDB, subjectId: string, edge: GraphEdge, patch: { type?: MapEdgeType; label?: string }, now: number): Promise<MapUndo> {
  return db.transaction('rw', mapTables(db), async () => {
    const before = await snapshot(db, [], [edge.id]);
    const row = edgeRow(before.edges[0][1], subjectId, edge, now);
    if (patch.type) row.type = patch.type;
    if (patch.label !== undefined) {
      if (patch.label.trim()) row.label = patch.label.trim();
      else delete row.label;
    }
    await db.mapEdges.put(row);
    return before;
  });
}

/** Smaže vazbu (u kostry jen skryje). */
export async function deleteMapEdge(db: AppDB, subjectId: string, edge: GraphEdge, now: number): Promise<MapUndo> {
  return db.transaction('rw', mapTables(db), async () => {
    const before = await snapshot(db, [], [edge.id]);
    if (edge.origin === 'auto') await db.mapEdges.put({ ...edgeRow(before.edges[0][1], subjectId, edge, now), deleted: true });
    else await db.mapEdges.delete(edge.id);
    return before;
  });
}

/** Uloží výsledek cvičení s mapou (Poskládej si sám / Vybav si) – kvůli pokroku v čase. */
export async function saveMapResult(db: AppDB, result: Omit<MapResult, 'id'>): Promise<string> {
  const id = newId();
  await db.mapResults.add({ ...result, id });
  return id;
}
