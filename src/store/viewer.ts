import { create } from 'zustand';

export interface ViewerItem {
  imageId: string;
  caption?: string;
  source?: string;
}

interface ViewerState {
  items: ViewerItem[];
  index: number;
  open: boolean;
  returnFocus: HTMLElement | null;
  show: (items: ViewerItem[], index: number, returnFocus?: HTMLElement | null) => void;
  close: () => void;
  go: (delta: number) => void;
}

export const useViewerStore = create<ViewerState>((set, get) => ({
  items: [],
  index: 0,
  open: false,
  returnFocus: null,
  show: (items, index, returnFocus = null) => set({ items, index: Math.max(0, Math.min(index, items.length - 1)), open: items.length > 0, returnFocus }),
  close: () => {
    const focus = get().returnFocus;
    set({ open: false, returnFocus: null });
    focus?.focus();
  },
  go: (delta) => {
    const { items, index } = get();
    if (items.length < 2) return;
    set({ index: (index + delta + items.length) % items.length });
  },
}));

/** Otevře prohlížeč obrázků. */
export const openImageViewer = (items: ViewerItem[], index = 0, returnFocus?: HTMLElement | null) =>
  useViewerStore.getState().show(items, index, returnFocus ?? (document.activeElement as HTMLElement | null));
