import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { useThemeStore, type ThemeSetting } from '../store/theme';

const THEME_OPTIONS: { value: ThemeSetting; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Světlý', icon: Sun },
  { value: 'dark', label: 'Tmavý', icon: Moon },
  { value: 'system', label: 'Podle systému', icon: Monitor },
];

export default function SettingsPage() {
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);

  return (
    <>
      <PageHeader title="Nastavení" />

      <section className="rounded-2xl border border-border bg-surface p-5">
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
                  onChange={() => setTheme(value)}
                  className="sr-only"
                />
                <Icon aria-hidden="true" size={22} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <p className="mt-8 text-center text-sm text-muted">Verze aplikace {__APP_VERSION__}</p>
    </>
  );
}
