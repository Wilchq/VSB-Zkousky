import { useLiveQuery } from 'dexie-react-hooks';
import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { DataSettings } from '../components/DataSettings';
import { InstallSettings } from '../components/InstallSettings';
import { LearningSettings } from '../components/LearningSettings';
import { PageHeader } from '../components/PageHeader';
import { buttonClass, cardClass } from '../components/styles';
import { db } from '../db/db';
import { askDeleteSampleData } from '../components/actions';
import type { ThemeSetting } from '../lib/model';
import { useSettings, useSettingsStore } from '../store/settings';

const THEME_OPTIONS: { value: ThemeSetting; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Světlý', icon: Sun },
  { value: 'dark', label: 'Tmavý', icon: Moon },
  { value: 'system', label: 'Podle systému', icon: Monitor },
];

export default function SettingsPage() {
  const { theme } = useSettings();
  const update = useSettingsStore((s) => s.update);
  const hasSample = useLiveQuery(() => db.subjects.filter((s) => s.isSample).count().then((n) => n > 0), [], false);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Nastavení" />

      <section className={`${cardClass} p-5`}>
        <fieldset>
          <legend className="mb-3 text-lg font-semibold">Motiv</legend>
          <div className="grid grid-cols-3 gap-2">
            {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
              <label
                key={value}
                className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-center text-sm font-medium has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent ${
                  theme === value ? 'border-accent bg-accent-soft text-accent' : 'border-border hover:bg-surface-2'
                }`}
              >
                <input
                  type="radio"
                  name="theme"
                  value={value}
                  checked={theme === value}
                  onChange={() => void update({ theme: value })}
                  className="sr-only"
                />
                <Icon aria-hidden="true" size={22} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <LearningSettings />

      {hasSample && (
        <section className={`${cardClass} mt-4 p-5`}>
          <h2 className="text-lg font-semibold">Ukázková data</h2>
          <p className="mt-1 text-muted">Smaže jen ukázkový předmět, tvoje data zůstanou.</p>
          <button type="button" className={buttonClass('secondary', 'md', 'mt-3')} onClick={() => void askDeleteSampleData()}>
            Smazat ukázková data
          </button>
        </section>
      )}

      <DataSettings />
      <InstallSettings />

      <p className="mt-8 text-center text-sm text-muted">Verze aplikace {__APP_VERSION__}</p>
    </div>
  );
}
