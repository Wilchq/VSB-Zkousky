import { describe, expect, it } from 'vitest';
import type { Lesson, MapEdge, MapNode, Note, Subject, Topic } from '../model';
import { buildMergePlan, planHasChanges, type ExistingData } from './merge';
import { validateImportValue } from './parse';
import { lessonL1 } from './v3.fixture';
import { mapRefIndex } from '../map/refs';

const subject: Subject = { id: 's1', name: 'Biologie', kind: 'subject', color: 'indigo', isSample: false, createdAt: 0 };
const course: Subject = { ...subject, id: 'c1', name: 'Python', kind: 'course' };
const topic: Topic = { id: 't1', subjectId: 's1', name: 'Buňka', order: 0 };
const note: Note = { id: 'n1', topicId: 't1', title: 'Stavba buňky', content: '## Organely\nText.\n### Ribozomy\nText.', sourceKey: 'bio-p1', imageRefs: [], updatedAt: 0 };
const lesson: Lesson = {
  id: 'l1',
  subjectId: 's1',
  topicId: 't1',
  order: 0,
  title: 'Energie',
  goals: ['vysvětlit ATP'],
  difficulty: 1,
  pages: [{ id: 'p1', blocks: [{ type: 'terms', terms: [{ term: 'ATP', meaning: 'platidlo' }] }] }],
  prerequisites: [],
  followUps: [],
  sourceKey: 'bio-l1',
  imageRefs: [],
  createdAt: 0,
  updatedAt: 0,
};

const existing = (extra: Partial<ExistingData> = {}): ExistingData => ({
  subjects: [subject, course],
  topics: [topic],
  cards: [],
  notes: [note],
  lessons: [lesson],
  ...extra,
});

const mapFile = (mapa: unknown, more: Record<string, unknown> = {}) => ({ verze: 5, predmet: 'Biologie', mapa, ...more });

describe('odkazy na uzly kostry', () => {
  it('okruh, lekce i stránka, pojem, poznámka i nadpisy ## a ###', () => {
    const refs = mapRefIndex({ subject, topics: [topic], lessons: [lesson], notes: [note] });
    expect(refs.get('predmet')?.nodeId).toBe('a:s:s1');
    expect(refs.get('okruh:bunka')).toEqual({ nodeId: 'a:t:t1', topicId: 't1' });
    expect(refs.get('lekce:bio-l1')?.link).toEqual({ kind: 'lesson', lessonId: 'l1' });
    expect(refs.get('lekce:bio-l1#p1')).toMatchObject({ nodeId: 'a:l:l1', link: { kind: 'lesson', lessonId: 'l1', pageId: 'p1' } });
    expect(refs.get('pojem:atp')).toMatchObject({ nodeId: 'a:p:s1:atp', link: { pageId: 'p1' } });
    expect(refs.get('poznamka:bio-p1')?.nodeId).toBe('a:n:n1');
    expect(refs.get('poznamka:bio-p1#organely')?.nodeId).toBe('a:h:n1:organely');
    // Nadpis ### nemá vlastní uzel – vede na poznámku, ale odkaz míří na sekci.
    expect(refs.get('poznamka:bio-p1#ribozomy')).toMatchObject({ nodeId: 'a:n:n1', link: { kind: 'note', noteId: 'n1', slug: 'ribozomy' } });
  });
});

describe('formát verze 5 – mapa', () => {
  it('platný soubor jen s mapou projde', () => {
    const r = validateImportValue(
      mapFile({
        uzly: [{ id: 'energie', nazev: 'Energie', popis: 'Buňka platí ATP.', skupina: 'Buňka', odkaz: 'lekce:bio-l1' }],
        vazby: [{ z: 'energie', do: 'pojem:atp', typ: 'vede-k', popis: 'ukládá se do' }],
      }),
    );
    expect(r.errors).toEqual([]);
    expect(r.data?.okruhy).toEqual([]);
    expect(r.data?.mapa?.vazby[0]).toEqual({ z: 'energie', do: 'pojem:atp', typ: 'vede-k', popis: 'ukládá se do' });
  });

  it('chyby: duplicitní id, neznámý konec, smyčka, odkaz mimo osnovu, neznámý typ', () => {
    const r = validateImportValue(
      mapFile({
        uzly: [
          { id: 'a', nazev: 'A', odkaz: 'https://x.cz' },
          { id: 'a', nazev: 'A2' },
        ],
        vazby: [
          { z: 'a', do: 'b', typ: 'souvisi' },
          { z: 'a', do: 'a', typ: 'souvisi' },
        ],
      }),
    );
    expect(r.errors).toContain('Mapa, uzel 2: id "a" je v mapě dvakrát.');
    expect(r.errors).toContain('Mapa, uzel 1: „odkaz“ "https://x.cz" musí být odkaz z osnovy (lekce:…, poznamka:… nebo pojem:…).');
    expect(r.errors.some((e) => e.startsWith('Mapa, vazba 1: „do“ "b" není uzel z „uzly“ ani odkaz z osnovy'))).toBe(true);
    expect(r.errors).toContain('Mapa, vazba 2: vazba nesmí vést z uzlu do sebe sama.');
    const typ = validateImportValue(mapFile({ uzly: [], vazby: [{ z: 'predmet', do: 'okruh:a', typ: 'zpusobuje' }] }));
    expect(typ.errors).toEqual(['Mapa, vazba 1: neznámý typ vazby "zpusobuje" – povolené jsou obsahuje, vede-k, predpoklad, priklad, protiklad, souvisi.']);
  });

  it('mapa ve verzi 4 = chyba s návodem; bez okruhů a bez mapy = chyba', () => {
    expect(validateImportValue({ ...mapFile({ uzly: [], vazby: [] }), verze: 4, okruhy: [{ nazev: 'A' }] }).errors).toContain(
      'Pole „mapa“ je jen ve formátu verze 5 – nastav "verze": 5.',
    );
    expect(validateImportValue({ verze: 5, predmet: 'X', okruhy: [] }).errors).toContain('Pole „okruhy“ musí obsahovat aspoň 1 položku.');
  });

  it('verze 1–4 beze změny: soubor verze 3 s lekcí projde', () => {
    const r = validateImportValue({ verze: 3, predmet: 'Bio', okruhy: [{ nazev: 'Buňka', lekce: [lessonL1()] }] });
    expect(r.errors).toEqual([]);
    expect(r.data?.mapa).toBeUndefined();
  });
});

