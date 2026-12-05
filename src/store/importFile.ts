import { create } from 'zustand';

/**
 * Soubor přetažený kamkoli do okna, nebo text vložený Ctrl+V na stránce Kurzy –
 * převezme ho stránka Import.
 */
interface PendingImportState {
  file: File | null;
  text: string | null;
  set: (file: File | null) => void;
  setText: (text: string | null) => void;
}

export const usePendingImport = create<PendingImportState>((set) => ({
  file: null,
  text: null,
  set: (file) => set({ file }),
  setText: (text) => set({ text }),
}));
