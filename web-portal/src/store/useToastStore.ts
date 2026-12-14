import { create } from "zustand";

export interface ToastAction {
  label: string;
  onClick: () => void | Promise<void>;
}

export interface ToastItem {
  id: string;
  kind: "success" | "error" | "info";
  message: string;
  action?: ToastAction;
  durationMs: number;
}

interface ToastStore {
  toasts: ToastItem[];
  push: (toast: Omit<ToastItem, "id" | "durationMs"> & { durationMs?: number }) => string;
  dismiss: (id: string) => void;
  clearAll: () => void;
}

let seq = 0;

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  push: (toast) => {
    seq += 1;
    const id = `toast-${seq}-${Date.now()}`;
    const durationMs =
      toast.durationMs ?? (toast.kind === "error" ? 8000 : toast.action ? 7000 : 4500);
    set((state) => ({
      toasts: [...state.toasts.slice(-2), { ...toast, id, durationMs }],
    }));
    return id;
  },
  dismiss: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
  clearAll: () => set({ toasts: [] }),
}));

export const showToast = {
  success: (message: string, action?: ToastAction) =>
    useToastStore.getState().push({ kind: "success", message, action }),
  error: (message: string, action?: ToastAction) =>
    useToastStore.getState().push({ kind: "error", message, action }),
  info: (message: string, action?: ToastAction) =>
    useToastStore.getState().push({ kind: "info", message, action }),
};
