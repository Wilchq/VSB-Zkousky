import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDown, ArrowUp, CalendarCheck, Clock, Flame, GraduationCap, Target } from 'lucide-react';
import { AnswersChart } from '../components/charts/AnswersChart';
import { ExamLineChart } from '../components/charts/ExamLineChart';
import { Heatmap } from '../components/charts/Heatmap';
import { EmptyState } from '../components/EmptyState';
import { PageFallback } from '../components/Layout';
import { PageHeader } from '../components/PageHeader';
import { buttonClass, cardClass, inputClass } from '../components/styles';
import { db } from '../db/db';
import { cardStatus } from '../lib/cardStatus';
import { formatDuration } from '../lib/duration';
import { formatDateTime, formatDay } from '../lib/format';
import { plural, WORDS } from '../lib/plural';
import {
  buildHeatmap,
  computeTiles,
  correctWrongByDay,
  countByDay,
  examSeries,
  LOW_DATA_THRESHOLD,
  sortWeakestFirst,
  topicRows,
  type TopicRow,
  type TopicSortKey,
} from '../lib/stats';
import { toStudyDay } from '../lib/studyDay';
import { useSettings, useToday } from '../store/settings';
import { inScope, SUBJECT_SCOPE_LABELS, type SubjectScope } from '../lib/course/kind';

const ALL = '__all__';

function Tile({ icon: Icon, label, value, sub }: { icon: typeof Flame; label: string; value: string; sub?: string }) {
  return (
    <div className={`${cardClass} p-4`}>
      <p className="flex items-center gap-1.5 text-sm text-muted">
        <Icon size={16} aria-hidden="true" />
        {label}
      </p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  );
}

const COLUMNS: { key: TopicSortKey; label: string; numeric?: boolean }[] = [
  { key: 'subject', label: 'Předmět' },
  { key: 'topic', label: 'Okruh' },
  { key: 'answers', label: 'Odpovědi (30 d)', numeric: true },
  { key: 'percent', label: 'Úspěšnost', numeric: true },
  { key: 'learned', label: 'Naučeno', numeric: true },
  { key: 'lastDay', label: 'Poslední učení' },
];

