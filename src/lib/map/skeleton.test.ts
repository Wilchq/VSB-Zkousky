import { describe, expect, it } from 'vitest';
import { buildSkeleton, headingNodeId, lessonNodeId, noteNodeId, shortDescription, subjectNodeId, termNodeId, topicNodeId, type SkeletonInput } from './skeleton';
import { autoEdgeId } from './graph';

const input: SkeletonInput = {
  subject: { id: 's', name: 'Biologie' },
  topics: [
    { id: 't2', name: 'Genetika', order: 1 },
    { id: 't1', name: 'Buňka', order: 0 },
  ],
  lessons: [
    {
      id: 'l1',
      topicId: 't1',
      order: 0,
      title: 'Proč buňky',
      goals: ['vysvětlit, proč je buňka základ života'],
      prerequisites: [],
      pages: [
        {
          id: 'p1',
          blocks: [
            { type: 'text', content: 'x' },
            { type: 'terms', terms: [{ term: 'Mitochondrie', meaning: 'Elektrárna buňky. Vyrábí ATP.' }, { term: 'Ribozom', meaning: 'Skládá bílkoviny.' }] },
          ],
        },
      ],
    },
    {
      id: 'l2',
      topicId: 't2',
      order: 0,
      title: 'DNA',
      prerequisites: ['l1', 'neexistuje'],
      pages: [{ id: 'q1', blocks: [{ type: 'terms', terms: [{ term: 'mitochondrie', meaning: 'Má vlastní DNA.' }] }] }],
    },
  ],
  notes: [
    { id: 'n2', topicId: 't1', title: 'Ruční', content: 'text' },
    { id: 'n1', topicId: 't1', title: 'Organely', content: '## Jádro\nx\n### Detail\ny\n## Jádro\nz\n## Membrána $x$\n', sourceKey: 'bio-p1' },
  ],
};

describe('kostra mapy ze struktury', () => {
  const map = buildSkeleton(input);
  const ids = map.nodes.map((n) => n.id);

  it('předmět → okruhy podle pořadí → lekce a poznámky', () => {
    expect(ids.slice(0, 3)).toEqual([subjectNodeId('s'), topicNodeId('t1'), lessonNodeId('l1')]);
    expect(map.edges).toContainEqual({ id: autoEdgeId('contains', 'a:s:s', 'a:t:t1'), origin: 'auto', from: 'a:s:s', to: 'a:t:t1', type: 'contains' });
    expect(map.nodes.find((n) => n.id === lessonNodeId('l1'))).toMatchObject({
      kind: 'lesson',
      topicId: 't1',
      link: { kind: 'lesson', lessonId: 'l1' },
      description: 'Po lekci umíš: vysvětlit, proč je buňka základ života',
    });
    // poznámky: importované (sourceKey) před ručními
    expect(ids.indexOf(noteNodeId('n1'))).toBeLessThan(ids.indexOf(noteNodeId('n2')));
  });

  it('pojmy z bloků „pojmy“: jeden uzel na pojem v předmětu, odkaz na stránku lekce, krátký popis', () => {
    const mito = map.nodes.filter((n) => n.kind === 'term' && n.title.toLowerCase() === 'mitochondrie');
    expect(mito).toHaveLength(1);
    expect(mito[0]).toMatchObject({ id: termNodeId('s', 'mitochondrie'), description: 'Elektrárna buňky.', link: { kind: 'lesson', lessonId: 'l1', pageId: 'p1' } });
    // druhá lekce s týmž pojmem ho jen „obsahuje“
    expect(map.edges.some((e) => e.from === lessonNodeId('l2') && e.to === termNodeId('s', 'mitochondrie'))).toBe(true);
  });

  it('nadpisy ## poznámek (### ne, duplicitní slug jednou)', () => {
    const headings = map.nodes.filter((n) => n.kind === 'heading');
    expect(headings.map((h) => h.title)).toEqual(['Jádro', 'Membrána x']);
    expect(headings[0]).toMatchObject({ id: headingNodeId('n1', 'jadro'), link: { kind: 'note', noteId: 'n1', slug: 'jadro' } });
  });

  it('předpoklady lekcí jako vazby „předpoklad“ (jen existující lekce)', () => {
    const pre = map.edges.filter((e) => e.type === 'prerequisite');
    expect(pre).toEqual([{ id: autoEdgeId('prerequisite', 'a:l:l1', 'a:l:l2'), origin: 'auto', from: 'a:l:l1', to: 'a:l:l2', type: 'prerequisite' }]);
  });

  it('je deterministická (přepočet dá stejná id)', () => {
    expect(buildSkeleton(input)).toEqual(map);
  });

  it('shortDescription vezme první větu bez Markdownu a zkrátí', () => {
    expect(shortDescription('**Tučně** a `kód`. Druhá věta.')).toBe('Tučně a kód.');
    expect(shortDescription('a'.repeat(200), 20)).toBe(`${'a'.repeat(19)}…`);
  });
});
