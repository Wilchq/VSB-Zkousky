import { create } from 'zustand';

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  /** Když je nastaveno, uživatel musí opsat toto slovo (např. „SMAZAT“). */
  requireText?: string;
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

interface DialogState {
  pending: PendingConfirm | null;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  close: (result: boolean) => void;
}

export const useDialogStore = create<DialogState>((set, get) => ({
  pending: null,
  confirm: (options) =>
    new Promise<boolean>((resolve) => {
      get().pending?.resolve(false);
      set({ pending: { ...options, resolve } });
    }),
  close: (result) => {
    get().pending?.resolve(result);
    set({ pending: null });
  },
}));

/** Přístupný potvrzovací dialog místo window.confirm: `if (await confirm({...})) …` */
export const confirmDialog = (options: ConfirmOptions) => useDialogStore.getState().confirm(options);
