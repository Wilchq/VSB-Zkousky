import { create } from 'zustand';

export type ThemeSetting = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'theme';

function readStoredTheme(): ThemeSetting {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === 'light' || value === 'dark' || value === 'system') return value;
  } catch {
    // localStorage nemusí být dostupné (soukromý režim) – použijeme výchozí hodnotu.
  }
  return 'system';
}

function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** Přidá/odebere třídu `.dark` na <html> podle nastavení. */
export function applyTheme(theme: ThemeSetting): void {
  const dark = theme === 'dark' || (theme === 'system' && systemPrefersDark());
  document.documentElement.classList.toggle('dark', dark);
}

interface ThemeState {
  theme: ThemeSetting;
  setTheme: (theme: ThemeSetting) => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  theme: readStoredTheme(),
  setTheme: (theme) => {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // ignorujeme – motiv platí aspoň do zavření stránky
    }
    applyTheme(theme);
    set({ theme });
  },
}));

/** Sleduje změnu systémového motivu, když je nastaveno „Podle systému“. */
export function watchSystemTheme(): () => void {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const onChange = () => {
    if (useThemeStore.getState().theme === 'system') applyTheme('system');
  };
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}
