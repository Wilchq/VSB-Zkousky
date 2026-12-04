import { describe, expect, it } from 'vitest';
import { toStudyDay } from './studyDay';
import {
  buildHeatmap,
  computeStreaks,
  computeTiles,
  correctWrongByDay,
  countByDay,
  examSeries,
  heatLevel,
  lastDays,
  monthlySummary,
  niceTicks,
  sortWeakestFirst,
  topicRows,
  topicSuccess,
  weakestTopics,
  weekdayIndex,
} from './stats';

const TODAY = '2026-03-11'; // středa

describe('série dní', () => {
  it('aktuální série včetně dneška', () => {
    expect(computeStreaks(['2026-03-09', '2026-03-10', '2026-03-11'], TODAY)).toEqual({ current: 3, longest: 3 });
  });
  it('dnes ještě neučeno – série od včerejška trvá', () => {
    expect(computeStreaks(['2026-03-09', '2026-03-10'], TODAY).current).toBe(2);
  });
  it('mezera přeruší sérii, nejdelší zůstává', () => {
    expect(computeStreaks(['2026-02-01', '2026-02-02', '2026-02-03', '2026-02-04', '2026-03-09'], TODAY)).toEqual({ current: 0, longest: 4 });
  });
  it('přes přelom měsíce', () => {
    expect(computeStreaks(['2026-02-27', '2026-02-28', '2026-03-01'], '2026-03-01').current).toBe(3);
  });
  it('bez učení', () => {
    expect(computeStreaks([], TODAY)).toEqual({ current: 0, longest: 0 });
  });
});

const log = (studyDay: string, topicId = 't1', correct = true, mode: 'srs' | 'quiz' | 'exam' = 'srs') => ({
  studyDay,
  topicId,
  subjectId: 's',
  correct,
  mode,
});

describe('počty a heatmapa', () => {
  it('počty po dnech a posledních N dní', () => {
    const counts = countByDay([log('2026-03-11'), log('2026-03-11'), log('2026-03-09', 't1', true, 'quiz')], (l) => l.mode === 'srs');
    expect(counts.get('2026-03-11')).toBe(2);
    expect(counts.has('2026-03-09')).toBe(false);
    const days = lastDays(counts, TODAY, 3);
    expect(days).toEqual([
      { day: '2026-03-09', count: 0 },
      { day: '2026-03-10', count: 0 },
      { day: '2026-03-11', count: 2 },
    ]);
  });

  it('úrovně odstínů', () => {
    expect(heatLevel(0, 10)).toBe(0);
    expect(heatLevel(1, 100)).toBe(1);
    expect(heatLevel(50, 100)).toBe(2);
    expect(heatLevel(100, 100)).toBe(4);
  });

  it('mřížka týdnů od pondělí, končí dneškem', () => {
    expect(weekdayIndex('2026-03-09')).toBe(0); // pondělí
    expect(weekdayIndex('2026-03-15')).toBe(6); // neděle
    const grid = buildHeatmap(new Map([['2026-03-11', 4], ['2026-03-10', 1]]), TODAY, 26);
    expect(grid).toHaveLength(26);
    expect(grid[25][0].day).toBe('2026-03-09');
    expect(grid[25][2]).toMatchObject({ day: '2026-03-11', count: 4, level: 4, future: false });
    expect(grid[25][1].level).toBe(1);
    expect(grid[25][3].future).toBe(true);
    expect(grid[0][0].day).toBe('2025-09-15');
  });
});

describe('úspěšnost po okruzích', () => {
  it('za 30 dní ze všech režimů, od nejslabšího, málo dat na konci', () => {
    const logs = [
      ...Array.from({ length: 10 }, (_, i) => log('2026-03-10', 'a', i < 9)),
      ...Array.from({ length: 6 }, (_, i) => log('2026-03-01', 'b', i < 3, 'quiz')),
      log('2026-03-11', 'c', false, 'exam'),
      log('2026-01-01', 'd', false), // starší než 30 dní
    ];
    const r = topicSuccess(logs, TODAY);
    expect(r.map((t) => t.topicId)).toEqual(['b', 'a', 'c']);
    expect(r[0]).toMatchObject({ percent: 50, total: 6, lowData: false });
    expect(r[2]).toMatchObject({ lowData: true, total: 1 });
  });
});


