import type { ReviewLog, StudyDay } from './model';
import { percent } from './duration';
import { addDays, diffDays } from './studyDay';

type LogLike = Pick<ReviewLog, 'studyDay' | 'mode' | 'correct' | 'topicId' | 'subjectId'>;

/* ---------- Série dní v řadě ---------- */

/**
 * Aktuální a nejdelší série studijních dnů s aspoň jednou odpovědí.
 * Aktuální série platí i v případě, že se dnes ještě neučil (počítá se od včerejška).
 */
export function computeStreaks(days: Iterable<StudyDay>, today: StudyDay): { current: number; longest: number } {
  const set = new Set(days);
  const sorted = [...set].sort();
  let longest = 0;
  let run = 0;
  let prev: StudyDay | null = null;
  for (const d of sorted) {
    run = prev !== null && diffDays(prev, d) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }
  let current = 0;
  let cursor = set.has(today) ? today : addDays(today, -1);
  while (set.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, longest };
}

/* ---------- Počty po dnech ---------- */

export function countByDay(logs: readonly LogLike[], filter?: (l: LogLike) => boolean): Map<StudyDay, number> {
  const map = new Map<StudyDay, number>();
  for (const l of logs) {
    if (filter && !filter(l)) continue;
    map.set(l.studyDay, (map.get(l.studyDay) ?? 0) + 1);
  }
  return map;
}

/** Posledních `days` dní (včetně dneška) s počty – pro sloupcový graf. */
export function lastDays(counts: ReadonlyMap<StudyDay, number>, today: StudyDay, days: number): { day: StudyDay; count: number }[] {
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(today, i - days + 1);
    return { day, count: counts.get(day) ?? 0 };
  });
}

/* ---------- Heatmapa ---------- */

export interface HeatCell {
  day: StudyDay;
  count: number;
  /** 0 = nic, 1–4 = odstíny podle počtu */
  level: 0 | 1 | 2 | 3 | 4;
  /** Den je v budoucnu (za dneškem) – nevykreslovat. */
  future: boolean;
}

/** Úroveň odstínu 1–4 poměrně k maximu (0 = žádná odpověď). */
export function heatLevel(count: number, max: number): HeatCell['level'] {
  if (count <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((count / max) * 4))) as HeatCell['level'];
}

/** Den v týdnu 0 = pondělí … 6 = neděle. */
export function weekdayIndex(day: StudyDay): number {
  const [y, m, d] = day.split('-').map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

/**
 * Mřížka jako na GitHubu: sloupce = týdny (pondělí–neděle), posledních `weeks` týdnů končících dneškem.
 */
export function buildHeatmap(counts: ReadonlyMap<StudyDay, number>, today: StudyDay, weeks = 26): HeatCell[][] {
  const lastMonday = addDays(today, -weekdayIndex(today));
  const start = addDays(lastMonday, -(weeks - 1) * 7);
  let max = 0;
  for (const [day, c] of counts) if (day >= start && day <= today) max = Math.max(max, c);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = addDays(start, w * 7 + d);
      const count = counts.get(day) ?? 0;
      return { day, count, level: heatLevel(count, max), future: day > today };
    }),
  );
}

/* ---------- Úspěšnost po okruzích ---------- */

export const LOW_DATA_THRESHOLD = 5;

export interface TopicStat {
  topicId: string;
  correct: number;
  total: number;
  percent: number;
  lowData: boolean;
}

/** Úspěšnost po okruzích ze všech režimů za posledních `days` dní; od nejslabšího, „málo dat“ na konci. */
export function topicSuccess(logs: readonly LogLike[], today: StudyDay, days = 30): TopicStat[] {
  const from = addDays(today, -(days - 1));
  const map = new Map<string, { correct: number; total: number }>();
  for (const l of logs) {
    if (l.studyDay < from || l.studyDay > today) continue;
    const s = map.get(l.topicId) ?? { correct: 0, total: 0 };
    s.total++;
    if (l.correct) s.correct++;
    map.set(l.topicId, s);
  }
  return [...map.entries()]
    .map(([topicId, s]) => ({ topicId, ...s, percent: percent(s.correct, s.total), lowData: s.total < LOW_DATA_THRESHOLD }))
    .sort((a, b) => Number(a.lowData) - Number(b.lowData) || a.percent - b.percent || b.total - a.total);
}
