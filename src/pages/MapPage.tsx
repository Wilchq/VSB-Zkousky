import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Brain, Download, FileImage, FileCode2, Printer, Puzzle, Route, Network, Orbit, Plus, RotateCcw, Search, Sparkles, Target, Dumbbell } from 'lucide-react';
import { db } from '../db/db';
import { useMapData, useMapResults, type MapData } from '../db/hooks';
import { addMapEdge, addMapNode, deleteMapEdge, deleteMapNode, resetMapPositions, saveMapResult, saveNodePositions, undoMapChange, updateMapEdge, updateMapNode, type MapUndo } from '../db/repo/map';
import { BackLink } from '../components/BackLink';
import { PageFallback } from '../components/Layout';
import { BookViewToggle } from '../components/book/BookViewToggle';
import { lessonUrl } from '../components/book/links';
import { currentTime } from '../components/clock';
import { MapCanvas, type MapCanvasHandle } from '../components/map/MapCanvas';
import { EdgeDialog, NodeDialog, type NodeFormValue } from '../components/map/MapDialogs';
import { MapLegend } from '../components/map/MapLegend';
import { MapPanel, type PanelCard } from '../components/map/MapPanel';
import { AssembleView } from '../components/map/AssembleView';
import { MapMenu } from '../components/map/MapMenu';
import { MapPromptDialog } from '../components/map/MapPromptDialog';
import { PathPanel } from '../components/map/PathPanel';
import { RecallPanel } from '../components/map/RecallPanel';
import { downloadPng, downloadSvg, standaloneSvg } from '../components/map/exportMap';
import { usePasteToImport } from '../components/course/usePasteToImport';
import { buttonClass, inputClass } from '../components/styles';
import { toast } from '../store/toast';
import { useSettingsStore } from '../store/settings';
import { toStudyDay } from '../lib/studyDay';
import { branchNodes, edgesWithin, recallScore } from '../lib/map/exercise';
import { describePath, shortestPath } from '../lib/map/path';
import { cardFront } from '../lib/cloze';
import { isCourse } from '../lib/course/kind';
import { composeMap, type GraphEdge, type GraphNode } from '../lib/map/graph';
import { buildTree, hiddenByCollapse, layoutMap, resolvePositions, type LayoutMode } from '../lib/map/layout';
import { cardsForNode, examNodeIds, groupColors, inGroup, neighborhood, neighbors, notePriorities, scriptSectionAnchor, searchNodes } from '../lib/map/query';
import { buildSkeleton, subjectNodeId, topicNodeId } from '../lib/map/skeleton';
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
      return {
        mode: parsed.mode === 'radial' ? 'radial' : 'tree',
        collapsed: Array.isArray(parsed.collapsed) ? parsed.collapsed.filter((x) => typeof x === 'string') : null,
      };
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

/** Režim stránky: prohlížení a úpravy, „Jak souvisí“, cvičení. */
type Mode = 'explore' | 'path' | 'assemble' | 'recall';
interface Exercise {
  root: string;
  ids: string[];
}

function undoAction(undo: MapUndo) {
  return { label: 'Vrátit', onClick: () => void undoMapChange(db, undo) };
}