describe('plán sloučení mapy', () => {
  const file = (extra: Record<string, unknown> = {}) => {
    const r = validateImportValue(
      mapFile(
        {
          uzly: [
            { id: 'energie', nazev: 'Energie', popis: 'Buňka platí ATP.', skupina: 'Buňka', odkaz: 'lekce:bio-l1' },
            { id: 'dychani', nazev: 'Dýchání', skupina: 'okruh:genetika', odkaz: 'lekce:neni' },
          ],
          vazby: [
            { z: 'energie', do: 'pojem:atp', typ: 'vede-k', popis: 'ukládá se do' },
            { z: 'dychani', do: 'energie', typ: 'vede-k' },
            { z: 'okruh:bunka', do: 'dychani', typ: 'obsahuje' },
            { z: 'energie', do: 'pojem:neexistuje', typ: 'souvisi' },
          ],
        },
        extra,
      ),
    );
    expect(r.errors).toEqual([]);
    return r.data!;
  };

  it('nový import: počty, vynechané odkazy jako varování, mapa jen do existujícího předmětu', () => {
    const plan = buildMergePlan(file(), existing());
    expect(plan.errors).toEqual([]);
    expect(plan.subject.existingId).toBe('s1');
    expect(plan.map?.counts).toEqual({ newNodes: 2, updatedNodes: 0, unchangedNodes: 0, newEdges: 3, updatedEdges: 0, unchangedEdges: 0 });
    expect(plan.map?.nodes[1]).toEqual({ action: 'new', fileId: 'dychani', title: 'Dýchání' });
    expect(plan.warnings).toEqual([
      'Mapa, uzel „Dýchání“: skupina „okruh:genetika“ není okruh předmětu – uzel bude bez skupiny.',
      'Mapa, uzel „Dýchání“: odkaz „lekce:neni“ není v osnově ani v souboru – uzel bude bez odkazu na výklad.',
      'Mapa, vazba 4 (energie → pojem:neexistuje): „pojem:neexistuje“ není v mapě, osnově ani v souboru – vazba se vynechá.',
    ]);
    expect(planHasChanges(plan)).toBe(true);
  });

  it('odkaz na okruh a lekci, které přibudou ve stejném souboru, je platný', () => {
    const plan = buildMergePlan(
      file({ okruhy: [{ nazev: 'Genetika', lekce: [{ ...lessonL1(), id: 'neni' }] }] }),
      existing(),
    );
    expect(plan.warnings.filter((w) => w.includes('Dýchání'))).toEqual([]);
  });

  it('opakovaný import: beze změny, změněný popis = aktualizace, ruční uzly se nepárují', () => {
    const stored: MapNode[] = [
      { id: 'm1', subjectId: 's1', origin: 'import', sourceKey: 'energie', title: 'Energie', description: 'Buňka platí ATP.', topicId: 't1', link: { kind: 'lesson', lessonId: 'l1' }, linkId: 'l1', x: 5, y: 6, updatedAt: 0 },
      { id: 'm2', subjectId: 's1', origin: 'import', sourceKey: 'dychani', title: 'Dýchání staré', updatedAt: 0 },
      { id: 'm3', subjectId: 's1', origin: 'manual', title: 'Energie', updatedAt: 0 },
    ];
    const edges: MapEdge[] = [
      { id: 'e1', subjectId: 's1', origin: 'import', sourceKey: 'energie>pojem:atp:vede-k', from: 'm1', to: 'a:p:s1:atp', type: 'leadsTo', label: 'ukládá se do', updatedAt: 0 },
      { id: 'e2', subjectId: 's1', origin: 'import', sourceKey: 'dychani>energie:vede-k', from: 'm2', to: 'm1', type: 'leadsTo', label: 'staré', updatedAt: 0 },
    ];
    const plan = buildMergePlan(file(), existing({ mapNodes: stored, mapEdges: edges }));
    expect(plan.map?.nodes.map((n) => [n.fileId, n.action, n.existingId])).toEqual([
      ['energie', 'unchanged', 'm1'],
      ['dychani', 'update', 'm2'],
    ]);
    expect(plan.map?.edges.map((e) => [e.sourceKey, e.action])).toEqual([
      ['energie>pojem:atp:vede-k', 'unchanged'],
      ['dychani>energie:vede-k', 'update'],
      ['okruh:bunka>dychani:obsahuje', 'new'],
    ]);
  });

  it('soubor jen s mapou patří i ke kurzu stejného názvu', () => {
    const r = validateImportValue({ verze: 5, predmet: 'Python', mapa: { uzly: [{ id: 'x', nazev: 'X' }], vazby: [{ z: 'predmet', do: 'x', typ: 'obsahuje' }] } });
    const plan = buildMergePlan(r.data!, existing());
    expect(plan.errors).toEqual([]);
    expect(plan.subject).toMatchObject({ existingId: 'c1', kind: 'course' });
  });
});
