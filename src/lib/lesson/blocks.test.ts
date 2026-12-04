import { describe, expect, it } from 'vitest';
import type { BlockResponse, LessonPage } from '../model';
import { explainTarget, hasUnansweredRequired, isAnswered, lessonResults, nextResponse, pageProgress, responseOutcome, scorePercent } from './blocks';

const resp = (blockKey: string, fields: Partial<BlockResponse>): BlockResponse => ({
  id: `l:${blockKey}`,
  lessonId: 'l',
  blockKey,
  kind: 'check',
  revealed: true,
  attempts: 1,
  answeredAt: 1,
  studyDay: '2026-12-01',
  ...fields,
});

const pages: LessonPage[] = [
  {
    id: 's1',
    title: 'První',
    blocks: [
      { type: 'text', content: 'Výklad' },
      { type: 'check', id: 'mcq', kind: 'mcq', question: 'Kde?', options: ['A', 'B'], correctIndex: 1, explanation: '…', required: true },
      { type: 'why', question: 'Proč?', answer: 'Protože.' },
    ],
  },
  {
    id: 's2',
    blocks: [
      { type: 'check', id: 'tf', kind: 'truefalse', question: 'Platí?', correctBool: false, explanation: '…', required: false },
      { type: 'check', id: 'open', kind: 'open', question: 'Vysvětli', answer: 'Vzor', explanation: '…', required: true },
      { type: 'ownWords', id: 'own', prompt: 'Vlastními slovy', model: 'Vzor' },
    ],
  },
];

describe('vyhodnocení bloků', () => {
  it('mcq a pravda/nepravda proti aktuálnímu bloku', () => {
    expect(responseOutcome(pages[0].blocks[1], resp('mcq', { answerIndex: 1 }))).toBe('correct');
    expect(responseOutcome(pages[0].blocks[1], resp('mcq', { answerIndex: 0, correct: true }))).toBe('wrong');
    expect(responseOutcome(pages[1].blocks[0], resp('tf', { answerBool: false }))).toBe('correct');
    expect(responseOutcome(pages[1].blocks[0], resp('tf', { answerBool: true }))).toBe('wrong');
    expect(responseOutcome(pages[1].blocks[0], undefined)).toBeNull();
  });

  it('otevřená otázka a vlastními slovy podle sebehodnocení', () => {
    expect(responseOutcome(pages[1].blocks[1], resp('open', { selfRating: 'ano' }))).toBe('correct');
    expect(responseOutcome(pages[1].blocks[2], resp('own', { selfRating: 'castecne' }))).toBe('partial');
    expect(responseOutcome(pages[1].blocks[2], resp('own', { selfRating: 'ne' }))).toBe('wrong');
    expect(responseOutcome(pages[1].blocks[1], resp('open', {}))).toBeNull();
    // otevřená otázka s odkrytým vzorem už je „zodpovězená“ (povinný blok)
    expect(isAnswered(pages[1].blocks[1], resp('open', {}))).toBe(true);
    expect(isAnswered(pages[1].blocks[1], resp('open', { revealed: false }))).toBe(false);
  });

  it('odhadni / proč / kroky jen hotovo', () => {
    expect(responseOutcome(pages[0].blocks[2], resp('s1-b2', { kind: 'why' }))).toBe('done');
    expect(responseOutcome(pages[0].blocks[2], resp('s1-b2', { kind: 'why', revealed: false }))).toBeNull();
    expect(responseOutcome(pages[0].blocks[0], resp('x', {}))).toBeNull();
  });
});

