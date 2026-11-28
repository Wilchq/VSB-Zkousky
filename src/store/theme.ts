import type { ThemeSetting } from '../lib/model';

const STORAGE_KEY = 'theme';

/** Motiv uložený v localStorage – čte ho i inline skript v index.html (proti probliknutí). */
export function readStoredTheme(): ThemeSetting {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === 'light' || value === 'dark' || value === 'system') return value;
  } catch {
    // localStorage nemusí být dostupné (soukromý režim)
  }
  return 'system';
}

export function storeTheme(theme: ThemeSetting): void {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // ignorujeme – motiv je uložený i v databázi
  }
}

function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** Přidá/odebere třídu `.dark` na <html> podle nastavení. */
export function applyTheme(theme: ThemeSetting): void {
  const dark = theme === 'dark' || (theme === 'system' && systemPrefersDark());
  document.documentElement.classList.toggle('dark', dark);
}

/** Sleduje změnu systémového motivu, když je nastaveno „Podle systému“. */
export function watchSystemTheme(getTheme: () => ThemeSetting): () => void {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const onChange = () => {
    if (getTheme() === 'system') applyTheme('system');
  };
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}
