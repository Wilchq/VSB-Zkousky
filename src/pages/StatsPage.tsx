import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Flame, Trophy } from 'lucide-react';
import { BarChart } from '../components/charts/BarChart';
import { Heatmap } from '../components/charts/Heatmap';
import { EmptyState } from '../components/EmptyState';
import { PageFallback } from '../components/Layout';
import { PageHeader } from '../components/PageHeader';
import { buttonClass, cardClass, inputClass, labelClass } from '../components/styles';
import { db } from '../db/db';
import { formatDateTime } from '../lib/format';
import { plural, WORDS } from '../lib/plural';
import { buildHeatmap, computeStreaks, countByDay, lastDays, LOW_DATA_THRESHOLD, topicSuccess } from '../lib/stats';
import { useToday } from '../store/settings';

const ALL = '__all__';

export default function StatsPage() {
  const today = useToday();
  const [filter, setFilter] = useState(ALL);
  const data = useLiveQuery(async () => {
    const [logs, subjects, topics, attempts] = await Promise.all([
      db.reviewLogs.toArray(),
      db.subjects.toArray(),
      db.topics.toArray(),
      db.examAttempts.toArray(),
    ]);
    return { logs, subjects, topics, attempts };
  });

  if (!data) return <PageFallback />;
  if (data.logs.length === 0) {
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

  const subjectFilter = filter !== ALL && data.subjects.some((s) => s.id === filter) ? filter : ALL;
  const logs = subjectFilter === ALL ? data.logs : data.logs.filter((l) => l.subjectId === subjectFilter);
  const topicById = new Map(data.topics.map((t) => [t.id, t]));
  const subjectById = new Map(data.subjects.map((s) => [s.id, s]));

  const allCounts = countByDay(logs);
  const streak = computeStreaks(allCounts.keys(), today);
  const heat = buildHeatmap(allCounts, today, 26);
  const reviewed = lastDays(
    countByDay(logs, (l) => l.mode === 'srs'),
    today,
    30,
  );
  const topics = topicSuccess(logs, today, 30);
  const attempts = data.attempts
    .filter((a) => subjectFilter === ALL || a.subjectId === subjectFilter)
    .sort((a, b) => b.finishedAt - a.finishedAt);

  return (
    <>
      <PageHeader title="Statistiky" />

      <div className="mb-4">
        <label htmlFor="stats-filter" className={labelClass}>
          Zobrazit
        </label>
        <select id="stats-filter" className={`${inputClass} sm:max-w-xs`} value={subjectFilter} onChange={(e) => setFilter(e.target.value)}>
          <option value={ALL}>Všechny předměty</option>
          {data.subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className={`${cardClass} p-4`}>
          <p className="flex items-center gap-1.5 text-sm text-muted">
            <Flame size={16} aria-hidden="true" />
            Aktuální série
          </p>
          <p className="mt-1 text-2xl font-bold">{plural(streak.current, WORDS.day)}</p>
        </div>
        <div className={`${cardClass} p-4`}>
          <p className="flex items-center gap-1.5 text-sm text-muted">
            <Trophy size={16} aria-hidden="true" />
            Nejdelší série
          </p>
          <p className="mt-1 text-2xl font-bold">{plural(streak.longest, WORDS.day)}</p>
        </div>
      </div>

      <section className={`${cardClass} mt-4 p-4`} aria-labelledby="heat-title">
        <h2 id="heat-title" className="mb-3 font-bold">
          Dny učení (posledních 6 měsíců)
        </h2>
        <Heatmap weeks={heat} />
      </section>

      <section className={`${cardClass} mt-4 p-4`} aria-labelledby="bar-title">
        <h2 id="bar-title" className="mb-3 font-bold">
          Zopakované karty (posledních 30 dní)
        </h2>
        <BarChart data={reviewed} label="Zopakované karty za posledních 30 dní" />
      </section>

      <section className={`${cardClass} mt-4 p-4`} aria-labelledby="topics-title">
        <h2 id="topics-title" className="font-bold">
          Úspěšnost po okruzích (30 dní)
        </h2>
        <p className="mb-3 text-sm text-muted">Ze všech režimů, od nejslabšího. Okruhy s méně než {LOW_DATA_THRESHOLD} odpověďmi mají málo dat.</p>
        {topics.length === 0 ? (
          <p className="text-muted">Za posledních 30 dní žádné odpovědi.</p>
        ) : (
          <ul className="space-y-3">
            {topics.map((t) => {
              const topic = topicById.get(t.topicId);
              const subject = topic ? subjectById.get(topic.subjectId) : undefined;
              return (
                <li key={t.topicId}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate">
                      <span className="font-medium">{topic?.name ?? 'Smazaný okruh'}</span>
                      {subjectFilter === ALL && subject && <span className="text-muted"> · {subject.name}</span>}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {t.lowData ? <span className="mr-2 rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">málo dat</span> : null}
                      <strong>{t.percent} %</strong> <span className="text-muted">({t.correct}/{t.total})</span>
                    </span>
                  </div>
                  <div
                    className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2"
                    role="progressbar"
                    aria-label={`Úspěšnost ${topic?.name ?? ''}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={t.percent}
                  >
                    <div
                      className={`h-full rounded-full ${t.lowData ? 'bg-muted/50' : t.percent < 60 ? 'bg-danger' : t.percent < 80 ? 'bg-warning' : 'bg-success'}`}
                      style={{ width: `${t.percent}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className={`${cardClass} mt-4 p-4`} aria-labelledby="exams-title">
        <h2 id="exams-title" className="mb-3 font-bold">
          Historie zkušebních testů
        </h2>
        {attempts.length === 0 ? (
          <p className="text-muted">Zatím žádný zkušební test.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="py-2 pr-3 font-semibold">Datum</th>
                  {subjectFilter === ALL && <th scope="col" className="py-2 pr-3 font-semibold">Předmět</th>}
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Výsledek</th>
                  <th scope="col" className="py-2 text-right font-semibold">Známka</th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((a) => (
                  <tr key={a.id} className="border-b border-border last:border-0">
                    <td className="py-2 pr-3 whitespace-nowrap">{formatDateTime(a.finishedAt)}</td>
                    {subjectFilter === ALL && <td className="py-2 pr-3">{subjectById.get(a.subjectId)?.name ?? '—'}</td>}
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {a.percent} % ({a.correctCount}/{a.questionCount})
                    </td>
                    <td className="py-2 text-right text-base font-bold">{a.grade}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
