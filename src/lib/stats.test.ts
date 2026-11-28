import { describe, expect, it } from 'vitest';
import { buildHeatmap, computeStreaks, countByDay, heatLevel, lastDays, topicSuccess, weekdayIndex } from './stats';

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
