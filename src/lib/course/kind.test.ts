import { describe, expect, it } from 'vitest';
import type { Subject } from '../model';
import { inDailyReview, inScope, isCourse, onlyCourses, onlySubjects } from './kind';

const s = (id: string, extra: Partial<Subject> = {}): Subject => ({ id, name: id, color: 'blue', kind: 'subject', isSample: false, createdAt: 0, ...extra });
const course = (id: string, inReview = true) =>
  s(id, { kind: 'course', course: { variant: 'V', description: 'D', goals: ['g'], sources: [], inReview } });

describe('kurzy vs. předměty', () => {
  const all = [s('bio'), course('py'), s('chem'), course('ml', false)];
  it('filtrování kurzů z předmětů a naopak', () => {
    expect(onlySubjects(all).map((x) => x.id)).toEqual(['bio', 'chem']);
    expect(onlyCourses(all).map((x) => x.id)).toEqual(['py', 'ml']);
    expect(isCourse(all[1])).toBe(true);
  });
  it('denní opakování: předměty vždy, kurzy podle přepínače', () => {
    expect(all.filter(inDailyReview).map((x) => x.id)).toEqual(['bio', 'py', 'chem']);
    expect(inDailyReview(s('x', { kind: 'course' }))).toBe(true);
  });
  it('filtr statistik', () => {
    expect(all.filter((x) => inScope(x, 'subjects')).map((x) => x.id)).toEqual(['bio', 'chem']);
    expect(all.filter((x) => inScope(x, 'courses')).map((x) => x.id)).toEqual(['py', 'ml']);
    expect(all.filter((x) => inScope(x, 'all'))).toHaveLength(4);
  });
});
