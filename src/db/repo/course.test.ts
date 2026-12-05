import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDB } from '../db';
import { buildMergePlan } from '../../lib/import/merge';
import { validateImportValue } from '../../lib/import/parse';
import { courseL1, v4File } from '../../lib/import/v4.fixture';
import { applyMergePlan, loadExistingForMerge } from './import';
import { createSubject } from './content';

let db: AppDB;
let n = 0;
beforeEach(() => {
  db = createDb(`course-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});

const NOW = 1_700_000_000_000;

async function plan(value: unknown) {
  const parsed = validateImportValue(value);
  if (!parsed.data) throw new Error(parsed.errors.join('\n'));
  return buildMergePlan(parsed.data, await loadExistingForMerge(db));
}

describe('import kurzu (verze 4)', () => {
  it('založí kurz s údaji, lekcí s blokem úkol a kartami', async () => {
    const p = await plan(v4File());
    await applyMergePlan(db, p, NOW);
    const [course] = await db.subjects.where('kind').equals('course').toArray();
    expect(course).toMatchObject({ name: 'Python od nuly', kind: 'course', style: 'porozumeni', course: { variant: 'Praktická', inReview: true } });
    expect(course.course?.sources).toEqual([{ name: 'Python tutorial', url: 'https://docs.python.org/3/tutorial/', description: 'Oficiální úvod.' }]);
    const lesson = (await db.lessons.where('subjectId').equals(course.id).first())!;
    expect(lesson.source).toBe('Python docs – https://docs.python.org/3/tutorial/');
    expect(lesson.pages[0].blocks[2]).toEqual({ type: 'task', id: 'ukol-soucet', prompt: 'Sečti `a = 2` a `b = 5` a výsledek vypiš.', hint: 'Použij `print`.', solution: '```python\na = 2\nb = 5\nprint(a + b)\n```' });
    expect(await db.cards.count()).toBe(2);
    expect(await db.subjects.where('kind').equals('subject').count()).toBe(0);
  });

  it('pokračování kurzu doplní moduly a zdroje, vypnuté opakování zůstane', async () => {
    await applyMergePlan(db, await plan(v4File()), NOW);
    const course = (await db.subjects.where('kind').equals('course').first())!;
    await db.subjects.update(course.id, { course: { ...course.course!, inReview: false } });
    const base = v4File();
    const l2 = { ...courseL1(), id: 'py-m2-l1', nazev: 'Podmínky', predpoklady: ['py-m1-l1'] };
    const next = {
      ...base,
      kurz: { ...(base.kurz as object), zdroje: [{ nazev: 'Real Python', url: 'https://realpython.com/' }] },
      okruhy: [{ nazev: '2 – Podmínky', lekce: [l2] }],
    };
    const p = await plan(next);
    expect(p.subject.existingId).toBe(course.id);
    await applyMergePlan(db, p, NOW + 1);
    const updated = (await db.subjects.get(course.id))!;
    expect(updated.course?.inReview).toBe(false);
    expect(updated.course?.sources.map((s) => s.name)).toEqual(['Python tutorial', 'Real Python']);
    expect(await db.topics.where('subjectId').equals(course.id).count()).toBe(2);
    const m2 = (await db.lessons.where('sourceKey').equals('py-m2-l1').first())!;
    const m1 = (await db.lessons.where('sourceKey').equals('py-m1-l1').first())!;
    expect(m2.prerequisites).toEqual([m1.id]);
    expect(await db.subjects.count()).toBe(1);
  });

  it('kolize s předmětem stejného názvu: plán má chybu a zápis se odmítne, data se nezmění', async () => {
    await createSubject(db, { name: 'Python od nuly', color: 'blue' }, NOW);
    const p = await plan(v4File());
    expect(p.errors).toHaveLength(1);
    await expect(applyMergePlan(db, p, NOW)).rejects.toThrow(/nemíchají/);
    expect(await db.subjects.count()).toBe(1);
    expect(await db.lessons.count()).toBe(0);
    expect(await db.cards.count()).toBe(0);
  });
});
