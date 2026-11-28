import { create } from 'zustand';

/** Soubor přetažený kamkoli do okna – převezme ho stránka Import. */
interface PendingImportState {
  file: File | null;
  set: (file: File | null) => void;
}

export const usePendingImport = create<PendingImportState>((set) => ({
  file: null,
  set: (file) => set({ file }),
}));
