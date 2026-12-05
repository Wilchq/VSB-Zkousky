import { db } from '../db/db';
import { deleteSampleData } from '../db/repo/content';
import { confirmDialog } from '../store/dialog';
import { useSettingsStore } from '../store/settings';
import { toast } from '../store/toast';
import { toStudyDay } from '../lib/studyDay';
import { clearProgress, setProgress } from '../store/progress';

/** UI akce sdílené více stránkami (dialog + DB + toast). */

export async function askDeleteSampleData(): Promise<boolean> {
  const ok = await confirmDialog({
    title: 'Smazat ukázková data?',
    message:
      'Smaže se předmět „Ukázka – Biologie“ a kurz „Ukázka – Python“ se všemi okruhy, poznámkami, kartami a postupem učení. Tvoje vlastní data zůstanou.',
    confirmLabel: 'Smazat ukázku',
    danger: true,
  });
  if (!ok) return false;
  await deleteSampleData(db);
  toast('Ukázková data byla smazána.', 'success');
  return true;
}

export async function loadSample(): Promise<string> {
  const now = Date.now();
  const today = toStudyDay(now, useSettingsStore.getState().settings.dayStartHour);
  const { loadSampleData } = await import('../db/repo/sample');
  const id = await loadSampleData(db, now, today);
  toast('Ukázkový předmět a kurz byly načteny.', 'success');
  return id;
}

/* ---------- Obsah z repozitáře (content/) ---------- */

let syncRunning = false;

/** Při startu sloučí změněné soubory z content/ a ukáže toast. */
export async function runContentSync(): Promise<void> {
  if (syncRunning) return;
  syncRunning = true;
  try {
    const { contentSources } = await import('../db/contentFiles');
    const sources = contentSources();
    if (sources.length === 0 && (await db.contentSync.count()) === 0) return;
    const [{ syncContentFiles }, { browserImageProcessor }] = await Promise.all([
      import('../db/repo/contentSync'),
      import('./images/imageProcessor'),
    ]);
    const { describeImportResult } = await import('../lib/import/summary');
    const results = await syncContentFiles(db, sources, Date.now(), { processor: browserImageProcessor });
    for (const r of results) {
      if (r.errors.length > 0) {
        toast(`Soubor ${r.fileKey} se nepodařilo načíst: ${r.errors[0]}`, 'error');
      } else if (r.totals && r.subjectName) {
        const t = r.totals;
        if (t.newCards + t.updatedCards + t.newNotes + t.updatedNotes > 0) toast(describeImportResult(r.subjectName, t), 'success');
      }
    }
  } catch (e) {
    console.error(e);
  } finally {
    syncRunning = false;
  }
}

/* ---------- Záloha ---------- */

/** Stáhne zálohu všech dat jako ZIP (včetně obrázků) a uloží datum poslední zálohy. */
export async function downloadBackup(silent = false): Promise<void> {
  const [{ exportAllData, loadImageBytes }, { createBackup }, { backupZipFileName, createBackupZip }, { downloadBlob }] = await Promise.all([
    import('../db/repo/backup'),
    import('../lib/backup'),
    import('../lib/backupZip'),
    import('./browser'),
  ]);
  const now = Date.now();
  try {
    setProgress('Balím zálohu…', 0);
    // Datum zálohy uložíme před exportem, ať je i v záloze samotné.
    await useSettingsStore.getState().update({ lastBackupAt: now });
    const data = await exportAllData(db);
    const chunks = await createBackupZip(
      createBackup(data, now),
      (id) => loadImageBytes(db, id),
      (p) => setProgress('Balím zálohu…', p),
    );
    downloadBlob(backupZipFileName(now), new Blob(chunks as BlobPart[], { type: 'application/zip' }));
    if (!silent) toast('Záloha byla stažena.', 'success');
  } catch (e) {
    toast(`Zálohu se nepodařilo vytvořit: ${e instanceof Error ? e.message : String(e)}`, 'error');
    throw e;
  } finally {
    clearProgress();
  }
}
