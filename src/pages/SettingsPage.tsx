import { useLiveQuery } from 'dexie-react-hooks';
import { Monitor, Moon, Palette, Sun, type LucideIcon } from 'lucide-react';
import { askDeleteSampleData } from '../components/actions';
import { DataSettings, DeleteAllSettings, ImageSettings, ImportSettings } from '../components/DataSettings';
import { useInstallPrompt } from '../components/install';
import { InstallSettings } from '../components/InstallSettings';
import { ExamSettings, LearningSettings } from '../components/LearningSettings';
import { PageHeader } from '../components/PageHeader';
import { buttonClass, cardClass } from '../components/styles';
import { db } from '../db/db';
import type { ThemeSetting } from '../lib/model';
import { useSettings, useSettingsStore } from '../store/settings';

const THEME_OPTIONS: { value: ThemeSetting; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Světlý', icon: Sun },
  { value: 'dark', label: 'Tmavý', icon: Moon },
  { value: 'system', label: 'Podle systému', icon: Monitor },
];

function sections(hasSample: boolean, installed: boolean): { id: string; label: string }[] {
  return [
    { id: 'vzhled', label: 'Vzhled' },
    { id: 'uceni', label: 'Učení' },
    { id: 'test', label: 'Zkušební test' },
    { id: 'zaloha', label: 'Data a záloha' },
    { id: 'obrazky', label: 'Obrázky' },
    ...(installed ? [] : [{ id: 'instalace', label: 'Instalace' }]),
    { id: 'import', label: 'Import' },
    ...(hasSample ? [{ id: 'ukazka', label: 'Ukázková data' }] : []),
    { id: 'smazat', label: 'Smazat všechna data' },
  ];
}

/** Menu sekcí. HashRouter používá # pro cesty, proto se na kotvy skáče skriptem, ne přes href. */
function SectionMenu({ items }: { items: { id: string; label: string }[] }) {
  return (
    <nav aria-label="Sekce nastavení" className="hidden xl:block">
      <ul className="sticky top-6 space-y-0.5 text-sm">
        {items.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              className="w-full rounded-lg px-3 py-1.5 text-left text-muted hover:bg-surface-2 hover:text-text"
              onClick={() => {
                const el = document.getElementById(s.id);
                if (!el) return;
                el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                const heading = el.querySelector<HTMLElement>('h2, legend');
                heading?.setAttribute('tabindex', '-1');
                heading?.focus({ preventScroll: true });
              }}
            >
              {s.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function SettingsPage() {
  const { theme } = useSettings();
  const { standalone } = useInstallPrompt();
  const update = useSettingsStore((s) => s.update);
  const hasSample = useLiveQuery(() => db.subjects.filter((s) => s.isSample).count().then((n) => n > 0), [], false);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Nastavení" />
      <div className="xl:grid xl:grid-cols-[12rem_minmax(0,1fr)] xl:gap-8">
        <SectionMenu items={sections(hasSample, standalone)} />
        <div className="max-w-3xl min-w-0">
          <section id="vzhled" className={`${cardClass} scroll-mt-6 p-5`} aria-labelledby="vzhled-title">
            <h2 id="vzhled-title" className="mb-3 flex items-center gap-2 text-lg font-semibold">
              <Palette size={20} aria-hidden="true" />
              Vzhled
            </h2>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Motiv</legend>
              <div className="grid grid-cols-3 gap-2">
                {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
                  <label
                    key={value}
                    className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-center text-sm font-medium has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent ${
                      theme === value ? 'border-accent bg-accent-soft text-accent' : 'border-border hover:bg-surface-2'
                    }`}
                  >
                    <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => void update({ theme: value })} className="sr-only" />
                    <Icon aria-hidden="true" size={22} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          </section>

          <LearningSettings />
          <ExamSettings />
          <DataSettings />
          <ImageSettings />
          <InstallSettings />
          <ImportSettings />

          {hasSample && (
            <section id="ukazka" className={`${cardClass} mt-4 scroll-mt-6 p-5`}>
              <h2 className="text-lg font-semibold">Ukázková data</h2>
              <p className="mt-1 text-muted">Smaže jen ukázkový předmět, tvoje data zůstanou.</p>
              <button type="button" className={buttonClass('secondary', 'md', 'mt-3')} onClick={() => void askDeleteSampleData()}>
                Smazat ukázková data
              </button>
            </section>
          )}

          <DeleteAllSettings />

          <p className="mt-8 text-center text-sm text-muted">Verze aplikace {__APP_VERSION__}</p>
        </div>
      </div>
    </div>
  );
}
