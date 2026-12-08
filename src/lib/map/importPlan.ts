/**
 * Plán sloučení mapy z importu verze 5 (čistá funkce). Uzly ze souboru se párují podle id ze souboru
 * (`sourceKey` uloženého uzlu s původem „import“), vazby podle konců a typu. Ruční uzly a vazby se nikdy
 * nemění, uložené pozice zůstanou, nic se nemaže. Odkazy, které nejdou dohledat, se vynechají s varováním.
 */
import type { MapEdge, MapEdgeType, MapLink, MapNode } from '../model';
import type { ImportFile, ImportMap } from '../import/format';
import { importLessonToContent } from '../import/convert';
import { normalizeName } from '../normalize';
import { FILE_EDGE_TYPES, isMapRef, mapRefIndex, type RefTarget } from './refs';

export type MapItemAction = 'new' | 'update' | 'unchanged';

export interface MapNodePlan {
  action: MapItemAction;
  existingId?: string;
  /** Id ze souboru. */
  fileId: string;
  title: string;
  description?: string;
  /** Skupina ze souboru (název okruhu nebo odkaz okruh:…), jen když jde dohledat. */
  group?: string;
  /** Odkaz na výklad ze souboru, jen když jde dohledat. */
  link?: string;
}

export interface MapEdgePlan {
  action: MapItemAction;
  existingId?: string;
  /** Párovací klíč „z>do:typ“ (konce jako v souboru). */
  sourceKey: string;
  /** Konec = id uzlu ze souboru, nebo odkaz z osnovy. */
  from: string;
  to: string;
  type: MapEdgeType;
  label?: string;
}

export interface MapPlanCounts {
  newNodes: number;
  updatedNodes: number;
  unchangedNodes: number;
  newEdges: number;
  updatedEdges: number;
  unchangedEdges: number;
}

export interface MapImportPlan {
  nodes: MapNodePlan[];
  edges: MapEdgePlan[];
  counts: MapPlanCounts;
}

export const edgeSourceKey = (from: string, to: string, type: string) => `${from}>${to}:${type}`;

/** Odkazy, které vzniknou z obsahu souboru (okruhy, lekce, poznámky s id, pojmy, nadpisy). */
export function fileMapRefs(file: ImportFile): Set<string> {
  const topics = file.okruhy.map((t, i) => ({ id: `f${i}`, name: t.nazev, order: i }));
  const lessons = file.okruhy.flatMap((t, i) =>
    (t.lekce ?? []).map((l, j) => {
      const content = importLessonToContent(l, { rewrite: (md) => md });
      return { id: `f${i}-${j}`, sourceKey: l.id, topicId: `f${i}`, order: j, title: l.nazev, prerequisites: [], pages: content.pages };
    }),
  );
  const notes = file.okruhy.flatMap((t, i) =>
    (t.poznamky ?? []).filter((n) => n.id).map((n) => ({ id: n.id as string, sourceKey: n.id, topicId: `f${i}`, title: n.nadpis, content: n.obsah })),
  );
  return new Set(mapRefIndex({ subject: { id: 'f', name: file.predmet }, topics, lessons, notes }).keys());
}

export interface MapPlanContext {
  /** Odkazy na obsah, který už v předmětu je (prázdné u nového předmětu). */
  existingRefs: ReadonlyMap<string, RefTarget>;
  /** Odkazy na obsah ze souboru. */
  fileRefs: ReadonlySet<string>;
  /** Názvy okruhů (uložených i ze souboru) → id uloženého okruhu (u nového undefined). */
  topicNames: ReadonlyMap<string, string | undefined>;
  existingNodes: readonly MapNode[];
  existingEdges: readonly MapEdge[];
}

const sameLink = (a: MapLink | undefined, b: MapLink | undefined) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Id okruhu pro skupinu, když jde určit už teď (uložený okruh); null = nejde dohledat; undefined = okruh přibude. */
function groupTopic(group: string, ctx: MapPlanContext): string | null | undefined {
  if (group.startsWith('okruh:')) {
    const existing = ctx.existingRefs.get(group);
    if (existing) return existing.topicId;
    return ctx.fileRefs.has(group) ? undefined : null;
  }
  const key = normalizeName(group);
  return ctx.topicNames.has(key) ? ctx.topicNames.get(key) : null;
}

