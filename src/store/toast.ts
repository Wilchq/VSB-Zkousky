import { create } from 'zustand';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface Toast {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'error';
  action?: ToastAction;
}

interface ToastState {
  toasts: Toast[];
  show: (message: string, tone?: Toast['tone'], action?: ToastAction) => void;
  dismiss: (id: number) => void;
}

let nextId = 1;

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  show: (message, tone = 'info', action) => {
    const id = nextId++;
    // Najednou nejvýše 3 oznámení – nejstarší zmizí.
    set((s) => ({ toasts: [...s.toasts, { id, message, tone, action }].slice(-3) }));
    window.setTimeout(() => get().dismiss(id), action ? 12000 : 5000);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const toast = (message: string, tone?: Toast['tone'], action?: ToastAction) => useToastStore.getState().show(message, tone, action);
