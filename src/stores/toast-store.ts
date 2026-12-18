import { create } from "zustand";

export type ToastTone = "success" | "danger" | "info";

export interface Toast {
  id: number;
  tone: ToastTone;
  message: string;
}

interface ToastState {
  toasts: Toast[];
  push: (tone: ToastTone, message: string) => void;
  dismiss: (id: number) => void;
}

let nextId = 1;

export const useToastStore = create<ToastState>()((set) => ({
  toasts: [],
  push: (tone, message) => {
    const id = nextId++;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, tone, message }] }));
    window.setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 4000);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

/** Short notices from anywhere: `toast.success("Đã lưu")`. */
export const toast = {
  success: (message: string) => useToastStore.getState().push("success", message),
  error: (error: unknown) =>
    useToastStore
      .getState()
      .push("danger", error instanceof Error ? error.message : "Đã có lỗi xảy ra"),
  info: (message: string) => useToastStore.getState().push("info", message),
};
