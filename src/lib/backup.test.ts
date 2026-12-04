import { describe, expect, it } from 'vitest';
import { backupFileName, backupSummary, createBackup, parseBackupText, SCHEMA_VERSION } from './backup';
import { SAMPLE_BACKUP_DATA } from './backup.fixture';

const NOW = new Date(2026, 3, 9, 15, 30).getTime();

describe('záloha', () => {
  it('název souboru', () => {
    expect(backupFileName(NOW)).toBe('studijni-zaloha-2026-04-09.json');
  });

  it('export → načtení vrátí identická data', () => {
    const backup = createBackup(SAMPLE_BACKUP_DATA, NOW);
    expect(backup.format).toBe('studijni-zaloha');
    expect(backup.verzeSchematu).toBe(SCHEMA_VERSION);
    const parsed = parseBackupText(JSON.stringify(backup));
    expect(parsed.errors).toEqual([]);
    expect(parsed.backup?.data).toEqual(SAMPLE_BACKUP_DATA);
    expect(backupSummary(parsed.backup!.data)).toMatchObject({ subjects: 1, cards: 3, reviewLogs: 1 });
  });

  it('migrace starší verze zálohy', () => {
    // Simulace: verze 0 neměla tabulku examAttempts a karty měly „otazka“ místo „question“.
    const old = {
      format: 'studijni-zaloha',
      verzeSchematu: 0,
      exportovano: '2025-01-01T00:00:00.000Z',
      data: { ...SAMPLE_BACKUP_DATA, examAttempts: undefined, cards: SAMPLE_BACKUP_DATA.cards.map(({ question, ...rest }) => ({ ...rest, otazka: question })) },
    };
    const migrations = {
      0: (data: Record<string, unknown>) => ({
        ...data,
        examAttempts: [],
        cards: (data.cards as Record<string, unknown>[]).map(({ otazka, ...rest }) => ({ ...rest, question: otazka })),
      }),
    };
    const parsed = parseBackupText(JSON.stringify(old), { schemaVersion: 1, migrations });
    expect(parsed.errors).toEqual([]);
    expect(parsed.migratedFrom).toBe(0);
    expect(parsed.backup?.data.cards[0].question).toBe('Q');
    expect(parsed.backup?.data.examAttempts).toEqual([]);
  });

  it('stará záloha verze 1 (bez obrázků) se převede na aktuální verzi', () => {
    const v1 = {
      format: 'studijni-zaloha',
      verzeSchematu: 1,
      exportovano: '2026-01-01T00:00:00.000Z',
      data: {
        ...SAMPLE_BACKUP_DATA,
        images: undefined,
        topicImages: undefined,
        lessons: undefined,
        lessonProgress: undefined,
        blockResponses: undefined,
        lessonActivity: undefined,
        subjects: SAMPLE_BACKUP_DATA.subjects.map(({ style: _s, ...x }) => x),
        notes: SAMPLE_BACKUP_DATA.notes.map(({ imageRefs: _r, ...n }) => ({ ...n, content: '# x' })),
        cards: SAMPLE_BACKUP_DATA.cards.map(({ imageRefs: _r, lessonId: _l, lessonPageId: _p, ...c }) => c),
      },
    };
    const parsed = parseBackupText(JSON.stringify(v1));
    expect(parsed.errors).toEqual([]);
    expect(parsed.migratedFrom).toBe(1);
    expect(parsed.backup?.verzeSchematu).toBe(SCHEMA_VERSION);
    expect(parsed.backup?.data.lessons).toEqual([]);
    expect(parsed.backup?.data.cards.every((c) => Array.isArray(c.imageRefs) && c.imageRefs.length === 0)).toBe(true);
    expect(parsed.backup?.data.images).toEqual([]);
  });

  it('záloha verze 2 (bez lekcí) se převede na verzi 3 beze změny dat', () => {
    const { lessons: _a, lessonProgress: _b, blockResponses: _c, lessonActivity: _d, ...rest } = SAMPLE_BACKUP_DATA;
    const v2 = {
      format: 'studijni-zaloha',
      verzeSchematu: 2,
      exportovano: '2026-01-01T00:00:00.000Z',
      data: {
        ...rest,
        subjects: rest.subjects.map(({ style: _s, ...x }) => x),
        cards: rest.cards.map(({ lessonId: _l, lessonPageId: _p, ...c }) => c),
      },
    };
    const parsed = parseBackupText(JSON.stringify(v2));
    expect(parsed.errors).toEqual([]);
    expect(parsed.migratedFrom).toBe(2);
    expect(parsed.backup?.verzeSchematu).toBe(3);
    expect(parsed.backup?.data.lessons).toEqual([]);
    expect(parsed.backup?.data.lessonProgress).toEqual([]);
    expect(parsed.backup?.data.blockResponses).toEqual([]);
    expect(parsed.backup?.data.lessonActivity).toEqual([]);
    expect(parsed.backup?.data.cards).toHaveLength(3);
    expect(parsed.backup?.data.images).toEqual(SAMPLE_BACKUP_DATA.images);
  });

  it('chybějící migrace = srozumitelná chyba', () => {
    const old = { format: 'studijni-zaloha', verzeSchematu: 0, exportovano: 'x', data: {} };
    expect(parseBackupText(JSON.stringify(old), { schemaVersion: 1, migrations: {} }).errors[0]).toMatch(/Chybí migrace/);
  });

  it('novější verze, cizí soubor, poškozená data', () => {
    expect(parseBackupText(JSON.stringify({ ...createBackup(SAMPLE_BACKUP_DATA, NOW), verzeSchematu: 99 })).errors[0]).toMatch(/novější verze/);
    expect(parseBackupText('{"verze":1,"predmet":"x","okruhy":[]}').errors[0]).toMatch(/není záloha/);
    expect(parseBackupText('nesmysl').errors[0]).toMatch(/není platný JSON/);
    const broken = createBackup({ ...SAMPLE_BACKUP_DATA, cards: [{ id: 'x' } as never] }, NOW);
    expect(parseBackupText(JSON.stringify(broken)).errors[0]).toMatch(/poškozená: cards\.0/);
  });
});
