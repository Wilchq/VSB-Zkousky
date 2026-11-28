import { describe, expect, it } from 'vitest';
import { extractHeadings, headingId, plainHeading } from './toc';

describe('obsah poznámky', () => {
  it('nadpisy ## a ### s čísly řádků, bez # a bez bloků kódu', () => {
    const md = '# Hlavní\n\n## Organely\ntext\n### **Mitochondrie** a `ATP`\n```\n## není nadpis\n```\n## Rovnice $p^2$ ##';
    expect(extractHeadings(md)).toEqual([
      { level: 2, text: 'Organely', line: 3 },
      { level: 3, text: 'Mitochondrie a ATP', line: 5 },
      { level: 2, text: 'Rovnice p^2', line: 9 },
    ]);
  });
  it('počítá s rozšířením jednořádkového $$…$$ na tři řádky', () => {
    expect(extractHeadings('$$x$$\n## Za vzorcem')[0].line).toBe(4);
  });
  it('čistý text a id', () => {
    expect(plainHeading('[Odkaz](http://x) a *kurzíva*')).toBe('Odkaz a kurzíva');
    expect(headingId('n1', 5)).toBe('n1-l5');
  });
});
