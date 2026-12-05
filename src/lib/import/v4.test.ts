import { describe, expect, it } from 'vitest';
import type { Subject, Topic } from '../model';
import { importBlockToModel } from './convert';
import { buildMergePlan, mergeCourseInfo, planHasChanges, type ExistingData } from './merge';
import { parseImportText, validateImportValue } from './parse';
import { courseL1, v4File } from './v4.fixture';

const parse = (value: unknown) => validateImportValue(value);
type Json = Record<string, unknown>;

describe('formát verze 4 – kurz', () => {
  it('platný kurz projde a zachová objekt kurz i blok ukol', () => {
    const r = parse(v4File());
    expect(r.errors).toEqual([]);
    expect(r.data?.kurz).toEqual({
      varianta: 'Praktická',
      popis: 'Základy Pythonu přes malé úlohy.',
      cil: ['psát krátké skripty'],
      zdroje: [{ nazev: 'Python tutorial', url: 'https://docs.python.org/3/tutorial/', popis: 'Oficiální úvod.' }],
    });
    const block = r.data?.okruhy[0].lekce?.[0].stranky[0].bloky[2];
    expect(block).toEqual({ typ: 'ukol', id: 'ukol-soucet', zadani: 'Sečti `a = 2` a `b = 5` a výsledek vypiš.', napoveda: 'Použij `print`.', reseni: '```python\na = 2\nb = 5\nprint(a + b)\n```' });
  });

  it('verze 1–3 se nemění: v3 soubor bez kurzu projde jako dřív', () => {
    const { kurz: _k, ...rest } = v4File();
    const lesson = courseL1();
    lesson.stranky[0].bloky = lesson.stranky[0].bloky.filter((b) => b.typ !== 'ukol');
    const r = parse({ ...rest, verze: 3, okruhy: [{ nazev: 'A', lekce: [lesson] }] });
    expect(r.errors).toEqual([]);
    expect(r.data?.kurz).toBeUndefined();
  });

  it('kurz a ukol ve verzi 3 = chyba s návodem', () => {
    const r = parse({ ...v4File(), verze: 3 });
    expect(r.errors).toContain('Pole „kurz“ je jen ve formátu verze 4 – nastav "verze": 4.');
    expect(r.errors).toContain('Okruh 1 („1 – Základy“), lekce 1 („Proměnné a typy“), stránka 1, blok 3: blok „ukol“ je jen ve formátu verze 4 – nastav "verze": 4.');
  });

  it('zdroj kurzu musí mít adresu https', () => {
    const base = v4File();
    const kurz = { ...(base.kurz as Json), zdroje: [{ nazev: 'A', url: 'http://x.cz' }, { nazev: 'B', url: 'javascript:alert(1)' }, { nazev: 'C', url: 'docs.python.org' }] };
    const r = parse({ ...base, kurz });
    expect(r.errors).toContain('Kurz, zdroj 1: „url“ "http://x.cz" musí být celá adresa začínající https://.');
    expect(r.errors).toContain('Kurz, zdroj 2: „url“ "javascript:alert(1)" musí být celá adresa začínající https://.');
    expect(r.errors).toContain('Kurz, zdroj 3: „url“ "docs.python.org" musí být celá adresa začínající https://.');
  });

  it('chybějící pole kurzu a prázdné cíle', () => {
    const r = parse({ ...v4File(), kurz: { varianta: ' ', cil: [], zdroje: [] } });
    expect(r.errors).toContain('Kurz: pole „varianta“ nesmí být prázdné.');
    expect(r.errors).toContain('Kurz: chybí povinné pole „popis“.');
    expect(r.errors).toContain('Kurz: pole „cil“ musí obsahovat aspoň 1 položku.');
    expect(r.errors).toContain('Kurz: pole „zdroje“ musí obsahovat aspoň 1 položku.');
  });

  it('zdroj lekce / karty s jinou adresou než http(s) = chyba, adresa bez oddělovače = varování', () => {
    const base = v4File();
    const lesson = { ...courseL1(), zdroj: 'Zlo – javascript:alert(1)' };
    const okruhy = [{ nazev: 'A', lekce: [lesson], karty: [{ typ: 'flashcard', otazka: 'Q', odpoved: 'A', zdroj: 'Docs https://x.cz' }] }];
    const bad = parse({ ...base, okruhy });
    expect(bad.errors).toContain('Okruh 1 („A“), lekce 1 („Proměnné a typy“): zdroj nesmí obsahovat adresu typu „javascript:“ – povolené jsou jen odkazy http(s).');
    const ok = parse({ ...base, okruhy: [{ ...okruhy[0], lekce: [courseL1()] }] });
    expect(ok.errors).toEqual([]);
    expect(ok.warnings).toContain('Okruh 1 („A“), karta 1: odkaz ve zdroji se nezobrazí jako odkaz – zapiš ho jako „https://…“ nebo „Název – https://…“.');
  });

  it('blok ukol vyžaduje zadání a řešení; nápověda nesmí být prázdná', () => {
    const lesson = courseL1();
    (lesson.stranky[0].bloky as Json[]).push({ typ: 'ukol', id: 'u2', zadani: 'x', napoveda: ' ' });
    const r = parse({ ...v4File(), okruhy: [{ nazev: 'A', lekce: [lesson] }] });
    expect(r.errors).toContain('Okruh 1 („A“), lekce 1 („Proměnné a typy“), stránka 1, blok 5: blok „ukol“ vyžaduje pole „reseni“.');
    expect(r.errors).toContain('Okruh 1 („A“), lekce 1 („Proměnné a typy“), stránka 1, blok 5: pole „napoveda“ nesmí být prázdné (nebo ho vynech).');
  });

  it('neznámé pole v kurzu = varování', () => {
    const base = v4File();
    const r = parse({ ...base, kurz: { ...(base.kurz as Json), autor: 'X' } });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toContain('Kurz: neznámé pole „autor“ bude ignorováno.');
  });

  it('JSON z chatu v bloku kódu projde celý', () => {
    const text = 'Tady je kurz:\n```json\n' + JSON.stringify(v4File(), null, 2) + '\n```\n5 lekcí.';
    expect(parseImportText(text).errors).toEqual([]);
  });

  it('blok ukol → model task (bez prázdné nápovědy)', () => {
    expect(importBlockToModel({ typ: 'ukol', id: 'u', zadani: 'Z', reseni: 'R' })).toEqual({ type: 'task', id: 'u', prompt: 'Z', solution: 'R' });
    expect(importBlockToModel({ typ: 'ukol', zadani: 'Z', napoveda: 'N', reseni: 'R' })).toEqual({ type: 'task', prompt: 'Z', hint: 'N', solution: 'R' });
  });
});

