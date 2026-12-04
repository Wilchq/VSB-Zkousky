import type { AppDB } from '../db';
import { newId } from '../db';
import type { SectionMark, SectionPriority } from '../../lib/model';
import type { SectionMarkUpdate } from '../../lib/sections';

/**
 * Nastaví prioritu sekce (null = bez vlastní priority, sekce dědí z nadřazené).
 * Sekce = poznámka (`slug` '') nebo nadpis poznámky; jedna priorita na sekci.
 */
export async function setSectionPriority(
  db: AppDB,
  section: { noteId: string; slug: string; heading: string; index: number },
  priority: SectionPriority | null,
  now: number,
): Promise<void> {
  await db.transaction('rw', db.sectionMarks, db.notes, async () => {
    if (!(await db.notes.get(section.noteId))) return;
    const existing = (await db.sectionMarks.where('noteId').equals(section.noteId).toArray()).filter(
      (m) => !m.lost && m.slug === section.slug && (section.slug === '' || m.index === section.index),
    );
    if (priority === null) {
      await db.sectionMarks.bulkDelete(existing.map((m) => m.id));
      return;
    }
    const mark: SectionMark = {
      id: existing[0]?.id ?? newId(),
      noteId: section.noteId,
      slug: section.slug,
      heading: section.heading,
      index: section.index,
      priority,
      updatedAt: now,
    };
    await db.sectionMarks.bulkDelete(existing.slice(1).map((m) => m.id));
    await db.sectionMarks.put(mark);
  });
}

/** Uloží výsledek ukotvení priorit (nový nadpis / pořadí, příznak „nenalezeno“). Nic nemaže. */
export async function applySectionMarkUpdates(db: AppDB, updates: readonly SectionMarkUpdate[], now: number): Promise<void> {
  if (updates.length === 0) return;
  await db.transaction('rw', db.sectionMarks, async () => {
    for (const u of updates) {
      const m = await db.sectionMarks.get(u.id);
      if (!m) continue;
      const next: SectionMark = { ...m, updatedAt: now };
      if (u.slug !== undefined) next.slug = u.slug;
      if (u.heading !== undefined) next.heading = u.heading;
      if (u.index !== undefined) next.index = u.index;
      if (u.lost) next.lost = true;
      else delete next.lost;
      await db.sectionMarks.put(next);
    }
  });
}
