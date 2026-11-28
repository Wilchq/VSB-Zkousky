import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { db } from '../db/db';
import { loadSettings, saveSettings } from '../db/repo/settings';
import { DEFAULT_SETTINGS, type Settings } from '../lib/model';
import { toStudyDay } from '../lib/studyDay';
import { applyTheme, readStoredTheme, storeTheme } from './theme';

interface SettingsState {
  settings: Settings;
  loaded: boolean;
  /** Splní se, až se nastavení poprvé načtou z databáze. */
  loadedPromise: Promise<void>;
  load: () => Promise<void>;
  update: (patch: Partial<Omit<Settings, 'id'>>) => Promise<void>;
}

let resolveLoaded: () => void = () => {};
const loadedPromise = new Promise<void>((resolve) => {
  resolveLoaded = resolve;
});

export const useSettingsStore = create<SettingsState>((set) => ({
  settings: { ...DEFAULT_SETTINGS, theme: readStoredTheme() },
  loaded: false,
  loadedPromise,
  load: async () => {
    const hasStored = (await db.settings.count()) > 0;
    // Při prvním spuštění převezmeme motiv z localStorage (mohl být zvolen dřív).
    const settings = hasStored ? await loadSettings(db) : await saveSettings(db, { theme: readStoredTheme() });
    storeTheme(settings.theme);
    applyTheme(settings.theme);
    set({ settings, loaded: true });
    resolveLoaded();
  },
  update: async (patch) => {
    if (patch.theme) {
      storeTheme(patch.theme);
      applyTheme(patch.theme);
    }
    // Optimistická aktualizace, pak uložení.
    set((s) => ({ settings: { ...s.settings, ...patch } }));
    const settings = await saveSettings(db, patch);
    set({ settings });
  },
}));

export function useSettings(): Settings {
  return useSettingsStore((s) => s.settings);
}

/** Aktuální studijní den; přepočítá se každou minutu a při návratu do aplikace. */
export function useToday(): string {
  const dayStartHour = useSettingsStore((s) => s.settings.dayStartHour);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return toStudyDay(now, dayStartHour);
}
