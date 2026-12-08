import { useMemo, useRef, useState } from 'react';
import { Check, RotateCcw, Trash2, X } from 'lucide-react';
import { db, newId } from '../../db/db';
import { saveMapResult } from '../../db/repo/map';
import { useMapResults } from '../../db/hooks';
import type { GraphEdge, GraphNode, MapGraph } from '../../lib/map/graph';
import { EDGE_TYPE_LABELS } from '../../lib/map/graph';
import { evaluateAssembly, edgesWithin, scatterPositions, type AssemblyResult, type UserEdge } from '../../lib/map/exercise';
import type { PaletteKey } from '../../lib/palette';
import { plural, WORDS } from '../../lib/plural';
import { toStudyDay } from '../../lib/studyDay';
import { useSettingsStore } from '../../store/settings';
import { currentTime } from '../clock';
import { buttonClass } from '../styles';
import { MapCanvas, type EdgeTone, type MapCanvasHandle } from './MapCanvas';
import { EdgeDialog } from './MapDialogs';

const TONE_OF: Record<string, EdgeTone> = { correct: 'ok', wrongType: 'type', extra: 'extra' };

/**
 * „Poskládej si sám“: uzly větve rozházené bez vazeb, uživatel je propojí (tažením z úchytu) a zvolí typ.
 * „Porovnat“ ukáže správné, s jiným typem, navíc a chybějící vazby, skóre se uloží do historie.
 */
