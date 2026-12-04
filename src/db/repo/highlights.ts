import type { AppDB } from '../db';
import { newId } from '../db';
import type { TextQuoteSelector } from '../../lib/anchor';
import { HIGHLIGHT_COMMENT_MAX, type AnchorUpdate } from '../../lib/highlights';
import type { Highlight, HighlightColor } from '../../lib/model';

/** Nové zvýraznění v poznámce. */
export async function addHighlight(db: AppDB, input: { noteId: string; color: HighlightColor; selector: TextQuoteSelector }, now: number): Promise<Highlight> {
  const { exact, prefix, suffix, start } = input.selector;
  const highlight: Highlight = { id: newId(), noteId: input.noteId, color: input.color, exact, prefix, suffix, start, createdAt: now, updatedAt: now };
  await db.highlights.add(highlight);
  return highlight;
}

/** Změna barvy nebo poznámky (prázdná poznámka = bez poznámky). */
export async function updateHighlight(db: AppDB, id: string, patch: { color?: HighlightColor; comment?: string }, now: number): Promise<void> {
  await db.transaction('rw', db.highlights, async () => {
    const h = await db.highlights.get(id);
    if (!h) return;
    const next: Highlight = { ...h, updatedAt: now };
    if (patch.color) next.color = patch.color;
    if (patch.comment !== undefined) {
      const comment = patch.comment.trim().slice(0, HIGHLIGHT_COMMENT_MAX);
      if (comment) next.comment = comment;
      else delete next.comment;
    }
    await db.highlights.put(next);
  });
}

/** Smaže zvýraznění a vrátí ho (pro „Vrátit“). */
export async function deleteHighlight(db: AppDB, id: string): Promise<Highlight | undefined> {
  return db.transaction('rw', db.highlights, async () => {
    const h = await db.highlights.get(id);
    await db.highlights.delete(id);
    return h;
  });
}

/** Vrátí smazané zvýraznění (jen když poznámka pořád existuje). */
export async function restoreHighlight(db: AppDB, highlight: Highlight): Promise<boolean> {
  return db.transaction('rw', db.highlights, db.notes, async () => {
    if (!(await db.notes.get(highlight.noteId))) return false;
    await db.highlights.put(highlight);
    return true;
  });
}

/** Ztracené zvýraznění, které uživatel ignoruje – v panelu „už nesedí“ se neukáže. */
export async function ignoreLostHighlight(db: AppDB, id: string, now: number): Promise<void> {
  await db.highlights.update(id, { lostIgnored: true, updatedAt: now });
}

/**
 * Uloží výsledek ukotvení po vykreslení poznámky: nový selektor posunutého citátu nebo příznak „nesedí“.
 * Ztracené zvýraznění se nikdy nemaže; když se znovu najde, příznaky zmizí.
 */
export async function applyAnchorUpdates(db: AppDB, updates: readonly AnchorUpdate[], now: number): Promise<void> {
  if (updates.length === 0) return;
  await db.transaction('rw', db.highlights, async () => {
    for (const u of updates) {
      const h = await db.highlights.get(u.id);
      if (!h) continue;
      const next: Highlight = { ...h, ...(u.selector ?? {}), updatedAt: now };
      if (u.lost) next.lost = true;
      else {
        delete next.lost;
        delete next.lostIgnored;
      }
      await db.highlights.put(next);
    }
  });
}

/** Nadpis sekce, ve které zvýraznění leží (zjistí se při vykreslení; pro seznam „Jen zvýrazněné“ a obsah). */
export async function setHighlightHeadings(db: AppDB, updates: readonly { id: string; heading: string }[], now: number): Promise<void> {
  if (updates.length === 0) return;
  await db.transaction('rw', db.highlights, async () => {
    for (const u of updates) {
      const h = await db.highlights.get(u.id);
      if (h && h.heading !== u.heading) await db.highlights.put({ ...h, heading: u.heading, updatedAt: now });
    }
  });
}
