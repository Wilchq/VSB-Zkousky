import { describe, expect, it } from 'vitest';
import type { LessonBlock } from '../model';
import { buildMapOutline } from './outline';

const terms: LessonBlock = { type: 'terms', terms: [{ term: 'ATP', meaning: 'nosič energie v buňce' }, { term: 'Kristy', meaning: 'záhyby' }] };

describe('osnova pro Clauda', () => {
  it('okruhy podle pořadí, lekce s cílem a pojmy, poznámky s nadpisy, uzly z importu a ruční', () => {
    const outline = buildMapOutline({
      subject: { id: 's', name: 'Biologie' },
      topics: [
        { id: 't2', name: 'Genetika', order: 1 },
        { id: 't1', name: 'Buňka', order: 0 },
      ],
      lessons: [
        { id: 'l1', sourceKey: 'bio-l1', topicId: 't1', order: 0, title: 'Energie', goals: ['vysvětlit ATP'], prerequisites: [], pages: [{ id: 'p1', blocks: [terms] }] },
        { id: 'l2', topicId: 't2', order: 0, title: 'DNA', goals: [], prerequisites: [], pages: [{ id: 'p1', blocks: [terms] }] },
      ],
      notes: [{ id: 'n1', sourceKey: 'bio-p1', topicId: 't1', title: 'Stavba', content: '## Organely\nx\n### Ribozomy\ny' }],
      mapNodes: [
        { id: 'm1', subjectId: 's', origin: 'import', sourceKey: 'energie', title: 'Energie v buňce', description: 'Popis.', updatedAt: 0 },
        { id: 'm2', subjectId: 's', origin: 'manual', title: 'Můj uzel', updatedAt: 0 },
        { id: 'a:t:t1', subjectId: 's', origin: 'auto', x: 1, y: 2, updatedAt: 0 },
      ],
    });
    expect(outline).toBe(
      [
        'PŘEDMĚT: Biologie [predmet]',
        '',
        'OKRUH 1: Buňka [okruh:bunka]',
        '- Lekce: Energie [lekce:bio-l1] – cíl: vysvětlit ATP',
        '  - pojmy: ATP [pojem:atp] – nosič energie v buňce; Kristy [pojem:kristy] – záhyby',
        '- Poznámka: Stavba [poznamka:bio-p1]',
        '  - ## Organely [poznamka:bio-p1#organely]',
        '    - ### Ribozomy [poznamka:bio-p1#ribozomy]',
        '',
        'OKRUH 2: Genetika [okruh:genetika]',
        '- Lekce: DNA [lekce:l2]',
        '',
        'UZLY MAPY Z DŘÍVĚJŠÍHO IMPORTU (stejné id = aktualizace, nevytvářej duplikát):',
        '- energie: Energie v buňce – Popis.',
        '',
        'RUČNĚ PŘIDANÉ UZLY (už v mapě jsou – nevytvářej je znovu):',
        '- Můj uzel',
      ].join('\n'),
    );
  });
});
