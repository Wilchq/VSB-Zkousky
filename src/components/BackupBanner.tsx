import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Download } from 'lucide-react';
import { db } from '../db/db';
import { needsBackupReminder } from '../lib/backupReminder';
import { useSettings } from '../store/settings';
import { downloadBackup } from './actions';
import { buttonClass } from './styles';

/** Nenápadná připomínka zálohy na nástěnce. */
export function BackupBanner() {
  const { lastBackupAt } = useSettings();
  const [now] = useState(() => Date.now());
  const hasOwnData = useLiveQuery(() => db.subjects.filter((s) => !s.isSample).count().then((n) => n > 0), [], false);
  if (!needsBackupReminder({ hasOwnData, lastBackupAt, now })) return null;
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-sm">
      <p className="min-w-0 flex-1">
        {lastBackupAt ? 'Poslední záloha je starší než týden.' : 'Zatím nemáš žádnou zálohu.'} Data jsou jen v tomto prohlížeči.
      </p>
      <button type="button" className={buttonClass('secondary', 'sm')} onClick={() => void downloadBackup()}>
        <Download size={16} aria-hidden="true" />
        Zálohovat
      </button>
    </div>
  );
}