export function buildMapImportPlan(map: ImportMap, ctx: MapPlanContext, warnings: string[]): MapImportPlan {
  const counts: MapPlanCounts = { newNodes: 0, updatedNodes: 0, unchangedNodes: 0, newEdges: 0, updatedEdges: 0, unchangedEdges: 0 };
  const known = (ref: string) => ctx.existingRefs.has(ref) || ctx.fileRefs.has(ref);
  const importedByKey = new Map(ctx.existingNodes.filter((n) => n.origin === 'import' && n.sourceKey).map((n) => [n.sourceKey as string, n]));

  const nodes: MapNodePlan[] = [];
  const fileIds = new Set<string>();
  for (const n of map.uzly) {
    fileIds.add(n.id);
    let group = n.skupina;
    let topicId: string | null | undefined;
    if (group) {
      topicId = groupTopic(group, ctx);
      if (topicId === null) {
        warnings.push(`Mapa, uzel „${n.nazev}“: skupina „${group}“ není okruh předmětu – uzel bude bez skupiny.`);
        group = undefined;
      }
    }
    let link = n.odkaz;
    if (link && !known(link)) {
      warnings.push(`Mapa, uzel „${n.nazev}“: odkaz „${link}“ není v osnově ani v souboru – uzel bude bez odkazu na výklad.`);
      link = undefined;
    }
    const plan: MapNodePlan = { action: 'new', fileId: n.id, title: n.nazev, ...(n.popis && { description: n.popis }), ...(group && { group }), ...(link && { link }) };
    const existing = importedByKey.get(n.id);
    if (existing) {
      plan.existingId = existing.id;
      const resolvedLink = link ? ctx.existingRefs.get(link)?.link : undefined;
      const unchanged =
        existing.title === plan.title &&
        (existing.description ?? '') === (plan.description ?? '') &&
        // Skupina a odkaz na obsah, který teprve přibude, se vždy zapíšou znovu.
        (group ? topicId !== undefined && existing.topicId === topicId : existing.topicId === undefined) &&
        (link ? resolvedLink !== undefined && sameLink(existing.link, resolvedLink) : existing.link === undefined);
      plan.action = unchanged ? 'unchanged' : 'update';
    }
    counts[plan.action === 'new' ? 'newNodes' : plan.action === 'update' ? 'updatedNodes' : 'unchangedNodes']++;
    nodes.push(plan);
  }

  const importedEdges = new Map(ctx.existingEdges.filter((e) => e.origin === 'import' && e.sourceKey).map((e) => [e.sourceKey as string, e]));
  const edges: MapEdgePlan[] = [];
  const seen = new Set<string>();
  map.vazby.forEach((e, i) => {
    const ends = [e.z, e.do].filter((end) => !fileIds.has(end) && !(isMapRef(end) && known(end)));
    if (ends.length > 0) {
      warnings.push(`Mapa, vazba ${i + 1} (${e.z} → ${e.do}): ${ends.map((x) => `„${x}“`).join(' a ')} není v mapě, osnově ani v souboru – vazba se vynechá.`);
      return;
    }
    const type = FILE_EDGE_TYPES[e.typ];
    const sourceKey = edgeSourceKey(e.z, e.do, e.typ);
    if (seen.has(sourceKey)) return;
    seen.add(sourceKey);
    const plan: MapEdgePlan = { action: 'new', sourceKey, from: e.z, to: e.do, type, ...(e.popis && { label: e.popis }) };
    const existing = importedEdges.get(sourceKey);
    if (existing) {
      plan.existingId = existing.id;
      plan.action = (existing.label ?? '') === (plan.label ?? '') && !existing.deleted ? 'unchanged' : 'update';
    }
    counts[plan.action === 'new' ? 'newEdges' : plan.action === 'update' ? 'updatedEdges' : 'unchangedEdges']++;
    edges.push(plan);
  });
  return { nodes, edges, counts };
}