function MapView({ data }: { data: MapData }) {
  const { subject, topics, lessons, notes, cards, mapNodes, mapEdges, sectionMarks } = data;
  const course = isCourse(subject);
  const canvas = useRef<MapCanvasHandle>(null);
  usePasteToImport();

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
  const [mode, setMode] = useState<Mode>('explore');
  const [pathEnds, setPathEnds] = useState<{ a: string; b: string }>({
    a: '',
    b: '',
  });
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(new Set());
  const [ratings, setRatings] = useState<ReadonlyMap<string, 'know' | 'dont'>>(new Map());
  const [recallCurrent, setRecallCurrent] = useState<string | null>(null);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [printUrl, setPrintUrl] = useState<string | null>(null);
  const history = useMapResults(subject.id);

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
    const branch = mode === 'recall' && exercise ? new Set(exercise.ids) : null;
    if (branch) return graph.nodes.filter((n) => branch.has(n.id));
    return graph.nodes.filter((n) => !hidden.has(n.id) && inGroup(n, topicFilter) && (!keep || keep.has(n.id)));
  }, [graph.nodes, hidden, topicFilter, examOnly, examIds, tree, mode, exercise]);
  const visibleIds = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);
  const visibleEdges = useMemo(() => graph.edges.filter((e) => visibleIds.has(e.from) && visibleIds.has(e.to)), [graph.edges, visibleIds]);
  const collapsible = useMemo(() => {
    const out = new Map<string, boolean>();
    for (const n of visibleNodes) if (n.kind !== 'subject' && (tree.children.get(n.id)?.length ?? 0) > 0) out.set(n.id, collapsed.has(n.id));
    return out;
  }, [visibleNodes, tree, collapsed]);

  // „Jak souvisí“: cesta mezi dvěma uzly.
  const path = useMemo(() => (mode === 'path' && pathEnds.a && pathEnds.b ? shortestPath(graph, pathEnds.a, pathEnds.b) : undefined), [mode, pathEnds, graph]);
  const pathSentence = useMemo(() => (path === undefined ? null : describePath(path, graph.nodes, pathEnds.a, pathEnds.b)), [path, graph.nodes, pathEnds]);
  const pathFocus = useMemo(() => {
    if (!path) return null;
    const nodesOn = new Set([pathEnds.a, pathEnds.b]);
    for (const step of path) {
      nodesOn.add(step.from);
      nodesOn.add(step.to);
    }
    return { nodes: nodesOn, edges: new Set(path.map((step) => step.edge.id)) };
  }, [path, pathEnds]);
  const focus = useMemo(() => {
    if (mode === 'path') return pathFocus?.nodes ?? null;
    if (mode === 'recall') return null;
    return hoveredId && nodeById.has(hoveredId) ? neighborhood(graph, hoveredId) : null;
  }, [mode, pathFocus, hoveredId, graph, nodeById]);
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
        updatePrefs({
          collapsed: [...collapsed].filter((c) => !ancestors.includes(c)),
        });
      }
      if (node && !inGroup(node, topicFilter)) setTopicFilter(null);
      if (examOnly && !examIds.has(id)) setExamOnly(false);
      setSelectedId(id);
      pendingCenter.current = id;
    },
    [nodeById, tree, collapsed, updatePrefs, topicFilter, examOnly, examIds],
  );

  /** Zajistí, že uzly budou vidět: rozbalí jejich předky a zruší filtry, které je skrývají. */
  const ensureVisible = useCallback(
    (ids: readonly string[], expandSelf = false) => {
      const open = new Set<string>(expandSelf ? ids : []);
      for (const id of ids) for (let cur = tree.parent.get(id); cur; cur = tree.parent.get(cur)) open.add(cur);
      if ([...collapsed].some((c) => open.has(c))) updatePrefs({ collapsed: [...collapsed].filter((c) => !open.has(c)) });
      if (
        topicFilter &&
        ids.some((id) => {
          const n = nodeById.get(id);
          return n && !inGroup(n, topicFilter);
        })
      )
        setTopicFilter(null);
      if (examOnly && ids.some((id) => !examIds.has(id))) setExamOnly(false);
    },
    [tree, collapsed, updatePrefs, topicFilter, nodeById, examOnly, examIds],
  );

  // „Jak souvisí“.
  const changePath = useCallback(
    (a: string, b: string) => {
      setPathEnds({ a, b });
      if (a && b) {
        const p = shortestPath(graph, a, b);
        const ids = new Set([a, b]);
        for (const step of p ?? []) {
          ids.add(step.from);
          ids.add(step.to);
        }
        ensureVisible([...ids]);
      }
    },
    [graph, ensureVisible],
  );
  function startPath() {
    setMode('path');
    setExercise(null);
    setPathEnds({ a: selectedId ?? '', b: '' });
    setSelectedId(null);
  }

  // Cvičení: větev od vybraného uzlu, jinak od okruhu ve filtru, jinak celý předmět.
  function exerciseRoot(): string {
    const sel = selectedId ? nodeById.get(selectedId) : undefined;
    if (sel && (tree.children.get(sel.id)?.length ?? 0) > 0) return sel.id;
    if (topicFilter && nodeById.has(topicNodeId(topicFilter))) return topicNodeId(topicFilter);
    return nodeById.has(subjectNodeId(subject.id)) ? subjectNodeId(subject.id) : tree.root;
  }
  function startAssemble() {
    const root = exerciseRoot();
    const ids = branchNodes(tree, root);
    if (ids.length < 2 || edgesWithin(graph, new Set(ids)).length === 0) {
      toast('V téhle větvi nejsou žádné vazby k poskládání. Vyber uzel s podřízenými uzly.', 'info');
      return;
    }
    setSelectedId(null);
    setExercise({ root, ids });
    setMode('assemble');
  }
  function startRecall(fixedRoot?: string) {
    const root = fixedRoot ?? exerciseRoot();
    const ids = branchNodes(tree, root);
    if (ids.length < 2) {
      toast('Ve větvi není co si vybavit. Vyber uzel s podřízenými uzly.', 'info');
      return;
    }
    ensureVisible(ids, true);
    setSelectedId(null);
    setRevealed(new Set([root]));
    setRatings(new Map());
    setRecallCurrent(null);
    setExercise({ root, ids });
    setMode('recall');
    setTimeout(() => canvas.current?.fit(), 50);
  }
  function exitMode() {
    setMode('explore');
    setExercise(null);
    setPathEnds({ a: '', b: '' });
    setTimeout(() => canvas.current?.fit(), 50);
  }

  const recallTotal = exercise ? exercise.ids.length - 1 : 0;
  const recallKnown = [...ratings.values()].filter((r) => r === 'know').length;
  const recallDone = mode === 'recall' && recallTotal > 0 && ratings.size >= recallTotal;
  const masked = useMemo(() => (mode === 'recall' && exercise ? new Set(exercise.ids.filter((id) => !revealed.has(id))) : undefined), [mode, exercise, revealed]);

  const recallHistory = history?.filter((r) => r.mode === 'recall') ?? [];
  const previousEntry = recallDone ? recallHistory[recallHistory.length - 2] : recallHistory[recallHistory.length - 1];
  const previousRecall = previousEntry ? Math.round(previousEntry.score * 100) : null;

  function rateRecall(known: boolean) {
    if (!recallCurrent || !exercise) return;
    const next = new Map(ratings).set(recallCurrent, known ? 'know' : 'dont');
    setRatings(next);
    if (next.size >= recallTotal) {
      const k = [...next.values()].filter((r) => r === 'know').length;
      const now = currentTime();
      void saveMapResult(db, {
        subjectId: subject.id,
        mode: 'recall',
        score: recallScore(k, recallTotal) / 100,
        correct: k,
        missing: recallTotal - k,
        extra: 0,
        total: recallTotal,
        finishedAt: now,
        studyDay: toStudyDay(now, useSettingsStore.getState().settings.dayStartHour),
      });
    }
  }

  // Klik na uzel podle režimu.
  const onCanvasSelect = useCallback(
    (id: string | null) => {
      if (mode === 'path') {
        if (!id) return;
        if (!pathEnds.a) changePath(id, pathEnds.b);
        else if (id !== pathEnds.a) changePath(pathEnds.a, id);
        return;
      }
      if (mode === 'recall') {
        if (!id) return;
        setRecallCurrent(id);
        setRevealed((r) => (r.has(id) ? r : new Set(r).add(id)));
        return;
      }
      setSelectedId(id);
    },
    [mode, pathEnds, changePath],
  );

  // Export a tisk: samostatné SVG se všemi zobrazenými uzly.
  function exportMarkup() {
    const svg = canvas.current?.svg();
    const bounds = canvas.current?.contentBounds();
    if (!svg || !bounds) {
      toast('Mapa je prázdná – není co exportovat.', 'info');
      return null;
    }
    return standaloneSvg(svg, bounds, `Myšlenková mapa: ${subject.name}`);
  }
  async function exportAs(kind: 'svg' | 'png') {
    const out = exportMarkup();
    if (!out) return;
    try {
      if (kind === 'svg') downloadSvg(out.markup, subject.name);
      else await downloadPng(out.markup, out.width, out.height, subject.name);
      toast(kind === 'svg' ? 'Mapa je stažená jako SVG.' : 'Mapa je stažená jako PNG.', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Export se nepovedl.', 'error');
    }
  }
  function printMap() {
    const out = exportMarkup();
    if (!out) return;
    setPrintUrl(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(out.markup)}`);
  }
  // Tisk přes prohlížeč (Ctrl+P) bez menu: aspoň přizpůsobit výřez.
  useEffect(() => {
    const onBefore = () => canvas.current?.fit();
    window.addEventListener('beforeprint', onBefore);
    return () => window.removeEventListener('beforeprint', onBefore);
  }, []);
  useEffect(() => {
    if (!printUrl) return;
    const onAfter = () => setPrintUrl(null);
    window.addEventListener('afterprint', onAfter);
    return () => window.removeEventListener('afterprint', onAfter);
  }, [printUrl]);

  // „Nechat Clauda propojit“: prompt s osnovou (prompt a ukázky se načítají líně).
  async function openPrompt() {
    const [{ buildMapPrompt }, { buildMapOutline }] = await Promise.all([import('../lib/import/prompt'), import('../lib/map/outline')]);
    setPrompt(buildMapPrompt(buildMapOutline({ subject, topics, lessons, notes, mapNodes })));
  }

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
      const undo = await updateMapNode(
        db,
        subject.id,
        state.node,
        {
          title: value.title,
          description: value.description,
          topicId: state.node.origin === 'auto' ? undefined : value.topicId || null,
        },
        now,
      );
      toast('Uzel je upravený.', 'success', undoAction(undo));
      return;
    }
    const parent = state.parent;
    const parentPos = parent ? positions.get(parent.id) : undefined;
    const at = parentPos ? { x: parentPos.x + 60, y: parentPos.y + 110 } : (canvas.current?.center() ?? { x: 0, y: 0 });
    const { id, undo } = await addMapNode(
      db,
      subject.id,
      {
        title: value.title,
        description: value.description,
        topicId: value.topicId || undefined,
        ...at,
      },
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
    () =>
      cards.map((c) => ({
        id: c.id,
        topicId: c.topicId,
        lessonId: c.lessonId,
        question: cardFront(c),
        answer: 'answer' in c && typeof c.answer === 'string' ? c.answer : undefined,
      })),
    [cards],
  );
  const panelCards: PanelCard[] = useMemo(
    () =>
      selected
        ? cardsForNode(selected, cardTexts).map((c) => ({
            id: c.id,
            topicId: c.topicId,
            front: c.question,
          }))
        : [],
    [selected, cardTexts],
  );
  const explainUrlFor = useCallback(
    (node: GraphNode | null | undefined): string | null => {
      const link = node?.link;
      if (!link) return null;
      if (link.kind === 'lesson') {
        const lesson = lessons.find((l) => l.id === link.lessonId);
        if (!lesson) return null;
        const index = link.pageId ? lesson.pages.findIndex((p) => p.id === link.pageId) : -1;
        return lessonUrl(subject.id, lesson.id, index >= 0 ? index + 2 : undefined);
      }
      const note = notes.find((n) => n.id === link.noteId);
      return note ? `/book/${subject.id}/skripta?sekce=${encodeURIComponent(scriptSectionAnchor(note, link.slug))}` : null;
    },
    [lessons, notes, subject.id],
  );
  const explainUrl = useMemo(() => explainUrlFor(selected), [explainUrlFor, selected]);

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

      {(mode === 'explore' || mode === 'path') && (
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
          <button
            type="button"
            aria-pressed={mode === 'path'}
            className={buttonClass(mode === 'path' ? 'primary' : 'secondary', 'sm', 'sm:ml-auto')}
            onClick={() => (mode === 'path' ? exitMode() : startPath())}
            title="Najít nejkratší cestu mezi dvěma uzly a popsat ji větou"
          >
            <Route size={16} aria-hidden="true" /> Jak souvisí
          </button>
          <MapMenu
            label="Procvičit"
            icon={<Dumbbell size={16} aria-hidden="true" />}
            items={[
              {
                label: 'Poskládej si sám',
                hint: 'Propoj rozházené uzly větve a porovnej s mapou',
                icon: <Puzzle size={16} aria-hidden="true" />,
                onSelect: startAssemble,
              },
              {
                label: 'Vybav si',
                hint: 'Názvy uzlů větve jsou skryté – vybav si je a odkryj',
                icon: <Brain size={16} aria-hidden="true" />,
                onSelect: startRecall,
              },
            ]}
          />
          <MapMenu
            label="Export"
            icon={<Download size={16} aria-hidden="true" />}
            items={[
              {
                label: 'Obrázek PNG',
                hint: 'Celá zobrazená mapa ve dvojnásobném rozlišení',
                icon: <FileImage size={16} aria-hidden="true" />,
                onSelect: () => void exportAs('png'),
              },
              {
                label: 'Vektor SVG',
                hint: 'Ostrý při libovolném zvětšení',
                icon: <FileCode2 size={16} aria-hidden="true" />,
                onSelect: () => void exportAs('svg'),
              },
              {
                label: 'Tisk',
                hint: 'Celá zobrazená mapa na jednu stránku',
                icon: <Printer size={16} aria-hidden="true" />,
                onSelect: printMap,
              },
            ]}
          />
          <button type="button" className={buttonClass('secondary', 'sm')} onClick={() => void openPrompt()} title="Prompt s osnovou předmětu – Claude navrhne uzly a vazby napříč okruhy">
            <Sparkles size={16} aria-hidden="true" /> Nechat Clauda propojit
          </button>
          <button type="button" className={buttonClass('primary', 'sm')} onClick={() => setNodeDialog({ mode: 'add' })}>
            <Plus size={16} aria-hidden="true" /> Přidat uzel
          </button>
        </div>
      )}

      {printUrl && <img src={printUrl} alt={`Myšlenková mapa: ${subject.name}`} className="hidden w-full print:block" onLoad={() => window.print()} />}
      <div className={`relative h-[70dvh] min-h-[26rem] lg:h-[calc(100dvh-15rem)] ${printUrl ? 'print:hidden' : ''}`}>
        {mode === 'assemble' && exercise ? (
          <AssembleView subjectId={subject.id} graph={graph} nodeIds={exercise.ids} rootTitle={nodeById.get(exercise.root)?.title ?? subject.name} colors={colors} subjectColor={subject.color} onExit={exitMode} />
        ) : (
          <>
            <MapCanvas
              ref={canvas}
              nodes={visibleNodes}
              edges={visibleEdges}
              positions={positions}
              colors={colors}
              subjectColor={subject.color}
              selectedId={selected?.id ?? null}
              focus={focus}
              focusEdges={pathFocus?.edges ?? null}
              maskedIds={masked}
              examIds={examIds}
              collapsible={mode === 'recall' ? new Map() : collapsible}
              editable={mode === 'explore'}
          fitInsetRight={mode === 'explore' ? 0 : PANEL_WIDTH}
              onSelect={onCanvasSelect}
              onHover={setHoveredId}
              onMove={moveNode}
              onConnect={connect}
              onToggleCollapse={toggleCollapse}
              ariaLabel={`Myšlenková mapa: ${subject.name}. Šipky posouvají, plus a minus přibližují.`}
            />
            <MapLegend />
            {mode === 'path' && (
              <div className="absolute inset-x-2 bottom-2 sm:inset-x-auto sm:top-3 sm:right-3 sm:bottom-auto sm:w-80">
                <PathPanel nodes={graph.nodes} a={pathEnds.a} b={pathEnds.b} sentence={pathSentence} steps={path ? path.length : null} onChange={changePath} onClose={exitMode} />
              </div>
            )}
            {mode === 'recall' && exercise && (
              <div className="absolute inset-x-2 bottom-2 max-h-[55%] overflow-y-auto sm:inset-x-auto sm:top-3 sm:right-3 sm:bottom-auto sm:max-h-[calc(100%-1.5rem)] sm:w-80">
                <RecallPanel
                  rootTitle={nodeById.get(exercise.root)?.title ?? subject.name}
                  total={recallTotal}
                  rated={ratings.size}
                  known={recallKnown}
                  current={recallCurrent && recallCurrent !== exercise.root ? (nodeById.get(recallCurrent) ?? null) : null}
                  currentRating={recallCurrent ? ratings.get(recallCurrent) : undefined}
                  explainUrl={explainUrlFor(recallCurrent ? nodeById.get(recallCurrent) : null)}
                  score={recallDone ? recallScore(recallKnown, recallTotal) : null}
                  previousScore={previousRecall}
                  onRate={rateRecall}
                  onRestart={() => startRecall(exercise.root)}
                  onExit={exitMode}
                />
              </div>
            )}
            {mode === 'explore' && selected && (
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
          </>
        )}
      </div>
      {prompt !== null && <MapPromptDialog open prompt={prompt} onClose={() => setPrompt(null)} />}

      {nodeDialog && (
        <NodeDialog
          open
          title={nodeDialog.mode === 'edit' ? 'Upravit uzel' : nodeDialog.parent ? 'Navázat nový uzel' : 'Nový uzel'}
          initial={
            nodeDialog.mode === 'edit'
              ? {
                  title: nodeDialog.node.title,
                  description: nodeDialog.node.description ?? '',
                  topicId: nodeDialog.node.topicId ?? '',
                  edgeType: 'related',
                }
              : {
                  title: '',
                  description: '',
                  topicId: nodeDialog.parent?.topicId ?? topicFilter ?? '',
                  edgeType: nodeDialog.parent?.kind === 'topic' || nodeDialog.parent?.kind === 'subject' ? 'contains' : 'related',
                }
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
          initial={
            edgeDialog.mode === 'new'
              ? { type: 'related', label: '' }
              : {
                  type: edgeDialog.edge.type,
                  label: edgeDialog.edge.label ?? '',
                }
          }
          onClose={() => setEdgeDialog(null)}
          onSave={(v) => void saveEdge(v)}
          onDelete={edgeDialog.mode === 'edit' ? () => void removeEdge(edgeDialog.edge) : undefined}
        />
      )}
    </div>
  );
}
