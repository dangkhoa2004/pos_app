import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useToastStore } from "@/stores/toast-store";
import { cn } from "@/lib/cn";

const ICONS = { success: CheckCircle2, danger: XCircle, info: Info } as const;
const COLORS = { success: "text-success", danger: "text-danger", info: "text-primary" } as const;

/** Notices in the bottom-right corner. Mounted once by the app providers. */
export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);
  return (
    <div
      className="pointer-events-none fixed right-5 bottom-5 z-[60] flex w-96 flex-col gap-2"
      aria-live="polite"
      data-print-hide
    >
      {toasts.map((t) => {
        const Icon = ICONS[t.tone];
        return (
          <div
            key={t.id}
            role={t.tone === "danger" ? "alert" : "status"}
            className="glass-strong animate-enter pointer-events-auto flex items-start gap-3 rounded-2xl px-4 py-3"
          >
            <Icon size={18} className={cn("mt-0.5 shrink-0", COLORS[t.tone])} aria-hidden="true" />
            <p className="flex-1 text-sm text-text-primary">{t.message}</p>
            <button
              type="button"
              aria-label="Đóng thông báo"
              onClick={() => dismiss(t.id)}
              className="rounded-full p-0.5 text-text-muted hover:text-text-primary"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
