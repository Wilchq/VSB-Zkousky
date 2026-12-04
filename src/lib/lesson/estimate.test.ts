import { describe, expect, it } from 'vitest';
import type { LessonContent } from '../model';
import { countWords, estimateMinutes, formatMinutes, remainingLessonMinutes } from './estimate';

const words = (n: number) => Array(n).fill('slovo').join(' ');
const lesson = (pages: LessonContent['pages'], minutes?: number): Pick<LessonContent, 'minutes' | 'goals' | 'reason' | 'pages'> => ({ goals: [], pages, minutes });

describe('odhad času lekce', () => {
  it('počet slov bez Markdownu, obrázků a vzorců', () => {
    expect(countWords('## Nadpis\n\nTo je **tučně** a $x^2$ ![obr](obrazek:abc) [odkaz](http://x).')).toBe(7);
    expect(countWords('')).toBe(0);
  });

  it('minuty z lekce mají přednost', () => {
    expect(estimateMinutes(lesson([], 12), 'porozumeni')).toBe(12);
  });

  it('slova / rychlost + bloky podle stylu, nahoru, nejméně 2', () => {
    const pages = [
      {
        id: 'a',
        blocks: [
          { type: 'text' as const, content: words(300) },
          { type: 'why' as const, question: 'Q', answer: 'A' },
          { type: 'steps' as const, steps: [{ content: 'a', why: 'b' }, { content: 'c', why: 'd' }] },
          { type: 'summary' as const, points: ['x'] },
        ],
      },
    ];
    // slova: 300 + 2 (Q, A) + 4 (kroky) + 1 = 307
    // porozumění: 307/150 = 2.05 + 2 bloky × 1.5 + 2 kroky × 0.5 = 6.05 → 7
    expect(estimateMinutes(lesson(pages), 'porozumeni')).toBe(7);
    // paměť: 307/200 = 1.535 + 2 × 0.5 + 2 × 0.3 = 3.135 → 4
    expect(estimateMinutes(lesson(pages), 'pamet')).toBe(4);
    // mix: 307/175 = 1.754 + 2 + 0.8 = 4.554 → 5
    expect(estimateMinutes(lesson(pages), 'mix')).toBe(5);
    expect(estimateMinutes(lesson([{ id: 'a', blocks: [{ type: 'text', content: 'krátce' }] }]), 'pamet')).toBe(2);
  });

  it('zbývající minuty lekce', () => {
    expect(remainingLessonMinutes(12, 4, 'done')).toBe(0);
    expect(remainingLessonMinutes(12, 4, 'unread')).toBe(12);
    expect(remainingLessonMinutes(12, 4, 'reading', 1)).toBe(9);
    expect(remainingLessonMinutes(10, 3, 'reading', 2)).toBe(4);
  });

  it('formát minut', () => {
    expect(formatMinutes(12)).toBe('12 min');
    expect(formatMinutes(100)).toBe('1 h 40 min');
    expect(formatMinutes(120)).toBe('2 h');
  });
});
