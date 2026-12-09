import { create } from 'zustand';

/** Režim zakrytí (aktivní vybavování) – společný pro Skripta, čtení okruhu a lekce. Platí do zavření stránky. */
interface CoverState {
  on: boolean;
  toggle: () => void;
  set: (on: boolean) => void;
}

export const useCoverStore = create<CoverState>((set) => ({
  on: false,
  toggle: () => set((s) => ({ on: !s.on })),
  set: (on) => set({ on }),
}));
