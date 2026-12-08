import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Network, Orbit, Plus, RotateCcw, Search, Target } from 'lucide-react';
import { db } from '../db/db';
import { useMapData, type MapData } from '../db/hooks';
import { addMapEdge, addMapNode, deleteMapEdge, deleteMapNode, resetMapPositions, saveNodePositions, undoMapChange, updateMapEdge, updateMapNode, type MapUndo } from '../db/repo/map';
import { BackLink } from '../components/BackLink';
import { PageFallback } from '../components/Layout';
import { BookViewToggle } from '../components/book/BookViewToggle';
import { lessonUrl } from '../components/book/links';
import { currentTime } from '../components/clock';
import { MapCanvas, type MapCanvasHandle } from '../components/map/MapCanvas';
import { EdgeDialog, NodeDialog, type NodeFormValue } from '../components/map/MapDialogs';
import { MapLegend } from '../components/map/MapLegend';
import { MapPanel, type PanelCard } from '../components/map/MapPanel';
import { buttonClass, inputClass } from '../components/styles';
import { toast } from '../store/toast';
import { cardFront } from '../lib/cloze';
import { isCourse } from '../lib/course/kind';
import { composeMap, type GraphEdge, type GraphNode } from '../lib/map/graph';
import { buildTree, hiddenByCollapse, layoutMap, resolvePositions, type LayoutMode } from '../lib/map/layout';
import { cardsForNode, examNodeIds, groupColors, inGroup, neighborhood, neighbors, notePriorities, scriptSectionAnchor, searchNodes } from '../lib/map/query';
import { buildSkeleton } from '../lib/map/skeleton';
import { subjectColorStyle } from '../lib/palette';
import { plural, WORDS } from '../lib/plural';
import NotFoundPage from './NotFoundPage';

/** Od kolika uzlů se při prvním otevření sbalí lekce a poznámky (plynulost a přehled). */
const COLLAPSE_FROM = 120;
/** Šířka panelu uzlu vpravo (sm:w-80 + okraj). */
const PANEL_WIDTH = 344;

interface MapPrefs {
  mode: LayoutMode;
  collapsed: string[] | null;
}

