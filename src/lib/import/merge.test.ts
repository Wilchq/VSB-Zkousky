import { describe, expect, it } from 'vitest';
import type { Card, Subject, Topic } from '../model';
import type { ImportFile } from './format';
import { buildMergePlan, planHasChanges, type ExistingData } from './merge';

const subject = (id: string, name: string): Subject => ({ id, name, color: 'blue', kind: 'subject', isSample: false, createdAt: 0 });
const topic = (id: string, subjectId: string, name: string, order = 0): Topic => ({ id, subjectId, name, order });
const flash = (id: string, topicId: string, question: string, answer: string, sourceKey?: string): Card => ({
  id,
  topicId,
  type: 'flashcard',
  question,
  answer,
  tags: [],
  starred: false,
  imageRefs: [],
  sourceKey,
  createdAt: 0,
  updatedAt: 0,
});

const empty: ExistingData = { subjects: [], topics: [], cards: [], notes: [] };

const file = (okruhy: ImportFile['okruhy'], predmet = 'Biologie'): ImportFile => ({ verze: 1, predmet, okruhy });

describe('plán sloučení', () => {
  it('vše nové do prázdné databáze', () => {
    const plan = buildMergePlan(
      file([{ nazev: 'Buňka', poznamky: [{ nadpis: 'N', obsah: 'x' }], karty: [{ typ: 'flashcard', otazka: 'Q', odpoved: 'A' }] }]),
      empty,
    );
    expect(plan.subject.existingId).toBeUndefined();
    expect(plan.topics[0].existingId).toBeUndefined();
    expect(plan.totals).toMatchObject({ newCards: 1, newNotes: 1, updatedCards: 0 });
    expect(planHasChanges(plan)).toBe(true);
  });

  it('páruje předmět a okruh podle názvu bez ohledu na velikost písmen a mezery, diakritiku rozlišuje', () => {
    const existing: ExistingData = {
      ...empty,
      subjects: [subject('s1', 'Biologie')],
      topics: [topic('t1', 's1', 'Buněčné dýchání'), topic('t2', 's1', 'Bunka')],
    };
    const plan = buildMergePlan(file([{ nazev: '  buněčné   DÝCHÁNÍ ' }, { nazev: 'Buňka' }], ' BIOLOGIE '), existing);
    expect(plan.subject.existingId).toBe('s1');
    expect(plan.subject.name).toBe('Biologie');
    expect(plan.topics[0].existingId).toBe('t1');
    expect(plan.topics[1].existingId).toBeUndefined(); // „Bunka“ ≠ „Buňka“
  });

  it('okruh se stejným názvem jen v jiném předmětu je nový', () => {
    const existing: ExistingData = { ...empty, subjects: [subject('s1', 'Chemie')], topics: [topic('t1', 's1', 'Buňka')] };
    const plan = buildMergePlan(file([{ nazev: 'Buňka' }]), existing);
    expect(plan.subject.existingId).toBeUndefined();
    expect(plan.topics[0].existingId).toBeUndefined();
  });

  it('páruje karty podle id i podle otázky; beze změny / aktualizace', () => {
    const existing: ExistingData = {
      ...empty,
      subjects: [subject('s1', 'Biologie')],
      topics: [topic('t1', 's1', 'Buňka')],
      cards: [
        flash('c1', 't1', 'Co je mitochondrie?', 'Elektrárna buňky'),
        flash('c2', 't1', 'Stará otázka', 'X', 'bio-bunka-2'),
        flash('c3', 't1', 'Co je ribozom?', 'Syntéza bílkovin'),
      ],
    };
    const plan = buildMergePlan(
      file([
        {
          nazev: 'buňka',
          karty: [
            { typ: 'flashcard', otazka: '  co je MITOCHONDRIE? ', odpoved: 'Organela buněčného dýchání' },
            { id: 'bio-bunka-2', typ: 'flashcard', otazka: 'Nová formulace', odpoved: 'X' },
            { typ: 'flashcard', otazka: 'Co je ribozom?', odpoved: 'Syntéza bílkovin' },
            { typ: 'flashcard', otazka: 'Co je lysozom?', odpoved: 'Trávení' },
          ],
        },
      ]),
      existing,
    );
    const cards = plan.topics[0].cards;
    expect(cards[0]).toMatchObject({ action: 'update', existingId: 'c1' });
    expect(cards[1]).toMatchObject({ action: 'update', existingId: 'c2', sourceKey: 'bio-bunka-2' });
    expect(cards[2]).toMatchObject({ action: 'unchanged', existingId: 'c3' });
    expect(cards[3]).toMatchObject({ action: 'new' });
    expect(plan.totals).toMatchObject({ newCards: 1, updatedCards: 2, unchangedCards: 1 });
  });

  it('karta podle id se najde i v jiném okruhu (přesun)', () => {
    const existing: ExistingData = {
      ...empty,
      subjects: [subject('s1', 'Biologie')],
      topics: [topic('t1', 's1', 'A'), topic('t2', 's1', 'B')],
      cards: [flash('c1', 't1', 'Q', 'A', 'bio-1')],
    };
    const plan = buildMergePlan(file([{ nazev: 'B', karty: [{ id: 'bio-1', typ: 'flashcard', otazka: 'Q', odpoved: 'A' }] }]), existing);
    expect(plan.topics[0].cards[0]).toMatchObject({ action: 'update', existingId: 'c1' });
  });

  it('poznámky podle id, jinak podle nadpisu', () => {
    const existing: ExistingData = {
      ...empty,
      subjects: [subject('s1', 'Biologie')],
      topics: [topic('t1', 's1', 'A')],
      notes: [
        { id: 'n1', topicId: 't1', title: 'Shrnutí', content: 'old', imageRefs: [], updatedAt: 0 },
        { id: 'n2', topicId: 't1', title: 'Jiná', content: 'x', sourceKey: 'bio-p2', imageRefs: [], updatedAt: 0 },
      ],
    };
    const plan = buildMergePlan(
      file([
        {
          nazev: 'A',
          poznamky: [
            { nadpis: 'shrnutí', obsah: 'new' },
            { id: 'bio-p2', nadpis: 'Přejmenovaná', obsah: 'x' },
            { nadpis: 'Nová', obsah: 'y' },
          ],
        },
      ]),
      existing,
    );
    expect(plan.topics[0].notes.map((n) => [n.action, n.existingId])).toEqual([
      ['update', 'n1'],
      ['update', 'n2'],
      ['new', undefined],
    ]);
  });

  it('opakovaný import stejného souboru = vše beze změny', () => {
    const existing: ExistingData = {
      subjects: [subject('s1', 'Biologie')],
      topics: [topic('t1', 's1', 'A')],
      cards: [flash('c1', 't1', 'Q', 'A')],
      notes: [{ id: 'n1', topicId: 't1', title: 'N', content: 'x', imageRefs: [], updatedAt: 0 }],
    };
    const plan = buildMergePlan(file([{ nazev: 'A', poznamky: [{ nadpis: 'N', obsah: 'x' }], karty: [{ typ: 'flashcard', otazka: 'Q', odpoved: 'A' }] }]), existing);
    expect(plan.totals).toMatchObject({ newCards: 0, updatedCards: 0, unchangedCards: 1, newNotes: 0, updatedNotes: 0, unchangedNotes: 1 });
    expect(planHasChanges(plan)).toBe(false);
  });

  it('cílový předmět místo názvu ze souboru', () => {
    const existing: ExistingData = { ...empty, subjects: [subject('s1', 'Biologie I'), subject('s2', 'Biologie')] };
    expect(buildMergePlan(file([{ nazev: 'A' }]), existing, { targetSubjectId: 's1' }).subject.existingId).toBe('s1');
  });

  it('dvě stejné otázky v souboru nespárují stejnou kartu dvakrát', () => {
    const existing: ExistingData = { ...empty, subjects: [subject('s1', 'Biologie')], topics: [topic('t1', 's1', 'A')], cards: [flash('c1', 't1', 'Q', 'A')] };
    const plan = buildMergePlan(
      file([{ nazev: 'A', karty: [{ typ: 'flashcard', otazka: 'Q', odpoved: 'A' }, { typ: 'flashcard', otazka: 'Q', odpoved: 'B' }] }]),
      existing,
    );
    expect(plan.topics[0].cards.map((c) => c.action)).toEqual(['unchanged', 'new']);
  });
});

