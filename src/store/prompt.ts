import { create } from 'zustand';

export interface PromptField {
  key: string;
  label: string;
  initial?: string;
  required?: boolean;
  hint?: string;
}

export interface PromptOptions {
  title: string;
  message?: string;
  fields: PromptField[];
  submitLabel?: string;
}

interface PendingPrompt extends PromptOptions {
  resolve: (value: Record<string, string> | null) => void;
}

interface PromptState {
  pending: PendingPrompt | null;
  ask: (options: PromptOptions) => Promise<Record<string, string> | null>;
  close: (value: Record<string, string> | null) => void;
}

export const usePromptStore = create<PromptState>((set, get) => ({
  pending: null,
  ask: (options) =>
    new Promise((resolve) => {
      get().pending?.resolve(null);
      set({ pending: { ...options, resolve } });
    }),
  close: (value) => {
    get().pending?.resolve(value);
    set({ pending: null });
  },
}));

/** Dialog s textovými poli (např. popis obrázku). Vrací hodnoty nebo null při zrušení. */
export const promptDialog = (options: PromptOptions) => usePromptStore.getState().ask(options);
