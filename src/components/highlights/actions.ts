import { db } from '../../db/db';
import { deleteHighlight, restoreHighlight } from '../../db/repo/highlights';
import { toast } from '../../store/toast';

/** Smazání zvýraznění s možností vrátit (oznámení „Vrátit“). */
export async function removeHighlight(id: string): Promise<void> {
  const removed = await deleteHighlight(db, id);
  if (!removed) return;
  toast('Zvýraznění smazáno.', 'info', {
    label: 'Vrátit',
    onClick: () => void restoreHighlight(db, removed),
  });
}
