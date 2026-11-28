import { db } from '../db/db';
import { deleteSampleData } from '../db/repo/content';
import { loadSampleData } from '../db/repo/sample';
import { confirmDialog } from '../store/dialog';
import { useSettingsStore } from '../store/settings';
import { toast } from '../store/toast';
import { toStudyDay } from '../lib/studyDay';

/** UI akce sdílené více stránkami (dialog + DB + toast). */

export async function askDeleteSampleData(): Promise<boolean> {
  const ok = await confirmDialog({
    title: 'Smazat ukázková data?',
    message:
      'Smaže se předmět „Ukázka – Biologie“ se všemi okruhy, poznámkami, kartami a postupem učení. Tvoje vlastní data zůstanou.',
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
  const id = await loadSampleData(db, now, today);
  toast('Ukázkový předmět byl načten.', 'success');
  return id;
}
