import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Download, HardDrive, Images, Upload } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { clearAllData, estimateBackupSize, replaceAllData, type RestoredImage } from '../db/repo/backup';
import { cleanUpUnusedImages, findUnusedImages, imageStats } from '../db/repo/images';
import { findRemovedContentCards } from '../db/repo/contentSync';
import { deleteCard } from '../db/repo/content';
import { backupSummary, type BackupFile } from '../lib/backup';
import { formatDateTime, formatNumber } from '../lib/format';
import { plural, WORDS } from '../lib/plural';
import { confirmDialog } from '../store/dialog';
import { useSettings, useSettingsStore } from '../store/settings';
import { toast } from '../store/toast';
import { downloadBackup } from './actions';
import { MessageList } from './ImportPreview';
import { Modal } from './Modal';
import { buttonClass, cardClass } from './styles';

import { formatBytes } from './browser';
import { browserImageProcessor } from './images/imageProcessor';
import { clearProgress, setProgress } from '../store/progress';

interface RestoreState {
  backup: BackupFile;
  migratedFrom?: number;
  images: Map<string, RestoredImage>;
}

function StorageInfo() {
  const [info, setInfo] = useState<{
    usage?: number;
    quota?: number;
    persisted?: boolean;
  } | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const result: { usage?: number; quota?: number; persisted?: boolean } = {};
      try {
        if (navigator.storage?.estimate) {
          const e = await navigator.storage.estimate();
          result.usage = e.usage;
          result.quota = e.quota;
        }
        if (navigator.storage?.persisted) result.persisted = await navigator.storage.persisted();
      } catch {
        // prohlížeč informace nedává
      }
      if (!cancelled) setInfo(result);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!info) return null;
  return (
    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      {info.usage !== undefined && (
        <>
          <dt className="text-muted">Využito</dt>
          <dd>
            {formatBytes(info.usage)}
            {info.quota ? ` z ${formatBytes(info.quota)}` : ''}
          </dd>
        </>
      )}
      <dt className="text-muted">Trvalé úložiště</dt>
      <dd>
        {info.persisted === undefined
          ? 'prohlížeč to neuvádí'
          : info.persisted
            ? 'ano – prohlížeč data sám nesmaže'
            : 'ne – prohlížeč může data při nedostatku místa smazat, zálohuj'}
      </dd>
    </dl>
  );
}

