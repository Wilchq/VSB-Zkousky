import { create } from 'zustand';

/** Otevřená nabídka zvýraznění (změna barvy, poznámka, smazání). */
interface HighlightUiState {
  open: { noteId: string; highlightId: string } | null;
  openHighlight: (noteId: string, highlightId: string) => void;
  close: () => void;
}

export const useHighlightUi = create<HighlightUiState>((set) => ({
  open: null,
  openHighlight: (noteId, highlightId) => set({ open: { noteId, highlightId } }),
  close: () => set({ open: null }),
}));
