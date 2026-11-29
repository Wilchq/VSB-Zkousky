import { describe, expect, it } from 'vitest';
import { sortByExamDate } from './dashboard';

describe('sortByExamDate', () => {
  it('nadcházející od nejbližší, pak proběhlé, nakonec bez data', () => {
    const subjects = [
      { name: 'Bez data B' },
      { name: 'Za měsíc', examDate: '2026-12-28' },
      { name: 'Proběhla dávno', examDate: '2026-10-01' },
      { name: 'Bez data A' },
      { name: 'Dnes', examDate: '2026-11-29' },
      { name: 'Proběhla včera', examDate: '2026-11-28' },
      { name: 'Za týden', examDate: '2026-12-06' },
    ];
    expect(sortByExamDate(subjects, '2026-11-29').map((s) => s.name)).toEqual([
      'Dnes',
      'Za týden',
      'Za měsíc',
      'Proběhla včera',
      'Proběhla dávno',
      'Bez data A',
      'Bez data B',
    ]);
  });

  it('nemění vstup', () => {
    const input = [{ name: 'B' }, { name: 'A' }];
    sortByExamDate(input, '2026-11-29');
    expect(input[0].name).toBe('B');
  });
});