export default function StatsPage() {
  const today = useToday();
  const { dayStartHour } = useSettings();
  const [filter, setFilter] = useState(ALL);
  const [scope, setScope] = useState<SubjectScope>('all');
  const [sort, setSort] = useState<{ key: TopicSortKey; dir: 'asc' | 'desc' } | null>(null);

  const data = useLiveQuery(async () => {
    const [logs, subjects, topics, attempts, cards, states, sessions, reading] = await Promise.all([
      db.reviewLogs.toArray(),
      db.subjects.toArray(),
      db.topics.toArray(),
      db.examAttempts.toArray(),
      db.cards.toArray(),
      db.reviewStates.toArray(),
      db.studySessions.toArray(),
      db.lessonActivity.toArray(),
    ]);
    subjects.sort((a, b) => a.name.localeCompare(b.name, 'cs'));
    return {
      logs,
      subjects,
      topics: [...topics].sort((a, b) => a.order - b.order),
      attempts,
      cards: cards.map((c) => ({ id: c.id, topicId: c.topicId })),
      states: new Map(states.map((s) => [s.cardId, s])),
      sessions,
      reading,
    };
  });

  const view = useMemo(() => {
    if (!data) return null;
    const scoped = data.subjects.filter((s) => inScope(s, scope));
    const scopeIds = new Set(scoped.map((s) => s.id));
    const subjectFilter = filter !== ALL && scopeIds.has(filter) ? filter : ALL;
    // Vše = i záznamy smazaných předmětů; Předměty / Kurzy jen existující daného druhu.
    const inFilter = (subjectId: string) => (subjectFilter === ALL ? scope === 'all' || scopeIds.has(subjectId) : subjectId === subjectFilter);
    const topics = data.topics.filter((t) => inFilter(t.subjectId));
    const topicIds = new Set(topics.map((t) => t.id));
    const logs = data.logs.filter((l) => inFilter(l.subjectId));
    const cards = data.cards.filter((c) => topicIds.has(c.topicId));
    const byTopic = new Map<string, { total: number; learned: number }>();
    let learned = 0;
    for (const c of cards) {
      const t = byTopic.get(c.topicId) ?? { total: 0, learned: 0 };
      t.total++;
      if (cardStatus(data.states.get(c.id)) === 'learned') {
        t.learned++;
        learned++;
      }
      byTopic.set(c.topicId, t);
    }
    const sessions = data.sessions
      .filter((s) => (s.subjectId ? inFilter(s.subjectId) : subjectFilter === ALL && scope === 'all'))
      .map((s) => ({ ...s, studyDay: toStudyDay(s.startedAt, dayStartHour) }));
    const attempts = data.attempts.filter((a) => inFilter(a.subjectId));
    const reading = data.reading.filter((r) => inFilter(r.subjectId));
    return {
      subjectFilter,
      scoped,
      tiles: computeTiles({ logs, cardIds: cards.map((c) => c.id), learned, sessions, reading, today }),
      heat: buildHeatmap(countByDay(logs), today, 53, new Set(reading.map((r) => r.studyDay))),
      answers: correctWrongByDay(logs, today, 30),
      rows: topicRows(topics, logs, byTopic, today),
      attempts,
      series: [...examSeries(attempts)].map(([subjectId, points]) => {
        const s = data.subjects.find((x) => x.id === subjectId);
        return { subjectId, name: s?.name ?? '—', color: s?.color ?? 'indigo', points };
      }),
    };
  }, [data, filter, scope, today, dayStartHour]);

  if (!data || !view) return <PageFallback />;
  if (data.logs.length === 0 && data.reading.length === 0) {
    return (
      <>
        <PageHeader title="Statistiky" />
        <EmptyState title="Statistiky se objeví po prvním učení.">
          <Link to="/learn" className={buttonClass('primary', 'md', 'mt-3')}>
            Začít se učit
          </Link>
        </EmptyState>
      </>
    );
  }

  const subjectName = new Map(data.subjects.map((s) => [s.id, s.name]));
  const topicName = new Map(data.topics.map((t) => [t.id, t.name]));
  const sortedRows = sortRows(view.rows, sort, subjectName, topicName);
  const t = view.tiles;

  return (
    <>
      <PageHeader
        title="Statistiky"
        actions={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div role="group" aria-label="Zobrazit" className="inline-flex rounded-xl border border-border bg-surface p-0.5">
              {(['subjects', 'courses', 'all'] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  aria-pressed={scope === sc}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium ${scope === sc ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-text'}`}
                  onClick={() => setScope(sc)}
                >
                  {SUBJECT_SCOPE_LABELS[sc]}
                </button>
              ))}
            </div>
            <label htmlFor="stats-filter" className="sr-only">
              {scope === 'courses' ? 'Kurz' : 'Předmět'}
            </label>
            <select id="stats-filter" className={`${inputClass} sm:w-64`} value={view.subjectFilter} onChange={(e) => setFilter(e.target.value)}>
              <option value={ALL}>{scope === 'subjects' ? 'Všechny předměty' : scope === 'courses' ? 'Všechny kurzy' : 'Všechny předměty a kurzy'}</option>
              {view.scoped.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Tile icon={CalendarCheck} label="Dnes zopakováno" value={String(t.reviewedToday)} sub={plural(t.reviewedToday, WORDS.card)} />
        <Tile icon={Target} label="Úspěšnost (30 dní)" value={t.success30 === null ? '—' : `${t.success30} %`} sub={plural(t.answers30, WORDS.answer)} />
        <Tile icon={Flame} label="Série dní" value={`${t.streak.current} / ${t.streak.longest}`} sub="aktuální / nejdelší" />
        <Tile icon={GraduationCap} label="Naučené karty" value={`${t.learnedPercent} %`} sub={`${t.learned} z ${plural(t.totalCards, WORDS.card)}`} />
        <Tile icon={Clock} label="Čas učení (30 dní)" value={t.studyMs30 ? formatDuration(t.studyMs30) : '—'} />
      </div>

      <section className={`${cardClass} mt-4 p-4`} aria-labelledby="heat-title">
        <h2 id="heat-title" className="mb-3 font-bold">
          Dny učení (posledních 12 měsíců)
        </h2>
        <Heatmap weeks={view.heat} />
      </section>

      <section className={`${cardClass} mt-4 p-4`} aria-labelledby="answers-title">
        <h2 id="answers-title" className="mb-3 font-bold">
          Odpovědi za posledních 30 dní
        </h2>
        <AnswersChart data={view.answers} />
      </section>

      <section className={`${cardClass} mt-4 p-4`} aria-labelledby="topics-title">
        <h2 id="topics-title" className="font-bold">
          Úspěšnost po okruzích
        </h2>
        <p className="mb-3 text-sm text-muted">
          Za posledních 30 dní ze všech režimů. Výchozí řazení je od nejslabšího okruhu; okruhy s méně než {LOW_DATA_THRESHOLD} odpověďmi mají málo dat. Klepnutím na záhlaví
          přeřadíš.
        </p>
        {sortedRows.length === 0 ? (
          <p className="text-muted">Zatím žádné okruhy.</p>
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  {COLUMNS.map((c) => {
                    const active = sort?.key === c.key;
                    return (
                      <th
                        key={c.key}
                        scope="col"
                        aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className={`py-2 pr-3 font-semibold ${c.numeric ? 'text-right' : ''}`}
                      >
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 rounded hover:text-accent"
                          onClick={() => setSort(active ? (sort.dir === 'asc' ? { key: c.key, dir: 'desc' } : null) : { key: c.key, dir: c.numeric ? 'desc' : 'asc' })}
                        >
                          {c.label}
                          {active && (sort.dir === 'asc' ? <ArrowUp size={14} aria-hidden="true" /> : <ArrowDown size={14} aria-hidden="true" />)}
                        </button>
                      </th>
                    );
                  })}
                  <th scope="col" className="py-2">
                    <span className="sr-only">Akce</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedRows.map((r) => (
                  <tr key={r.topicId} className="border-b border-border last:border-0 hover:bg-surface-2/50">
                    <td className="py-2 pr-3">{subjectName.get(r.subjectId)}</td>
                    <td className="py-2 pr-3 font-medium">
                      <Link to={`/subjects/${r.subjectId}/topics/${r.topicId}`} className="hover:underline">
                        {topicName.get(r.topicId)}
                      </Link>
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">{r.answers}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {r.lowData && <span className="mr-2 rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">málo dat</span>}
                      <span className={r.lowData ? 'text-muted' : r.percent !== null && r.percent < 60 ? 'font-semibold text-danger' : 'font-semibold'}>
                        {r.percent === null ? '—' : `${r.percent} %`}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">{r.learnedPercent} %</td>
                    <td className="py-2 pr-3 whitespace-nowrap">{r.lastDay ? formatDay(r.lastDay) : '—'}</td>
                    <td className="py-2 text-right">
                      <Link to={`/learn/quiz?subject=${r.subjectId}&topic=${r.topicId}`} className={buttonClass('secondary', 'sm')}>
                        Procvičit
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={`${cardClass} mt-4 p-4`} aria-labelledby="exams-title">
        <h2 id="exams-title" className="mb-3 font-bold">
          Zkušební testy
        </h2>
        {view.attempts.length === 0 ? (
          <p className="text-muted">Zatím žádný zkušební test.</p>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <ExamLineChart series={view.series} />
            <div>
              <h3 className="mb-2 text-sm font-semibold">Poslední pokusy</h3>
              <ul className="divide-y divide-border text-sm">
                {[...view.attempts]
                  .sort((a, b) => b.finishedAt - a.finishedAt)
                  .slice(0, 8)
                  .map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                      <span className="min-w-0">
                        <Link to={`/subjects/${a.subjectId}`} className="block truncate font-medium hover:underline">
                          {subjectName.get(a.subjectId) ?? '—'}
                        </Link>
                        <span className="text-xs text-muted">{formatDateTime(a.finishedAt)}</span>
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {a.percent} % · <strong>{a.grade}</strong>
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          </div>
        )}
      </section>
    </>
  );
}

function sortRows(
  rows: readonly TopicRow[],
  sort: { key: TopicSortKey; dir: 'asc' | 'desc' } | null,
  subjectName: ReadonlyMap<string, string>,
  topicName: ReadonlyMap<string, string>,
): TopicRow[] {
  if (!sort) return sortWeakestFirst(rows);
  const value = (r: TopicRow): string | number => {
    switch (sort.key) {
      case 'subject':
        return subjectName.get(r.subjectId) ?? '';
      case 'topic':
        return topicName.get(r.topicId) ?? '';
      case 'answers':
        return r.answers;
      case 'percent':
        return r.percent ?? -1;
      case 'learned':
        return r.learnedPercent;
      case 'lastDay':
        return r.lastDay ?? '';
    }
  };
  const dir = sort.dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const va = value(a);
    const vb = value(b);
    return dir * (typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'cs'));
  });
}
