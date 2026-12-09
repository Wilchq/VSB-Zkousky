import type { AppDB } from '../db';
import { newId } from '../db';
import type { SectionRecall, SectionState } from '../../lib/model';
import type { SectionMarkUpdate } from '../../lib/sections';

/**
 * Uloží stav vybavování sekce (Umím / Ještě ne); null = zrušit. Sekce = poznámka (`slug` '') nebo nadpis.
 * Jeden stav na sekci, ukotvení stejně jako priority (lib/recall → placeSectionStates).
 */
export async function setSectionState(
  db: AppDB,
  section: { noteId: string; slug: string; heading: string; index: number },
  status: SectionRecall | null,
  now: number,
): Promise<void> {
  await db.transaction('rw', db.sectionStates, db.notes, async () => {
    if (!(await db.notes.get(section.noteId))) return;
    const existing = (await db.sectionStates.where('noteId').equals(section.noteId).toArray()).filter(
      (m) => !m.lost && m.slug === section.slug && (section.slug === '' || m.index === section.index),
    );
    if (status === null) {
      await db.sectionStates.bulkDelete(existing.map((m) => m.id));
      return;
    }
    const row: SectionState = { id: existing[0]?.id ?? newId(), noteId: section.noteId, slug: section.slug, heading: section.heading, index: section.index, status, updatedAt: now };
    await db.sectionStates.bulkDelete(existing.slice(1).map((m) => m.id));
    await db.sectionStates.put(row);
  });
}

/** Uloží výsledek ukotvení stavů (nový nadpis / pořadí, příznak „nenalezeno“). Nic nemaže. */
export async function applySectionStateUpdates(db: AppDB, updates: readonly SectionMarkUpdate[], now: number): Promise<void> {
  if (updates.length === 0) return;
  await db.transaction('rw', db.sectionStates, async () => {
    for (const u of updates) {
      const m = await db.sectionStates.get(u.id);
      if (!m) continue;
      const next: SectionState = { ...m, updatedAt: now };
      if (u.slug !== undefined) next.slug = u.slug;
      if (u.heading !== undefined) next.heading = u.heading;
      if (u.index !== undefined) next.index = u.index;
      if (u.lost) next.lost = true;
      else delete next.lost;
      await db.sectionStates.put(next);
    }
  });
}