const subject = (id: string, name: string, extra: Partial<Subject> = {}): Subject => ({ id, name, color: 'blue', kind: 'subject', isSample: false, createdAt: 0, ...extra });
const topic = (id: string, subjectId: string, name: string): Topic => ({ id, subjectId, name, order: 0 });
const empty: ExistingData = { subjects: [], topics: [], cards: [], notes: [], lessons: [] };
const fileOf = (value: unknown) => {
  const r = parse(value);
  if (!r.data) throw new Error(r.errors.join('\n'));
  return r.data;
};

describe('plán sloučení kurzu', () => {
  it('nový kurz: druh course, údaje kurzu s opakováním zapnutým', () => {
    const plan = buildMergePlan(fileOf(v4File()), empty);
    expect(plan.errors).toEqual([]);
    expect(plan.subject).toEqual({ name: 'Python od nuly', kind: 'course' });
    expect(plan.course?.info).toEqual({
      variant: 'Praktická',
      description: 'Základy Pythonu přes malé úlohy.',
      goals: ['psát krátké skripty'],
      sources: [{ name: 'Python tutorial', url: 'https://docs.python.org/3/tutorial/', description: 'Oficiální úvod.' }],
      inReview: true,
    });
    expect(plan.totals).toMatchObject({ newLessons: 1, newCards: 2 });
  });

  it('kolize názvu: kurz vs. existující předmět = chyba, nic se nemíchá', () => {
    const plan = buildMergePlan(fileOf(v4File({ predmet: ' python OD nuly ' })), { ...empty, subjects: [subject('s1', 'Python od nuly')] });
    expect(plan.errors).toEqual(['„Python od nuly“ už v aplikaci existuje jako předmět, soubor je kurz. Kurz a předmět se nemíchají – v JSONu změň „predmet“ na jiný název.']);
  });

  it('kolize názvu: předmět vs. existující kurz = chyba', () => {
    const { kurz: _k, ...rest } = v4File();
    const plan = buildMergePlan(fileOf({ ...rest, verze: 3, okruhy: [{ nazev: 'A', karty: [{ typ: 'flashcard', otazka: 'Q', odpoved: 'A' }] }] }), {
      ...empty,
      subjects: [subject('c1', 'Python od nuly', { kind: 'course' })],
    });
    expect(plan.errors[0]).toMatch(/existuje jako kurz, soubor je předmět/);
  });

  it('import do vybraného cíle jiného druhu = chyba', () => {
    const plan = buildMergePlan(fileOf(v4File()), { ...empty, subjects: [subject('s1', 'Biologie')] }, { targetSubjectId: 's1' });
    expect(plan.errors[0]).toMatch(/Soubor je kurz, ale vybraný cíl „Biologie“ je předmět/);
  });

  it('další část kurzu doplní existující kurz: nové lekce, zdroje bez duplicit, opakování zůstane', () => {
    const existingCourse = subject('c1', 'Python od nuly', {
      kind: 'course',
      course: { variant: 'Praktická', description: 'Starý popis.', goals: ['x'], sources: [{ name: 'Python tutorial', url: 'https://docs.python.org/3/tutorial' }], inReview: false },
    });
    const base = v4File();
    const kurz = { ...(base.kurz as Json), zdroje: [{ nazev: 'Duplicitní', url: 'https://docs.python.org/3/tutorial/' }, { nazev: 'Real Python', url: 'https://realpython.com/' }] };
    const plan = buildMergePlan(fileOf({ ...base, kurz }), { ...empty, subjects: [existingCourse], topics: [topic('t1', 'c1', '1 – Základy')] });
    expect(plan.errors).toEqual([]);
    expect(plan.subject).toEqual({ name: 'Python od nuly', existingId: 'c1', kind: 'course' });
    expect(plan.topics[0].existingId).toBe('t1');
    expect(plan.course?.newSources).toBe(1);
    expect(plan.course?.info.sources.map((s) => s.name)).toEqual(['Python tutorial', 'Real Python']);
    expect(plan.course?.info.inReview).toBe(false);
    expect(plan.course?.changed).toBe(true);
  });

  it('stejný kurz podruhé = beze změny', () => {
    const info = mergeCourseInfo(undefined, fileOf(v4File()).kurz!).info;
    const existing: ExistingData = { ...empty, subjects: [subject('c1', 'Python od nuly', { kind: 'course', course: info, style: 'porozumeni' })] };
    const plan = buildMergePlan(fileOf(v4File({ okruhy: [{ nazev: 'X' }] })), existing);
    expect(plan.course?.changed).toBe(false);
    expect(planHasChanges({ ...plan, topics: [] })).toBe(false);
  });
});