function readPrefs(subjectId: string): MapPrefs {
  try {
    const raw = localStorage.getItem(`map:${subjectId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MapPrefs>;
      return { mode: parsed.mode === 'radial' ? 'radial' : 'tree', collapsed: Array.isArray(parsed.collapsed) ? parsed.collapsed.filter((x) => typeof x === 'string') : null };
    }
  } catch {
    // Bez localStorage platí výchozí volby.
  }
  return { mode: 'tree', collapsed: null };
}

function writePrefs(subjectId: string, prefs: MapPrefs) {
  try {
    localStorage.setItem(`map:${subjectId}`, JSON.stringify(prefs));
  } catch {
    // Nevadí – volby jen nepřežijí obnovení stránky.
  }
}

export default function MapPage() {
  const { subjectId } = useParams();
  const data = useMapData(subjectId);
  if (data === undefined) return <PageFallback />;
  if (data === null) return <NotFoundPage />;
  return <MapView key={data.subject.id} data={data} />;
}

type NodeDialogState = { mode: 'add'; parent?: GraphNode } | { mode: 'edit'; node: GraphNode } | null;
type EdgeDialogState = { mode: 'new'; from: string; to: string } | { mode: 'edit'; edge: GraphEdge } | null;

function undoAction(undo: MapUndo) {
  return { label: 'Vrátit', onClick: () => void undoMapChange(db, undo) };
}

function MapView({ data }: { data: MapData }) {
  const { subject, topics, lessons, notes, cards, mapNodes, mapEdges, sectionMarks } = data;
  const course = isCourse(subject);
  const canvas = useRef<MapCanvasHandle>(null);

  const skeleton = useMemo(() => buildSkeleton({ subject, topics, lessons, notes }), [subject, topics, lessons, notes]);
  const graph = useMemo(() => composeMap(skeleton, mapNodes, mapEdges), [skeleton, mapNodes, mapEdges]);
  const tree = useMemo(() => buildTree(graph), [graph]);
  const nodeById = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph]);

  const [prefs, setPrefs] = useState<MapPrefs>(() => readPrefs(subject.id));
  const collapsed = useMemo(() => {
    if (prefs.collapsed) return new Set(prefs.collapsed);
    if (graph.nodes.length < COLLAPSE_FROM) return new Set<string>();
    return new Set(graph.nodes.filter((n) => (n.kind === 'lesson' || n.kind === 'note') && (tree.children.get(n.id)?.length ?? 0) > 0).map((n) => n.id));
  }, [prefs.collapsed, graph.nodes, tree]);
  const updatePrefs = useCallback(
    (patch: Partial<MapPrefs>) => {
      setPrefs((p) => {
        const next = { ...p, ...patch };
        writePrefs(subject.id, next);
        return next;
      });
    },
    [subject.id],
  );
  const toggleCollapse = useCallback(
    (id: string) => {
      const next = new Set(collapsed);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      updatePrefs({ collapsed: [...next] });
    },
    [collapsed, updatePrefs],
  );

  const [topicFilter, setTopicFilter] = useState<string | null>(null);
  const [examOnly, setExamOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [nodeDialog, setNodeDialog] = useState<NodeDialogState>(null);
  const [edgeDialog, setEdgeDialog] = useState<EdgeDialogState>(null);

  const examIds = useMemo(() => examNodeIds(graph.nodes, notePriorities(notes, sectionMarks)), [graph.nodes, notes, sectionMarks]);
  const hidden = useMemo(() => hiddenByCollapse(tree, collapsed), [tree, collapsed]);
  const positions = useMemo(() => resolvePositions(graph.nodes, layoutMap(tree, prefs.mode, hidden)), [graph.nodes, tree, prefs.mode, hidden]);

  const visibleNodes = useMemo(() => {
    let keep: Set<string> | null = null;
    if (examOnly) {
      keep = new Set();
      for (const id of examIds) {
        for (let cur: string | undefined = id; cur && !keep.has(cur); cur = tree.parent.get(cur)) keep.add(cur);
      }
    }
    return graph.nodes.filter((n) => !hidden.has(n.id) && inGroup(n, topicFilter) && (!keep || keep.has(n.id)));
  }, [graph.nodes, hidden, topicFilter, examOnly, examIds, tree]);
  const visibleIds = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);
  const visibleEdges = useMemo(() => graph.edges.filter((e) => visibleIds.has(e.from) && visibleIds.has(e.to)), [graph.edges, visibleIds]);
  const collapsible = useMemo(() => {
    const out = new Map<string, boolean>();
    for (const n of visibleNodes) if (n.kind !== 'subject' && (tree.children.get(n.id)?.length ?? 0) > 0) out.set(n.id, collapsed.has(n.id));
    return out;
  }, [visibleNodes, tree, collapsed]);

  const focus = useMemo(() => (hoveredId && nodeById.has(hoveredId) ? neighborhood(graph, hoveredId) : null), [hoveredId, graph, nodeById]);
  const colors = useMemo(() => groupColors(topics, subject.color), [topics, subject.color]);

  // Výběr uzlu, který zmizel (smazání, filtr), se zruší.
  const selected = selectedId ? (nodeById.get(selectedId) ?? null) : null;

  // Hledání.
  const [query, setQuery] = useState('');
  const results = useMemo(() => searchNodes(graph.nodes, query, 8), [graph.nodes, query]);
  // Uzel k vycentrování až po vykreslení (po rozbalení větve nebo zrušení filtru).
  const pendingCenter = useRef<string | null>(null);
  useEffect(() => {
    const id = pendingCenter.current;
    if (id && positions.has(id) && visibleIds.has(id)) {
      canvas.current?.centerOn(id, PANEL_WIDTH);
      pendingCenter.current = null;
    }
  });
  const reveal = useCallback(
    (id: string) => {
      // Rozbalit předky, zrušit filtry, které uzel skrývají.
      const node = nodeById.get(id);
      const ancestors: string[] = [];
      for (let cur = tree.parent.get(id); cur; cur = tree.parent.get(cur)) ancestors.push(cur);
      if (ancestors.some((a) => collapsed.has(a))) {
        updatePrefs({ collapsed: [...collapsed].filter((c) => !ancestors.includes(c)) });
      }
      if (node && !inGroup(node, topicFilter)) setTopicFilter(null);
      if (examOnly && !examIds.has(id)) setExamOnly(false);
      setSelectedId(id);
      pendingCenter.current = id;
    },
    [nodeById, tree, collapsed, updatePrefs, topicFilter, examOnly, examIds],
  );

  // Akce.
  const moveNode = useCallback(
    (id: string, x: number, y: number) => {
      const node = nodeById.get(id);
      if (node) void saveNodePositions(db, subject.id, [{ node, x, y }], currentTime());
    },
    [nodeById, subject.id],
  );
  const connect = useCallback((from: string, to: string) => setEdgeDialog({ mode: 'new', from, to }), []);

  async function relayout() {
    const undo = await resetMapPositions(db, subject.id, currentTime());
    if (undo.nodes.length === 0) {
      toast('Mapa už je srovnaná automaticky.', 'info');
      return;
    }
    toast('Mapa je srovnaná znovu.', 'success', undoAction(undo));
    setTimeout(() => canvas.current?.fit(), 50);
  }

  async function saveNode(value: NodeFormValue) {
    const state = nodeDialog;
    setNodeDialog(null);
    if (!state) return;
    const now = currentTime();
    if (state.mode === 'edit') {
      const undo = await updateMapNode(db, subject.id, state.node, { title: value.title, description: value.description, topicId: state.node.origin === 'auto' ? undefined : value.topicId || null }, now);
      toast('Uzel je upravený.', 'success', undoAction(undo));
      return;
    }
    const parent = state.parent;
    const parentPos = parent ? positions.get(parent.id) : undefined;
    const at = parentPos ? { x: parentPos.x + 60, y: parentPos.y + 110 } : (canvas.current?.center() ?? { x: 0, y: 0 });
    const { id, undo } = await addMapNode(
      db,
      subject.id,
      { title: value.title, description: value.description, topicId: value.topicId || undefined, ...at },
      now,
      parent ? { id: parent.id, type: value.edgeType } : undefined,
    );
    toast(`Uzel „${value.title.trim()}“ je přidaný.`, 'success', undoAction(undo));
    setSelectedId(id);
  }

  async function removeNode(node: GraphNode) {
    setSelectedId(null);
    const undo = await deleteMapNode(db, subject.id, node, currentTime());
    toast(`Uzel „${node.title}“ je smazaný z mapy.`, 'success', undoAction(undo));
  }

  async function saveEdge(value: { type: GraphEdge['type']; label: string }) {
    const state = edgeDialog;
    setEdgeDialog(null);
    if (!state) return;
    const now = currentTime();
    if (state.mode === 'new') {
      const { undo } = await addMapEdge(db, subject.id, state.from, state.to, value.type, now, value.label);
      toast('Uzly jsou propojené.', 'success', undoAction(undo));
    } else {
      const undo = await updateMapEdge(db, subject.id, state.edge, value, now);
      toast('Vazba je upravená.', 'success', undoAction(undo));
    }
  }

  async function removeEdge(edge: GraphEdge) {
    setEdgeDialog(null);
    const undo = await deleteMapEdge(db, subject.id, edge, currentTime());
    toast('Vazba je smazaná.', 'success', undoAction(undo));
  }

  // Panel vybraného uzlu.
  const panelNeighbors = useMemo(() => (selected ? neighbors(graph, selected.id) : []), [graph, selected]);
  const cardTexts = useMemo(
    () => cards.map((c) => ({ id: c.id, topicId: c.topicId, lessonId: c.lessonId, question: cardFront(c), answer: 'answer' in c && typeof c.answer === 'string' ? c.answer : undefined })),
    [cards],
  );
  const panelCards: PanelCard[] = useMemo(() => (selected ? cardsForNode(selected, cardTexts).map((c) => ({ id: c.id, topicId: c.topicId, front: c.question })) : []), [selected, cardTexts]);
  const explainUrl = useMemo(() => {
    const link = selected?.link;
    if (!link) return null;
    if (link.kind === 'lesson') {
      const lesson = lessons.find((l) => l.id === link.lessonId);
      if (!lesson) return null;
      const index = link.pageId ? lesson.pages.findIndex((p) => p.id === link.pageId) : -1;
      return lessonUrl(subject.id, lesson.id, index >= 0 ? index + 2 : undefined);
    }
    const note = notes.find((n) => n.id === link.noteId);
    return note ? `/book/${subject.id}/skripta?sekce=${encodeURIComponent(scriptSectionAnchor(note, link.slug))}` : null;
  }, [selected, lessons, notes, subject.id]);

  const edgeEndTitle = (id: string) => nodeById.get(id)?.title ?? '';
  const customCount = graph.nodes.filter((n) => n.origin !== 'auto').length;

  return (
    <div className="subject-color flex flex-col" style={subjectColorStyle(subject.color)}>
      <div className="print:hidden">{course ? <BackLink to={`/courses/${subject.id}`} label={subject.name} /> : <BackLink to="/book" label="Učebnice" />}</div>
      <header className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted">Myšlenková mapa</p>
          <h1 className="text-2xl font-bold tracking-tight lg:text-3xl">{subject.name}</h1>
          <p className="mt-1 text-sm text-muted">
            {plural(graph.nodes.length, WORDS.node)} · {plural(graph.edges.length, WORDS.edge)}
            {customCount > 0 && <> · z toho {plural(customCount, WORDS.node)} navíc ke kostře</>}
          </p>
        </div>
        {!course && <BookViewToggle subjectId={subject.id} view="map" />}
      </header>

      <div className="mb-3 flex flex-wrap items-center gap-2 print:hidden" role="toolbar" aria-label="Nástroje mapy">
        <div className="relative w-full sm:w-60">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            type="search"
            className={`${inputClass} py-2 pl-9 text-sm`}
            placeholder="Najít uzel…"
            aria-label="Najít uzel"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && results[0]) {
                reveal(results[0].id);
                setQuery('');
              }
            }}
          />
          {query && (
            <ul className="absolute top-full right-0 left-0 z-20 mt-1 max-h-72 overflow-y-auto rounded-xl border border-border bg-surface p-1 shadow-lg" role="listbox" aria-label="Nalezené uzly">
              {results.length === 0 && <li className="px-3 py-2 text-sm text-muted">Nic nenalezeno.</li>}
              {results.map((n) => (
                <li key={n.id} role="option" aria-selected={false}>
                  <button
                    type="button"
                    className="block w-full truncate rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2"
                    onClick={() => {
                      reveal(n.id);
                      setQuery('');
                    }}
                  >
                    {n.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <select className={`${inputClass} !w-auto max-w-[14rem] py-2 text-sm`} aria-label="Filtr podle okruhu" value={topicFilter ?? ''} onChange={(e) => setTopicFilter(e.target.value || null)}>
          <option value="">Všechny okruhy</option>
          {[...topics]
            .sort((a, b) => a.order - b.order)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
        </select>
        <button
          type="button"
          aria-pressed={examOnly}
          className={buttonClass(examOnly ? 'primary' : 'secondary', 'sm')}
          onClick={() => setExamOnly((v) => !v)}
          disabled={examIds.size === 0 && !examOnly}
          title={examIds.size === 0 ? 'Ve skriptech zatím nejsou sekce označené „Na zkoušku“' : 'Ukázat jen uzly navázané na sekce „Na zkoušku“'}
        >
          <Target size={16} aria-hidden="true" /> Jen na zkoušku
        </button>
        <div role="group" aria-label="Rozvržení" className="inline-flex rounded-xl border border-border bg-surface-2 p-1">
          {(
            [
              { mode: 'tree', label: 'Strom', icon: Network },
              { mode: 'radial', label: 'Radiálně', icon: Orbit },
            ] as const
          ).map(({ mode, label, icon: Icon }) => (
            <button
              key={mode}
              type="button"
              aria-pressed={prefs.mode === mode}
              onClick={() => {
                updatePrefs({ mode });
                setTimeout(() => canvas.current?.fit(), 50);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-sm font-medium ${prefs.mode === mode ? 'bg-surface text-text shadow-sm' : 'text-muted hover:text-text'}`}
            >
              <Icon size={15} aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
        <button type="button" className={buttonClass('secondary', 'sm')} onClick={() => void relayout()} title="Zapomenout přetažené pozice a srovnat mapu automaticky">
          <RotateCcw size={15} aria-hidden="true" /> Srovnat znovu
        </button>
        <button type="button" className={buttonClass('primary', 'sm', 'sm:ml-auto')} onClick={() => setNodeDialog({ mode: 'add' })}>
          <Plus size={16} aria-hidden="true" /> Přidat uzel
        </button>
      </div>

      <div className="relative h-[70dvh] min-h-[26rem] lg:h-[calc(100dvh-15rem)]">
        <MapCanvas
          ref={canvas}
          nodes={visibleNodes}
          edges={visibleEdges}
          positions={positions}
          colors={colors}
          subjectColor={subject.color}
          selectedId={selected?.id ?? null}
          focus={focus}
          examIds={examIds}
          collapsible={collapsible}
          editable
          onSelect={setSelectedId}
          onHover={setHoveredId}
          onMove={moveNode}
          onConnect={connect}
          onToggleCollapse={toggleCollapse}
          ariaLabel={`Myšlenková mapa: ${subject.name}. Šipky posouvají, plus a minus přibližují.`}
        />
        <MapLegend />
        {selected && (
          <div className="absolute inset-x-2 bottom-2 max-h-[55%] sm:inset-x-auto sm:top-3 sm:right-3 sm:bottom-auto sm:max-h-[calc(100%-1.5rem)] sm:w-80">
            <MapPanel
              node={selected}
              subjectId={subject.id}
              neighbors={panelNeighbors}
              explainUrl={explainUrl}
              cards={panelCards}
              exam={examIds.has(selected.id)}
              onClose={() => setSelectedId(null)}
              onSelect={reveal}
              onEdit={() => setNodeDialog({ mode: 'edit', node: selected })}
              onDelete={() => void removeNode(selected)}
              onAddChild={() => setNodeDialog({ mode: 'add', parent: selected })}
              onEditEdge={(edge) => setEdgeDialog({ mode: 'edit', edge })}
            />
          </div>
        )}
      </div>

      {nodeDialog && (
        <NodeDialog
          open
          title={nodeDialog.mode === 'edit' ? 'Upravit uzel' : nodeDialog.parent ? 'Navázat nový uzel' : 'Nový uzel'}
          initial={
            nodeDialog.mode === 'edit'
              ? { title: nodeDialog.node.title, description: nodeDialog.node.description ?? '', topicId: nodeDialog.node.topicId ?? '', edgeType: 'related' }
              : { title: '', description: '', topicId: nodeDialog.parent?.topicId ?? topicFilter ?? '', edgeType: nodeDialog.parent?.kind === 'topic' || nodeDialog.parent?.kind === 'subject' ? 'contains' : 'related' }
          }
          topics={[...topics].sort((a, b) => a.order - b.order)}
          allowTopic={nodeDialog.mode === 'add' || nodeDialog.node.origin !== 'auto'}
          parentTitle={nodeDialog.mode === 'add' ? nodeDialog.parent?.title : undefined}
          onClose={() => setNodeDialog(null)}
          onSave={(v) => void saveNode(v)}
        />
      )}
      {edgeDialog && (
        <EdgeDialog
          open
          isNew={edgeDialog.mode === 'new'}
          fromTitle={edgeEndTitle(edgeDialog.mode === 'new' ? edgeDialog.from : edgeDialog.edge.from)}
          toTitle={edgeEndTitle(edgeDialog.mode === 'new' ? edgeDialog.to : edgeDialog.edge.to)}
          initial={edgeDialog.mode === 'new' ? { type: 'related', label: '' } : { type: edgeDialog.edge.type, label: edgeDialog.edge.label ?? '' }}
          onClose={() => setEdgeDialog(null)}
          onSave={(v) => void saveEdge(v)}
          onDelete={edgeDialog.mode === 'edit' ? () => void removeEdge(edgeDialog.edge) : undefined}
        />
      )}
    </div>
  );
}