describe('doplňovačka v importu', () => {
  const text = 'Hlavní město {{Francie}} je {{Paříž}}.';
  const cloze = (id: string, clozeIndex: number, sourceKey?: string): Card => ({
    id,
    topicId: 't1',
    type: 'cloze',
    question: text,
    clozeIndex,
    tags: [],
    starred: false,
    imageRefs: [],
    sourceKey,
    createdAt: 0,
    updatedAt: 0,
  });
  const existing: ExistingData = { ...empty, subjects: [subject('s1', 'Biologie')], topics: [topic('t1', 's1', 'Buňka')] };

  it('každá mezera je nová karta s klíčem id#n', () => {
    const plan = buildMergePlan({ ...file([{ nazev: 'Buňka', karty: [{ id: 'geo-1', typ: 'doplnovacka', text }] }]), verze: 3 }, empty);
    expect(plan.totals.newCards).toBe(2);
    expect(plan.topics[0].cards.map((c) => [c.sourceKey, c.content.type === 'cloze' && c.content.clozeIndex])).toEqual([
      ['geo-1#1', 1],
      ['geo-1#2', 2],
    ]);
  });

  it('opakovaný import páruje mezery podle klíče i podle textu a pozice', () => {
    const byKey = buildMergePlan(
      { ...file([{ nazev: 'Buňka', karty: [{ id: 'geo-1', typ: 'doplnovacka', text }] }]), verze: 3 },
      { ...existing, cards: [cloze('c1', 1, 'geo-1#1'), cloze('c2', 2, 'geo-1#2')] },
    );
    expect(byKey.totals).toMatchObject({ newCards: 0, unchangedCards: 2 });
    const byText = buildMergePlan({ ...file([{ nazev: 'Buňka', karty: [{ typ: 'doplnovacka', text }] }]), verze: 3 }, { ...existing, cards: [cloze('c2', 2), cloze('c1', 1)] });
    expect(byText.topics[0].cards.map((c) => c.existingId)).toEqual(['c1', 'c2']);
    expect(byText.totals.unchangedCards).toBe(2);
  });

  it('přidaná mezera = nová karta, stávající zůstanou', () => {
    const plan = buildMergePlan(
      { ...file([{ nazev: 'Buňka', karty: [{ id: 'geo-1', typ: 'doplnovacka', text: `${text} Leží na {{Seině}}.` }] }]), verze: 3 },
      { ...existing, cards: [cloze('c1', 1, 'geo-1#1'), cloze('c2', 2, 'geo-1#2')] },
    );
    expect(plan.totals).toMatchObject({ newCards: 1, updatedCards: 2 });
  });
});