describe('povinný blok a stav stránky', () => {
  it('povinný blok bez odpovědi blokuje další stránku, i špatná odpověď stačí', () => {
    expect(hasUnansweredRequired(pages[0], new Map())).toBe(true);
    expect(hasUnansweredRequired(pages[0], new Map([['mcq', resp('mcq', { answerIndex: 0 })]]))).toBe(false);
    expect(hasUnansweredRequired({ id: 'x', blocks: [{ type: 'text', content: 'a' }] }, new Map())).toBe(false);
  });

  it('stav stránky v obsahu', () => {
    expect(pageProgress({ id: 'x', blocks: [{ type: 'text', content: 'a' }] }, new Map())).toBe('none');
    expect(pageProgress(pages[0], new Map())).toBe('todo');
    expect(pageProgress(pages[0], new Map([['mcq', resp('mcq', { answerIndex: 0 })]]))).toBe('started');
    expect(pageProgress(pages[0], new Map([['mcq', resp('mcq', { answerIndex: 0 })], ['s1-b2', resp('s1-b2', { kind: 'why' })]]))).toBe('done');
  });
});

describe('skóre lekce', () => {
  it('(správně + ½ částečně) / zodpovězené známkované bloky a seznam k zopakování', () => {
    const r = lessonResults(
      pages,
      new Map([
        ['mcq', resp('mcq', { answerIndex: 1 })],
        ['tf', resp('tf', { answerBool: true })],
        ['own', resp('own', { selfRating: 'castecne' })],
        ['s1-b2', resp('s1-b2', { kind: 'why' })],
      ]),
    );
    expect(r.checks).toEqual({ answered: 2, correct: 1, total: 3 });
    expect(r.ownWords).toEqual({ ano: 0, castecne: 1, ne: 0 });
    expect(r.score).toBeCloseTo(1.5 / 3);
    expect(scorePercent(r.score)).toBe(50);
    expect(r.revisit.map((x) => [x.blockKey, x.pageTitle, x.outcome])).toEqual([
      ['tf', 'Stránka 2', 'wrong'],
      ['own', 'Stránka 2', 'partial'],
    ]);
  });

  it('bez odpovědí není skóre', () => {
    expect(lessonResults(pages, new Map()).score).toBeNull();
    expect(scorePercent(null)).toBeNull();
  });
});

describe('ukládání odpovědi', () => {
  const input = { lessonId: 'l', blockKey: 'mcq', kind: 'check' as const };

  it('první odpověď = pokus 1', () => {
    const r = nextResponse(undefined, input, { answerIndex: 0, correct: false, revealed: true }, true, 5, '2026-12-01');
    expect(r).toEqual({ id: 'l:mcq', lessonId: 'l', blockKey: 'mcq', kind: 'check', answerIndex: 0, correct: false, revealed: true, attempts: 1, answeredAt: 5, studyDay: '2026-12-01' });
  });

  it('nový pokus přepíše odpověď a zvýší počet pokusů', () => {
    const prev = nextResponse(undefined, { ...input, kind: 'ownWords' }, { answerText: 'a', revealed: true }, true, 5, '2026-12-01');
    const rated = nextResponse(prev, { ...input, kind: 'ownWords' }, { selfRating: 'ne' }, false, 6, '2026-12-01');
    expect(rated).toMatchObject({ answerText: 'a', selfRating: 'ne', attempts: 1, answeredAt: 6 });
    const again = nextResponse(rated, { ...input, kind: 'ownWords' }, { answerText: 'b', revealed: true }, true, 7, '2026-12-02');
    expect(again).toMatchObject({ answerText: 'b', attempts: 2, studyDay: '2026-12-02' });
    expect(again.selfRating).toBeUndefined();
  });
});

describe('Vysvětlit znovu', () => {
  const lessons = new Map([['l1', { id: 'l1', pages: [{ id: 'a' }, { id: 'b' }] }]]);
  it('stránka existuje / smazaná / lekce smazaná / bez vazby', () => {
    expect(explainTarget({ lessonId: 'l1', lessonPageId: 'b' }, lessons)).toEqual({ lessonId: 'l1', pageIndex: 1 });
    expect(explainTarget({ lessonId: 'l1', lessonPageId: 'zmizela' }, lessons)).toEqual({ lessonId: 'l1', pageIndex: 0 });
    expect(explainTarget({ lessonId: 'l1' }, lessons)).toEqual({ lessonId: 'l1', pageIndex: 0 });
    expect(explainTarget({ lessonId: 'pryc' }, lessons)).toBeNull();
    expect(explainTarget({}, lessons)).toBeNull();
  });
});
