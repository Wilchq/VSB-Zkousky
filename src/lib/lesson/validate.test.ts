import { describe, expect, it } from 'vitest';
import type { LessonContent } from '../model';
import { changeCheckKind, emptyLessonContent, lessonBlockIds, moveItem, newBlock, newPage, normalizeLessonContent, removeAt, uniqueId } from './edit';
import { allowedPrerequisites, issuesAt, validateLessonContent } from './validate';

const valid: LessonContent = {
  title: 'Energie',
  goals: ['vysvětlit ATP'],
  difficulty: 1,
  pages: [
    { id: 'a', blocks: [{ type: 'text', content: 'Výklad' }] },
    {
      id: 'b',
      blocks: [
        { type: 'check', id: 'k1', kind: 'mcq', question: 'Kde?', options: ['A', 'B'], correctIndex: 1, explanation: 'Proto.', required: true },
        { type: 'terms', terms: [{ term: 'ATP', meaning: 'nosič', pageId: 'a' }] },
      ],
    },
  ],
};

describe('kontrola lekce v editoru', () => {
  it('platná lekce nemá chyby', () => {
    expect(validateLessonContent(valid)).toEqual([]);
  });

  it('chyby u polí lekce, stránek a bloků', () => {
    const bad: LessonContent = {
      ...valid,
      title: ' ',
      goals: [],
      minutes: 100,
      pages: [
        { id: 'a', blocks: [] },
        { id: 'a', blocks: [{ type: 'check', id: 'X', kind: 'mcq', question: '', options: ['A', 'A'], correctIndex: 5, explanation: 'e', required: false }] },
        { id: 'c', blocks: [{ type: 'steps', steps: [{ content: 'x', why: '' }] }, { type: 'terms', terms: [{ term: 't', meaning: 'm', pageId: 'zadna' }] }] },
      ],
    };
    const paths = validateLessonContent(bad).map((i) => i.path);
    expect(paths).toEqual(
      expect.arrayContaining([
        'title',
        'goals',
        'minutes',
        'pages.1.id',
        'pages.0.blocks',
        'pages.1.blocks.0.id',
        'pages.1.blocks.0.question',
        'pages.1.blocks.0.options',
        'pages.1.blocks.0.correctIndex',
        'pages.2.blocks.0.steps',
        'pages.2.blocks.1.terms',
      ]),
    );
    expect(issuesAt(validateLessonContent(bad), 'pages.2').length).toBe(3);
  });

  it('limity stránek a bloků', () => {
    const many: LessonContent = { ...valid, pages: Array.from({ length: 31 }, (_, i) => ({ id: `p${i}`, blocks: [{ type: 'text' as const, content: 'x' }] })) };
    expect(validateLessonContent(many).map((i) => i.path)).toEqual(['pages']);
  });
});

describe('předpoklady bez kruhu', () => {
  it('nedovolí lekci samotnou ani lekce, které na ní závisí', () => {
    const lessons = [
      { id: 'a', prerequisites: [] },
      { id: 'b', prerequisites: ['a'] },
      { id: 'c', prerequisites: ['b'] },
      { id: 'd', prerequisites: [] },
    ];
    expect([...allowedPrerequisites('a', lessons)].sort()).toEqual(['d']);
    expect([...allowedPrerequisites('c', lessons)].sort()).toEqual(['a', 'b', 'd']);
  });
});

describe('pomocné funkce editoru', () => {
  it('nové bloky a stránky s unikátním id', () => {
    expect(uniqueId('odhad', new Set(['odhad-1']))).toBe('odhad-2');
    expect(newBlock('estimate', lessonBlockIds(valid))).toMatchObject({ type: 'estimate', id: 'odhad-1' });
    expect(newBlock('check', new Set(['kontrola-1']))).toMatchObject({ id: 'kontrola-2', kind: 'mcq' });
    expect(newBlock('text')).toEqual({ type: 'text', content: '' });
    expect(newPage([{ id: 'stranka-1' }]).id).toBe('stranka-2');
    expect(validateLessonContent(emptyLessonContent()).map((i) => i.path)).toEqual(['title', 'goals', 'pages.0.blocks.0.content']);
  });

  it('posun, odebrání a změna druhu kontroly', () => {
    expect(moveItem([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
    expect(removeAt([1, 2, 3], 1)).toEqual([1, 3]);
    const mcq = newBlock('check') as Extract<ReturnType<typeof newBlock>, { type: 'check' }>;
    const tf = changeCheckKind({ ...mcq, question: 'Q' }, 'truefalse');
    expect(tf).toMatchObject({ kind: 'truefalse', question: 'Q', correctBool: true });
    expect(changeCheckKind(tf, 'open')).toMatchObject({ kind: 'open', answer: '' });
  });

  it('úklid před uložením', () => {
    expect(normalizeLessonContent({ ...valid, title: ' Energie ', reason: ' ', source: ' P2 ', pages: [{ id: 'a', title: ' ', blocks: [] }] })).toEqual({
      title: 'Energie',
      goals: ['vysvětlit ATP'],
      difficulty: 1,
      source: 'P2',
      pages: [{ id: 'a', blocks: [] }],
    });
  });
});
