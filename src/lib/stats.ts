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
  /** V ten den uživatel četl lekci (počítá se jako den učení, zadání v3). */
  reading: boolean;
}

/** Den s učením: odpovědi na karty nebo čtení lekce. */
export const isActiveDay = (cell: Pick<HeatCell, 'count' | 'reading'>) => cell.count > 0 || cell.reading;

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
export function buildHeatmap(counts: ReadonlyMap<StudyDay, number>, today: StudyDay, weeks = 26, readingDays: ReadonlySet<StudyDay> = new Set()): HeatCell[][] {
  const lastMonday = addDays(today, -weekdayIndex(today));
  const start = addDays(lastMonday, -(weeks - 1) * 7);
  let max = 0;
  for (const [day, c] of counts) if (day >= start && day <= today) max = Math.max(max, c);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = addDays(start, w * 7 + d);
      const count = counts.get(day) ?? 0;
      const reading = readingDays.has(day);
      const level = Math.max(heatLevel(count, max), reading ? 1 : 0) as HeatCell['level'];
      return { day, count, level, future: day > today, reading };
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

/* ---------- Statistiky v2 (zadání v2, sekce 7.1) ---------- */

/** Souhrn heatmapy po měsících (textová alternativa). */
export function monthlySummary(weeks: readonly HeatCell[][]): { month: string; days: number; answers: number }[] {
  const map = new Map<string, { days: number; answers: number }>();
  for (const cell of weeks.flat()) {
    if (cell.future) continue;
    const month = cell.day.slice(0, 7);
    const m = map.get(month) ?? { days: 0, answers: 0 };
    if (isActiveDay(cell)) {
      m.days++;
      m.answers += cell.count;
    }
    map.set(month, m);
  }
  return [...map.entries()].map(([month, v]) => ({ month, ...v }));
}

export interface DayCorrectWrong {
  day: StudyDay;
  correct: number;
  wrong: number;
}

/** Odpovědi po dnech rozdělené na správné a chybné (posledních `days` dní včetně dneška). */
export function correctWrongByDay(logs: readonly LogLike[], today: StudyDay, days: number): DayCorrectWrong[] {
  const from = addDays(today, -(days - 1));
  const map = new Map<StudyDay, DayCorrectWrong>();
  for (let i = 0; i < days; i++) {
    const day = addDays(from, i);
    map.set(day, { day, correct: 0, wrong: 0 });
  }
  for (const l of logs) {
    const d = map.get(l.studyDay);
    if (!d) continue;
    if (l.correct) d.correct++;
    else d.wrong++;
  }
  return [...map.values()];
}

/** „Hezké“ kroky osy (1, 2, 5 × 10^n) – vrací maximum osy a dílky. */
export function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks;
}

export interface TilesInput {
  logs: readonly LogLike[];
  /** Karty ve filtru (id). */
  cardIds: readonly string[];
  /** Kolik z nich je naučených (interval ≥ 7 d). */
  learned: number;
  sessions: readonly { startedAt: number; endedAt: number; studyDay: StudyDay }[];
  /** Čtení lekcí po dnech – počítá se do série dní a do času učení. */
  reading?: readonly { studyDay: StudyDay; readingMs: number }[];
  today: StudyDay;
}

export interface Tiles {
  reviewedToday: number;
  success30: number | null;
  answers30: number;
  streak: { current: number; longest: number };
  learned: number;
  totalCards: number;
  learnedPercent: number;
  studyMs30: number;
}