describe('statistiky v2', () => {
  it('heatmapa za 53 týdnů a souhrn po měsících', () => {
    const grid = buildHeatmap(new Map([['2026-03-11', 4], ['2026-03-02', 2], ['2026-02-27', 1]]), TODAY, 53);
    expect(grid).toHaveLength(53);
    expect(grid.flat().filter((c) => !c.future).at(-1)?.day).toBe(TODAY);
    const summary = monthlySummary(grid);
    expect(summary.at(-1)).toEqual({ month: '2026-03', days: 2, answers: 6 });
    expect(summary.at(-2)).toEqual({ month: '2026-02', days: 1, answers: 1 });
  });

  it('správně / chybně po dnech', () => {
    const r = correctWrongByDay([log('2026-03-11', 't', true), log('2026-03-11', 't', false), log('2026-03-10', 't', true), log('2026-01-01')], TODAY, 3);
    expect(r).toEqual([
      { day: '2026-03-09', correct: 0, wrong: 0 },
      { day: '2026-03-10', correct: 1, wrong: 0 },
      { day: '2026-03-11', correct: 1, wrong: 1 },
    ]);
  });

  it('kroky osy', () => {
    expect(niceTicks(34)).toEqual([0, 10, 20, 30, 40]);
    expect(niceTicks(7)).toEqual([0, 2, 4, 6, 8]);
    expect(niceTicks(100)).toEqual([0, 50, 100]);
    expect(niceTicks(0)).toEqual([0, 1]);
  });

  it('dlaždice', () => {
    const t = computeTiles({
      logs: [log('2026-03-11'), log('2026-03-11', 't', false, 'quiz'), log('2026-03-10'), log('2025-12-01')],
      cardIds: ['a', 'b', 'c', 'd'],
      learned: 1,
      sessions: [
        { startedAt: 0, endedAt: 600_000, studyDay: '2026-03-10' },
        { startedAt: 0, endedAt: 60_000, studyDay: '2025-12-01' },
      ],
      today: TODAY,
    });
    expect(t).toMatchObject({ reviewedToday: 1, answers30: 3, success30: 67, learned: 1, totalCards: 4, learnedPercent: 25, studyMs30: 600_000 });
    expect(t.streak).toEqual({ current: 2, longest: 2 });
  });

  it('tabulka okruhů, řazení od nejslabšího, málo dat, nejslabší okruhy', () => {
    const logs = [
      ...Array.from({ length: 6 }, (_, i) => log('2026-03-10', 'a', i < 2)),
      ...Array.from({ length: 5 }, () => log('2026-03-09', 'b', true)),
      log('2026-03-11', 'c', false),
      log('2025-01-01', 'd', false),
    ];
    const rows = topicRows(
      ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, subjectId: 's' })),
      logs,
      new Map([['a', { total: 4, learned: 1 }]]),
      TODAY,
    );
    const a = rows.find((r) => r.topicId === 'a')!;
    expect(a).toMatchObject({ answers: 6, percent: 33, learnedPercent: 25, lastDay: '2026-03-10', lowData: false });
    expect(rows.find((r) => r.topicId === 'd')).toMatchObject({ answers: 0, percent: null, lastDay: '2025-01-01', lowData: true });
    expect(sortWeakestFirst(rows).map((r) => r.topicId)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(weakestTopics(rows).map((r) => r.topicId)).toEqual(['a', 'b']);
  });

  it('čtení lekce se počítá do série, heatmapy a času učení (zadání v3)', () => {
    const t = computeTiles({
      logs: [log('2026-03-11')],
      cardIds: [],
      learned: 0,
      sessions: [],
      reading: [
        { studyDay: '2026-03-10', readingMs: 600_000 },
        { studyDay: '2026-03-09', readingMs: 60_000 },
        { studyDay: '2025-01-01', readingMs: 999_999 },
      ],
      today: '2026-03-11',
    });
    expect(t.streak.current).toBe(3);
    expect(t.studyMs30).toBe(660_000);
    expect(t.answers30).toBe(1);
    const heat = buildHeatmap(new Map([['2026-03-11', 4]]), '2026-03-11', 2, new Set(['2026-03-10']));
    const cells = heat.flat();
    expect(cells.find((c) => c.day === '2026-03-10')).toMatchObject({ count: 0, level: 1, reading: true });
    expect(cells.find((c) => c.day === '2026-03-11')).toMatchObject({ level: 4, reading: false });
    expect(monthlySummary(heat).find((m) => m.month === '2026-03')?.days).toBe(2);
  });

  it('série zkušebních testů po předmětech', () => {
    const s = examSeries([
      { subjectId: 'x', finishedAt: 3, percent: 80 },
      { subjectId: 'x', finishedAt: 1, percent: 50 },
      { subjectId: 'y', finishedAt: 2, percent: 70 },
    ]);
    expect(s.get('x')?.map((p) => p.percent)).toEqual([50, 80]);
    expect(s.get('y')).toHaveLength(1);
  });

  it('série přes hranici studijního dne (učení ve 2:00 patří k předchozímu dni)', () => {
    const at = (d: number, h: number) => new Date(2026, 2, d, h).getTime();
    const days = [at(9, 22), at(11, 2), at(11, 10)].map((ts) => toStudyDay(ts, 4));
    expect(days).toEqual(['2026-03-09', '2026-03-10', '2026-03-11']);
    expect(computeStreaks(days, TODAY).current).toBe(3);
  });
});
