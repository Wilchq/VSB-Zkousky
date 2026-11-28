import { create } from 'zustand';

interface ProgressState {
  label: string | null;
  /** 0–1, nebo null = neurčitý průběh */
  value: number | null;
  set: (label: string, value: number | null) => void;
  clear: () => void;
}

/** Ukazatel průběhu dlouhých operací (záloha, import balíčku). */
export const useProgressStore = create<ProgressState>((set) => ({
  label: null,
  value: null,
  set: (label, value) => set({ label, value }),
  clear: () => set({ label: null, value: null }),
}));

export const setProgress = (label: string, value: number | null) => useProgressStore.getState().set(label, value);
export const clearProgress = () => useProgressStore.getState().clear();
