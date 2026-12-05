import { describe, expect, it } from 'vitest';
import { buildCourseOutline, buildCoursePrompt, buildModulePrompt, COURSE_PROMPT_TEMPLATE, courseFormReady, EMPTY_COURSE_FORM, escapePromptValue, normalizeCourseForm } from './prompt';

const form = { ...EMPTY_COURSE_FORM, topic: 'Python', why: 'automatizace v práci', known: 'trochu Excel', time: '5h' as const, focus: 'practice' as const, language: 'en' as const };

describe('prompt Nový kurz', () => {
  it('vyplní šablonu, zbytek šablony zůstane beze změny', () => {
    const p = buildCoursePrompt(form);
    expect(p.split('\n').slice(0, 6)).toEqual([
      'Chci se naučit: Python',
      'Proč / k čemu: automatizace v práci',
      'Co už umím: trochu Excel',
      'Kolik času tomu dám: ~5 h',
      'Zaměření: praxe',
      'Jazyk zdrojů: angličtina (kurz piš vždy česky)',
    ]);
    expect(p.slice(p.indexOf('Postav mi kurz'))).toBe(COURSE_PROMPT_TEMPLATE.slice(COURSE_PROMPT_TEMPLATE.indexOf('Postav mi kurz')));
    expect(p).toContain('"text": "Model se trénuje metodou {{fit}}."');
    expect(p).toContain('nový řádek jako \\n.');
    expect(p).not.toMatch(/\{\{(tema|proc|umim|cas|zamereni|jazyk)\}\}/);
  });

  it('prázdná nepovinná pole se vynechají celým řádkem', () => {
    const p = buildCoursePrompt({ ...form, why: '  ', known: '' });
    expect(p).not.toContain('Proč / k čemu');
    expect(p).not.toContain('Co už umím');
    expect(p.split('\n')[1]).toBe('Kolik času tomu dám: ~5 h');
  });

  it('text od uživatele: {{…}} se nenahradí, ``` se rozbije, víc řádků zůstane u pole', () => {
    const p = buildCoursePrompt({ ...form, topic: 'Regex {{proc}}\r\n\r\n\r\n```kód```\n  druhý řádek  ' });
    expect(p.split('\n').slice(0, 4)).toEqual(['Chci se naučit: Regex {{proc}}', '  ', "  '''kód'''", '  druhý řádek']);
  });

  it('escapePromptValue odstraní řídicí znaky a mezery na krajích', () => {
    expect(escapePromptValue('  a\u0007b\t \n')).toBe('ab');
  });

  it('formulář je hotový jen s tématem', () => {
    expect(courseFormReady(EMPTY_COURSE_FORM)).toBe(false);
    expect(courseFormReady(form)).toBe(true);
  });

  it('uložený koncept: neznámé hodnoty → výchozí', () => {
    expect(normalizeCourseForm({ topic: 'X', time: '99h', focus: 'praxe', language: 'cs', extra: 1 })).toEqual({ ...EMPTY_COURSE_FORM, topic: 'X', language: 'cs' });
    expect(normalizeCourseForm(null)).toEqual(EMPTY_COURSE_FORM);
  });
});

describe('prompt Doplnit modul', () => {
  it('obsahuje název, variantu, moduly a lekce s id a pravidla formátu', () => {
    const p = buildModulePrompt(
      {
        name: 'Python od nuly',
        variant: 'Praktická',
        modules: [
          { name: '1 – Základy', lessons: [{ id: 'py-m1-l1', title: 'Proměnné' }] },
          { name: '2 – Funkce', lessons: [] },
        ],
        cardIds: ['py-m1-1', 'py-m1-2'],
      },
      'práce se soubory',
    );
    expect(p).toContain('Doplň modul do mého kurzu „Python od nuly“ (varianta „Praktická“)');
    expect(p).toContain('O čem má modul být: práce se soubory');
    expect(p).toContain('- 1 – Základy\n  - Proměnné (id py-m1-l1)\n- 2 – Funkce\n  - (zatím bez lekcí)');
    expect(p).toContain('Už použitá id karet (nepoužívej je znovu): py-m1-1, py-m1-2');
    expect(p).toContain('"predmet": "Python od nuly"');
    expect(p).toContain('FORMÁT (verze 4');
    expect(p.endsWith(COURSE_PROMPT_TEMPLATE.slice(COURSE_PROMPT_TEMPLATE.indexOf('Hlavní pravidlo:')))).toBe(true);
  });
});

describe('buildCourseOutline', () => {
  it('seřadí moduly a lekce, vezme id z importu a sjednotí id doplňovaček', () => {
    const outline = buildCourseOutline(
      { name: 'Python', course: { variant: 'Rychlá' } },
      [
        { id: 't2', name: '2 – Funkce', order: 1 },
        { id: 't1', name: '1 – Základy', order: 0 },
      ],
      [
        { id: 'l-b', topicId: 't1', order: 1, title: 'Proměnné', sourceKey: 'py-m1-l2' },
        { id: 'l-a', topicId: 't1', order: 0, title: 'Úvod', sourceKey: 'py-m1-l1' },
        { id: 'l-c', topicId: 't2', order: 0, title: 'Ručně psaná' },
      ],
      [{ sourceKey: 'py-m1-2' }, { sourceKey: 'py-m1-1#1' }, { sourceKey: 'py-m1-1#2' }, {}],
    );
    expect(outline).toEqual({
      name: 'Python',
      variant: 'Rychlá',
      modules: [
        { name: '1 – Základy', lessons: [{ id: 'py-m1-l1', title: 'Úvod' }, { id: 'py-m1-l2', title: 'Proměnné' }] },
        { name: '2 – Funkce', lessons: [{ id: 'l-c', title: 'Ručně psaná' }] },
      ],
      cardIds: ['py-m1-1', 'py-m1-2'],
    });
  });
});
