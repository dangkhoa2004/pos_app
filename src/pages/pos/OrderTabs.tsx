import { Plus, X } from "lucide-react";
import { useCartStore } from "@/stores/cart-store";
import { IconButton } from "@/components/ui";
import { cn } from "@/lib/cn";

/** Several orders open at once, one tab each (for serving more than one table). */
export function OrderTabs() {
  const orders = useCartStore((s) => s.orders);
  const activeId = useCartStore((s) => s.activeId);
  const select = useCartStore((s) => s.select);
  const close = useCartStore((s) => s.closeOrder);
  const add = useCartStore((s) => s.newOrder);
  return (
    <div className="flex items-center gap-1">
      <div className="scrollbar-none flex min-w-0 flex-1 gap-1 overflow-x-auto" role="tablist">
        {orders.map((o) => {
          const active = o.id === activeId;
          const count = o.items.reduce((n, i) => n + i.quantity, 0);
          return (
            <div
              key={o.id}
              className={cn(
                "flex shrink-0 items-center rounded-full pl-3 text-xs transition-colors",
                active ? "bg-primary text-on-primary" : "glass-chip text-text-secondary",
              )}
            >
              <button
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => select(o.id)}
                className="py-1.5 font-medium"
              >
                {o.label}
                {count > 0 ? <span className="ml-1 opacity-75">({count})</span> : null}
              </button>
              <button
                type="button"
                aria-label={`Đóng ${o.label}`}
                onClick={() => close(o.id)}
                className="ml-1 rounded-full p-1.5 opacity-70 hover:opacity-100"
              >
                <X size={12} />
              </button>
            </div>
          );
        })}
      </div>
      <IconButton label="Đơn mới" onClick={add}>
        <Plus size={16} />
      </IconButton>
    </div>
  );
}