function RestoreDialog({ backup, migratedFrom, images, onClose }: RestoreState & { onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const s = backupSummary(backup.data);
  const exported = Date.parse(backup.exportovano);

  async function restore() {
    const ok = await confirmDialog({
      title: 'Opravdu nahradit všechna data?',
      message: 'Všechna současná data v aplikaci se nahradí obsahem zálohy. Současný stav se před tím automaticky stáhne jako záloha.',
      confirmLabel: 'Nahradit data',
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await downloadBackup(true);
      await replaceAllData(db, backup.data, images);
      await useSettingsStore.getState().load();
      toast('Data byla obnovena ze zálohy. Předchozí stav byl stažen jako záloha.', 'success');
      onClose();
    } catch (e) {
      toast(`Obnova se nepodařila, data zůstala beze změny: ${e instanceof Error ? e.message : String(e)}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open title="Obnovit ze zálohy" onClose={onClose}>
      <p className="text-muted">
        Záloha z {Number.isNaN(exported) ? backup.exportovano : formatDateTime(exported)}
        {migratedFrom !== undefined && ` (starší verze ${migratedFrom}, převedena)`}.
      </p>
      <ul className="mt-3 space-y-1">
        <li>
          {plural(s.subjects, WORDS.subject)}, {s.courses > 0 && `${plural(s.courses, WORDS.course)}, `}{plural(s.topics, WORDS.topic)}
        </li>
        <li>
          {plural(s.cards, WORDS.card)}, {plural(s.notes, WORDS.note)}
        </li>
        <li>
          {plural(s.reviewLogs, WORDS.record)} odpovědí, {formatNumber(s.examAttempts)} zkušebních testů
        </li>
        <li>{plural(backup.data.images.length, WORDS.image)}</li>
      </ul>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className={buttonClass('secondary')} onClick={onClose}>
          Zrušit
        </button>
        <button type="button" className={buttonClass('danger')} disabled={busy} onClick={() => void restore()}>
          Obnovit
        </button>
      </div>
    </Modal>
  );
}

export function DataSettings() {
  const { lastBackupAt } = useSettings();
  const [restore, setRestore] = useState<RestoreState | null>(null);
  const [restoreErrors, setRestoreErrors] = useState<string[]>([]);
  const backupSize = useLiveQuery(() => estimateBackupSize(db));

  async function onBackupFile(file: File) {
    setRestoreErrors([]);
    try {
      setProgress('Načítám zálohu…', null);
      const { readBackupFile } = await import('../lib/backupZip');
      const result = await readBackupFile(new Uint8Array(await file.arrayBuffer()));
      if (!result.backup) {
        setRestoreErrors(result.errors);
        return;
      }
      // Náhledy obrázků se v záloze neukládají – vytvoří se znovu.
      const images = new Map<string, RestoredImage>();
      const metas = result.backup.data.images;
      for (let i = 0; i < metas.length; i++) {
        const meta = metas[i];
        const bytes = result.imageData.get(meta.id);
        if (!bytes) continue;
        const data = new Uint8Array(bytes).buffer;
        images.set(meta.id, {
          data,
          thumb: await browserImageProcessor.thumbnail(data, meta.mime),
        });
        setProgress('Připravuji obrázky…', (i + 1) / metas.length);
      }
      setRestore({
        backup: result.backup,
        migratedFrom: result.migratedFrom,
        images,
      });
    } catch (e) {
      setRestoreErrors([`Zálohu se nepodařilo načíst: ${e instanceof Error ? e.message : String(e)}`]);
    } finally {
      clearProgress();
    }
  }

  return (
    <>
      <section id="zaloha" className={`${cardClass} mt-4 scroll-mt-6 p-5`}>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <HardDrive size={20} aria-hidden="true" />
          Data a záloha
        </h2>
        <p className="mt-2 text-muted">
          Všechna data (předměty, karty, postup učení) jsou uložená <strong className="text-text">jen v tomto prohlížeči a jeho profilu</strong> na tomto
          počítači. Nikam se neodesílají.
        </p>
        <div role="note" className="mt-3 flex gap-3 rounded-xl bg-warning/10 p-3 text-sm">
          <AlertTriangle size={20} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
          <p>
            Vymazání dat prohlížeče (<em>soubory cookie a data webů</em>) smaže i data aplikace. V jiném prohlížeči nebo profilu jsou jiná (prázdná) data. Proto
            si pravidelně stahuj zálohu.{' '}
            <span className="text-muted">Na iPhonu si aplikaci nainstaluj na plochu – Safari maže data webů neotevřených 7 dní.</span>
          </p>
        </div>
        <StorageInfo />

        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={buttonClass('primary')} onClick={() => void downloadBackup()}>
            <Download size={18} aria-hidden="true" />
            Stáhnout zálohu
          </button>
          <input
            type="file"
            id="restore-file"
            accept=".zip,.json,application/zip,application/json"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onBackupFile(f);
              e.target.value = '';
            }}
          />
          <label htmlFor="restore-file" className={buttonClass('secondary', 'md', 'cursor-pointer')}>
            <Upload size={18} aria-hidden="true" />
            Obnovit ze zálohy
          </label>
        </div>
        <p className="mt-2 text-sm text-muted">
          Poslední záloha: {lastBackupAt ? formatDateTime(lastBackupAt) : 'zatím žádná'}
          {backupSize !== undefined && ` · velikost zálohy přibližně ${formatBytes(backupSize)}`}
        </p>
        <p className="text-sm text-muted">Záloha je jeden soubor ZIP včetně obrázků. Obnovit jde i starší zálohu ve formátu JSON.</p>
        {restoreErrors.length > 0 && (
          <div className="mt-3">
            <MessageList title="Zálohu nelze načíst" items={restoreErrors} tone="error" />
          </div>
        )}
      </section>

      {restore && <RestoreDialog {...restore} onClose={() => setRestore(null)} />}
    </>
  );
}

/** Sekce Import: odkazy na import a karty, které zmizely z content/. */
export function ImportSettings() {
  const removedCards = useLiveQuery(() => findRemovedContentCards(db), [], []);

  async function deleteRemoved() {
    const ok = await confirmDialog({
      title: `Smazat ${plural(removedCards.length, WORDS.card)}?`,
      message: 'Tyto karty už nejsou v žádném souboru ve složce content/. Smaže se i jejich postup učení.',
      confirmLabel: 'Smazat karty',
      danger: true,
    });
    if (!ok) return;
    for (const c of removedCards) await deleteCard(db, c.id);
    toast('Karty byly smazány.', 'success');
  }

  return (
    <section id="import" className={`${cardClass} mt-4 scroll-mt-6 p-5`}>
      <h2 className="text-lg font-semibold">Import</h2>
      <p className="mt-1 text-muted">Studijní materiály z chatu s Claudem (JSON) nebo z tabulky (CSV).</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link to="/import" className={buttonClass('secondary')}>
          Importovat
        </Link>
        <Link to="/import/help" className={buttonClass('ghost')}>
          Nápověda k importu
        </Link>
      </div>
      {removedCards.length > 0 && (
        <div className="mt-4 rounded-xl bg-surface-2 p-3">
          <p className="font-medium">
            {plural(removedCards.length, WORDS.card)} už {removedCards.length === 1 ? 'není' : 'nejsou'} v žádném souboru ve složce content/.
          </p>
          <p className="text-sm text-muted">Automaticky se nemažou. Pokud je nepotřebuješ, smaž je.</p>
          <button type="button" className={buttonClass('secondary', 'sm', 'mt-2')} onClick={() => void deleteRemoved()}>
            Smazat tyto karty
          </button>
        </div>
      )}
    </section>
  );
}

/** Sekce Smazat všechna data (včetně obrázků). */
export function DeleteAllSettings() {
  async function deleteEverything() {
    const ok = await confirmDialog({
      title: 'Smazat všechna data?',
      message: 'Smažou se všechny předměty, karty, postup učení, statistiky i nastavení. Tuto akci nelze vrátit – nejdřív si stáhni zálohu.',
      confirmLabel: 'Smazat vše',
      danger: true,
      requireText: 'SMAZAT',
    });
    if (!ok) return;
    await clearAllData(db);
    await useSettingsStore.getState().load();
    toast('Všechna data byla smazána.', 'success');
  }

  return (
    <section id="smazat" className={`${cardClass} mt-4 scroll-mt-6 border-danger/40 p-5`}>
      <h2 className="text-lg font-semibold text-danger">Smazat všechna data</h2>
      <p className="mt-1 text-muted">Vymaže úplně vše z tohoto zařízení včetně obrázků. Pro potvrzení bude potřeba napsat „SMAZAT“.</p>
      <button type="button" className={buttonClass('danger', 'md', 'mt-3')} onClick={() => void deleteEverything()}>
        Smazat všechna data
      </button>
    </section>
  );
}

/** Sekce Obrázky: počet, velikost, úklid nepoužitých. */
export function ImageSettings() {
  const stats = useLiveQuery(() => imageStats(db));
  async function cleanUp() {
    const unused = await findUnusedImages(db);
    if (unused.length === 0) {
      toast('Žádné nepoužité obrázky nejsou.', 'info');
      return;
    }
    const bytes = unused.reduce((s, i) => s + i.bytes, 0);
    const ok = await confirmDialog({
      title: 'Uklidit nepoužité obrázky?',
      message: `Smaže se ${plural(unused.length, WORDS.image)} (${formatBytes(bytes)}), které nepoužívá žádná poznámka, karta ani galerie.`,
      confirmLabel: 'Uklidit',
      danger: true,
    });
    if (!ok) return;
    const removed = await cleanUpUnusedImages(db);
    toast(`Smazáno obrázků: ${removed}.`, 'success');
  }
  return (
    <section id="obrazky" className={`${cardClass} mt-4 scroll-mt-6 p-5`}>
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <Images size={20} aria-hidden="true" />
        Obrázky
      </h2>
      <p className="mt-1 text-muted">
        {stats ? `${plural(stats.count, WORDS.image)}, celkem ${formatBytes(stats.bytes)}.` : '…'} Obrázky jsou uložené v prohlížeči a fungují i offline.
      </p>
      <button type="button" className={buttonClass('secondary', 'md', 'mt-3')} onClick={() => void cleanUp()}>
        Uklidit nepoužité obrázky
      </button>
    </section>
  );
}
