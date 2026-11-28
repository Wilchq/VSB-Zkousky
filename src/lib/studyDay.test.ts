import { describe, expect, it } from 'vitest';
import { addDays, diffDays, isValidDay, toStudyDay } from './studyDay';

const local = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min).getTime();

describe('studijní den', () => {
  it('den začíná ve 4:00 – učení po půlnoci patří k předchozímu dni', () => {
    expect(toStudyDay(local(2026, 3, 10, 3, 59), 4)).toBe('2026-03-09');
    expect(toStudyDay(local(2026, 3, 10, 4, 0), 4)).toBe('2026-03-10');
    expect(toStudyDay(local(2026, 3, 10, 23, 30), 4)).toBe('2026-03-10');
  });

  it('přes hranici měsíce a roku', () => {
    expect(toStudyDay(local(2026, 1, 1, 1, 0), 4)).toBe('2025-12-31');
  });

  it('dayStartHour 0 = kalendářní den', () => {
    expect(toStudyDay(local(2026, 3, 10, 0, 5), 0)).toBe('2026-03-10');
  });

  it('addDays a diffDays', () => {
    expect(addDays('2026-02-27', 2)).toBe('2026-03-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30'); // přechod na letní čas
    expect(diffDays('2026-03-01', '2026-03-15')).toBe(14);
    expect(diffDays('2026-03-15', '2026-03-01')).toBe(-14);
    expect(diffDays('2025-12-31', '2026-01-01')).toBe(1);
  });

  it('isValidDay', () => {
    expect(isValidDay('2026-02-28')).toBe(true);
    expect(isValidDay('2026-02-30')).toBe(false);
    expect(isValidDay('26-2-1')).toBe(false);
  });
});