/** Dlaždice nahoře na stránce statistik. */
export function computeTiles(input: TilesInput): Tiles {
  const { logs, today } = input;
  const from = addDays(today, -29);
  const last30 = logs.filter((l) => l.studyDay >= from && l.studyDay <= today);
  const correct = last30.filter((l) => l.correct).length;
  // Dnes zopakováno = odpovědi v opakování (karty) za dnešní studijní den.
  const reviewedToday = logs.filter((l) => l.studyDay === today && l.mode === 'srs').length;
  const studyMs30 = input.sessions
    .filter((s) => s.studyDay >= from && s.studyDay <= today)
    .reduce((sum, s) => sum + Math.max(0, Math.min(s.endedAt - s.startedAt, 4 * 3_600_000)), 0);
  const readingMs30 = (input.reading ?? []).filter((r) => r.studyDay >= from && r.studyDay <= today).reduce((sum, r) => sum + Math.max(0, r.readingMs), 0);
  return {
    reviewedToday,
    success30: last30.length ? percent(correct, last30.length) : null,
    answers30: last30.length,
    streak: computeStreaks([...logs.map((l) => l.studyDay), ...(input.reading ?? []).map((r) => r.studyDay)], today),
    learned: input.learned,
    totalCards: input.cardIds.length,
    learnedPercent: percent(input.learned, input.cardIds.length),
    studyMs30: studyMs30 + readingMs30,
  };
}

export interface TopicRow {
  topicId: string;
  subjectId: string;
  answers: number;
  correct: number;
  /** Úspěšnost za 30 dní; null = žádná odpověď */
  percent: number | null;
  learnedPercent: number;
  /** Poslední studijní den s odpovědí (kdykoli) */
  lastDay: StudyDay | null;
  lowData: boolean;
}

/**
 * Tabulka okruhů: odpovědi a úspěšnost za 30 dní ze všech režimů, % naučených karet, poslední učení.
 */
export function topicRows(
  topics: readonly { id: string; subjectId: string }[],
  logs: readonly LogLike[],
  cardsByTopic: ReadonlyMap<string, { total: number; learned: number }>,
  today: StudyDay,
  days = 30,
): TopicRow[] {
  const from = addDays(today, -(days - 1));
  const agg = new Map<string, { answers: number; correct: number; lastDay: StudyDay | null }>();
  for (const l of logs) {
    const a = agg.get(l.topicId) ?? { answers: 0, correct: 0, lastDay: null };
    if (!a.lastDay || l.studyDay > a.lastDay) a.lastDay = l.studyDay;
    if (l.studyDay >= from && l.studyDay <= today) {
      a.answers++;
      if (l.correct) a.correct++;
    }
    agg.set(l.topicId, a);
  }
  return topics.map((t) => {
    const a = agg.get(t.id) ?? { answers: 0, correct: 0, lastDay: null };
    const c = cardsByTopic.get(t.id) ?? { total: 0, learned: 0 };
    return {
      topicId: t.id,
      subjectId: t.subjectId,
      answers: a.answers,
      correct: a.correct,
      percent: a.answers ? percent(a.correct, a.answers) : null,
      learnedPercent: percent(c.learned, c.total),
      lastDay: a.lastDay,
      lowData: a.answers < LOW_DATA_THRESHOLD,
    };
  });
}

export type TopicSortKey = 'subject' | 'topic' | 'answers' | 'percent' | 'learned' | 'lastDay';

/** Výchozí řazení: od nejslabšího okruhu; okruhy s málo daty a bez odpovědí na konec. */
export function sortWeakestFirst(rows: readonly TopicRow[]): TopicRow[] {
  return [...rows].sort(
    (a, b) =>
      Number(a.lowData) - Number(b.lowData) || (a.percent ?? 101) - (b.percent ?? 101) || b.answers - a.answers || a.topicId.localeCompare(b.topicId),
  );
}

/** Nejslabší okruhy (aspoň `minAnswers` odpovědí za 30 dní) – pro nástěnku. */
export function weakestTopics(rows: readonly TopicRow[], count = 3, minAnswers = LOW_DATA_THRESHOLD): TopicRow[] {
  return sortWeakestFirst(rows.filter((r) => r.answers >= minAnswers)).slice(0, count);
}

export interface ExamPoint {
  subjectId: string;
  finishedAt: number;
  percent: number;
}

/** Pokusy o zkušební test po předmětech (vzestupně podle času) – pro spojnicový graf. */
export function examSeries(attempts: readonly ExamPoint[]): Map<string, ExamPoint[]> {
  const map = new Map<string, ExamPoint[]>();
  for (const a of [...attempts].sort((x, y) => x.finishedAt - y.finishedAt)) {
    map.set(a.subjectId, [...(map.get(a.subjectId) ?? []), a]);
  }
  return map;
}
