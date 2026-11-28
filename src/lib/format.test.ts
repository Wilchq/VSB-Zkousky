import { describe, expect, it } from 'vitest';
import { examCountdown, formatDay } from './format';

describe('odpočet do zkoušky', () => {
  it('všechny varianty', () => {
    expect(examCountdown('2026-03-22', '2026-03-10')).toBe('Zkouška za 12 dní');
    expect(examCountdown('2026-03-13', '2026-03-10')).toBe('Zkouška za 3 dny');
    expect(examCountdown('2026-03-11', '2026-03-10')).toBe('Zkouška zítra');
    expect(examCountdown('2026-03-10', '2026-03-10')).toBe('Zkouška dnes');
    expect(examCountdown('2026-03-09', '2026-03-10')).toBe('Zkouška proběhla');
  });
  it('datum česky', () => {
    expect(formatDay('2026-03-05')).toBe('5. 3. 2026');
  });
});