export function AssembleView({
  subjectId,
  graph,
  nodeIds,
  rootTitle,
  colors,
  subjectColor,
  onExit,
}: {
  subjectId: string;
  graph: MapGraph;
  nodeIds: readonly string[];
  rootTitle: string;
  colors: ReadonlyMap<string, PaletteKey>;
  subjectColor: PaletteKey;
  onExit: () => void;
}) {
  const canvas = useRef<MapCanvasHandle>(null);
  const [seed, setSeed] = useState(() => Math.floor(currentTime() % 100000));
  const ids = useMemo(() => new Set(nodeIds), [nodeIds]);
  const nodes = useMemo(() => graph.nodes.filter((n) => ids.has(n.id)), [graph.nodes, ids]);
  const expected = useMemo(() => edgesWithin(graph, ids), [graph, ids]);
  const [moved, setMoved] = useState(new Map<string, { x: number; y: number }>());
  const positions = useMemo(() => {
    const p = scatterPositions(nodeIds, seed);
    for (const [id, pos] of moved) p.set(id, pos);
    return p;
  }, [nodeIds, seed, moved]);
  const [userEdges, setUserEdges] = useState<UserEdge[]>([]);
  const [pending, setPending] = useState<{ from: string; to: string } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [result, setResult] = useState<AssemblyResult | null>(null);
  const history = useMapResults(subjectId)?.filter((r) => r.mode === 'assemble');

  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const title = (id: string) => byId.get(id)?.title ?? '';

  const shownEdges: GraphEdge[] = useMemo(() => {
    const mine = userEdges.map((e): GraphEdge => ({ id: e.id, origin: 'manual', from: e.from, to: e.to, type: e.type }));
    return result ? [...mine, ...result.missing.map((e) => ({ ...e, id: `missing:${e.id}` }))] : mine;
  }, [userEdges, result]);
  const tones = useMemo(() => {
    if (!result) return undefined;
    const map = new Map<string, EdgeTone>();
    for (const [id, verdict] of result.verdicts) map.set(id, TONE_OF[verdict]);
    for (const e of result.missing) map.set(`missing:${e.id}`, 'missing');
    return map;
  }, [result]);

  async function compare() {
    const r = evaluateAssembly(expected, userEdges);
    setResult(r);
    setSelectedId(null);
    const now = currentTime();
    await saveMapResult(db, {
      subjectId,
      mode: 'assemble',
      score: r.score / 100,
      correct: r.correct,
      missing: r.missing.length,
      extra: r.extra,
      total: r.total,
      finishedAt: now,
      studyDay: toStudyDay(now, useSettingsStore.getState().settings.dayStartHour),
    });
  }

  function restart() {
    setResult(null);
    setUserEdges([]);
    setMoved(new Map());
    setSeed((s) => s + 1);
    setTimeout(() => canvas.current?.fit(), 50);
  }

  const selected: GraphNode | undefined = selectedId ? byId.get(selectedId) : undefined;
  const selectedEdges = selected ? userEdges.filter((e) => e.from === selected.id || e.to === selected.id) : [];
  const previous = history && history.length > (result ? 1 : 0) ? history[history.length - (result ? 2 : 1)] : undefined;

  return (
    <div className="relative h-full">
      <MapCanvas
        ref={canvas}
        nodes={nodes}
        edges={shownEdges}
        positions={positions}
        colors={colors}
        subjectColor={subjectColor}
        selectedId={selectedId}
        focus={null}
        examIds={new Set()}
        collapsible={new Map()}
        edgeTones={tones}
        editable={!result}
        onSelect={setSelectedId}
        onHover={() => undefined}
        onMove={(id, x, y) => setMoved((m) => new Map(m).set(id, { x, y }))}
        onConnect={result ? undefined : (from, to) => setPending({ from, to })}
        onToggleCollapse={() => undefined}
        ariaLabel={`Poskládej si sám: ${rootTitle}`}
        fitInsetRight={344}
      />
      <aside aria-label="Poskládej si sám" className="absolute inset-x-2 bottom-2 max-h-[55%] overflow-y-auto rounded-2xl border border-border bg-surface p-4 shadow-lg sm:inset-x-auto sm:top-3 sm:right-3 sm:bottom-auto sm:w-80">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">Poskládej si sám</p>
            <h2 className="text-lg font-bold">{rootTitle}</h2>
          </div>
          <button type="button" title="Ukončit cvičení" aria-label="Ukončit cvičení" onClick={onExit} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-text">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {!result ? (
          <>
            <p className="mt-2 text-sm text-muted">
              Klikni na uzel a táhni z modrého úchytu na jiný uzel. Pak vyber typ vazby. V mapě je mezi těmito uzly {plural(expected.length, WORDS.edge)}.
            </p>
            <p className="mt-2 text-sm font-medium">Tvoje vazby: {userEdges.length}</p>
            {selected && (
              <div className="mt-3">
                <h3 className="text-sm font-semibold text-muted">Vazby uzlu „{selected.title}“</h3>
                {selectedEdges.length === 0 ? (
                  <p className="text-sm text-muted">Zatím žádné.</p>
                ) : (
                  <ul className="mt-1 space-y-1">
                    {selectedEdges.map((e) => (
                      <li key={e.id} className="flex items-center gap-2 text-sm">
                        <span className="min-w-0 flex-1 truncate">
                          {title(e.from)} → <span className="text-muted">{EDGE_TYPE_LABELS[e.type]}</span> → {title(e.to)}
                        </span>
                        <button
                          type="button"
                          title="Smazat vazbu"
                          aria-label={`Smazat vazbu ${title(e.from)} → ${title(e.to)}`}
                          onClick={() => setUserEdges((list) => list.filter((x) => x.id !== e.id))}
                          className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-danger"
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className={buttonClass('primary', 'sm')} onClick={() => void compare()} disabled={userEdges.length === 0}>
                <Check size={16} aria-hidden="true" /> Porovnat
              </button>
              <button type="button" className={buttonClass('secondary', 'sm')} onClick={restart}>
                <RotateCcw size={15} aria-hidden="true" /> Rozházet znovu
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-2 text-3xl font-bold" data-testid="assemble-score">
              {result.score} %
            </p>
            <ul className="mt-2 space-y-1 text-sm">
              <li className="flex items-center gap-2"><span className="h-1 w-6 rounded bg-success" aria-hidden="true" /> správně: {result.correct}</li>
              <li className="flex items-center gap-2"><span className="h-1 w-6 rounded bg-warning" aria-hidden="true" /> správná dvojice, jiný typ nebo směr: {result.wrongType}</li>
              <li className="flex items-center gap-2"><span className="h-1 w-6 rounded bg-muted" aria-hidden="true" /> chybí (tečkovaně): {result.missing.length}</li>
              <li className="flex items-center gap-2"><span className="h-1 w-6 rounded bg-danger" aria-hidden="true" /> navíc: {result.extra}</li>
            </ul>
            {previous && (
              <p className="mt-2 text-sm text-muted">
                Minule: {Math.round(previous.score * 100)} % · pokusů celkem {history?.length ?? 0}
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className={buttonClass('primary', 'sm')} onClick={restart}>
                <RotateCcw size={15} aria-hidden="true" /> Zkusit znovu
              </button>
              <button type="button" className={buttonClass('secondary', 'sm')} onClick={onExit}>
                Zpět na mapu
              </button>
            </div>
          </>
        )}
      </aside>
      {pending && (
        <EdgeDialog
          open
          isNew
          withLabel={false}
          fromTitle={title(pending.from)}
          toTitle={title(pending.to)}
          initial={{ type: 'contains', label: '' }}
          onClose={() => setPending(null)}
          onSave={({ type }) => {
            setUserEdges((list) => [...list, { id: newId(), from: pending.from, to: pending.to, type }]);
            setPending(null);
          }}
        />
      )}
    </div>
  );
}
