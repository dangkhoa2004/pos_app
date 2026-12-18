import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartLine, Product } from "@/api/types";

export interface CartItem {
  productId: number;
  name: string;
  imagePath: string | null;
  /** Catalogue price when the item was added. */
  listPrice: number;
  /** A price changed by the cashier for this sale, if any. */
  customPrice: number | null;
  quantity: number;
  stock: number;
}

export interface Order {
  id: string;
  label: string;
  items: CartItem[];
  customerId: number | null;
  tableId: number | null;
  discountCode: string;
  note: string;
}

interface CartState {
  orders: Order[];
  activeId: string;
  counter: number;
  newOrder: () => void;
  closeOrder: (id: string) => void;
  select: (id: string) => void;
  addProduct: (product: Product, quantity?: number) => void;
  setQuantity: (productId: number, quantity: number) => void;
  setPrice: (productId: number, price: number | null) => void;
  removeItem: (productId: number) => void;
  update: (patch: Partial<Pick<Order, "customerId" | "tableId" | "discountCode" | "note">>) => void;
  clearActive: () => void;
}

function emptyOrder(n: number): Order {
  return {
    id: `order-${Date.now()}-${n}`,
    label: `Đơn ${n}`,
    items: [],
    customerId: null,
    tableId: null,
    discountCode: "",
    note: "",
  };
}

const first = emptyOrder(1);

/**
 * The sales screen's open orders. Several orders can be open at once (one per tab), like the
 * order tabs of the old Java app; each keeps its own items, customer, table and discount code.
 */
export const useCartStore = create<CartState>()(
  persist(
    (set) => {
      const patchActive = (fn: (o: Order) => Order) =>
        set((s) => ({ orders: s.orders.map((o) => (o.id === s.activeId ? fn(o) : o)) }));
      return {
        orders: [first],
        activeId: first.id,
        counter: 1,
        newOrder: () =>
          set((s) => {
            const order = emptyOrder(s.counter + 1);
            return { orders: [...s.orders, order], activeId: order.id, counter: s.counter + 1 };
          }),
        closeOrder: (id) =>
          set((s) => {
            const rest = s.orders.filter((o) => o.id !== id);
            if (rest.length === 0) {
              const order = emptyOrder(s.counter + 1);
              return { orders: [order], activeId: order.id, counter: s.counter + 1 };
            }
            const activeId = s.activeId === id ? (rest[rest.length - 1]?.id ?? "") : s.activeId;
            return { orders: rest, activeId };
          }),
        select: (id) => set({ activeId: id }),
        addProduct: (product, quantity = 1) =>
          patchActive((o) => {
            const existing = o.items.find((i) => i.productId === product.id);
            const items = existing
              ? o.items.map((i) =>
                  i.productId === product.id
                    ? { ...i, quantity: i.quantity + quantity, stock: product.quantity }
                    : i,
                )
              : [
                  ...o.items,
                  {
                    productId: product.id,
                    name: product.name,
                    imagePath: product.imagePath,
                    listPrice: product.price,
                    customPrice: null,
                    quantity,
                    stock: product.quantity,
                  },
                ];
            return { ...o, items };
          }),
        setQuantity: (productId, quantity) =>
          patchActive((o) => ({
            ...o,
            items:
              quantity <= 0
                ? o.items.filter((i) => i.productId !== productId)
                : o.items.map((i) => (i.productId === productId ? { ...i, quantity } : i)),
          })),
        setPrice: (productId, price) =>
          patchActive((o) => ({
            ...o,
            items: o.items.map((i) =>
              i.productId === productId ? { ...i, customPrice: price } : i,
            ),
          })),
        removeItem: (productId) =>
          patchActive((o) => ({ ...o, items: o.items.filter((i) => i.productId !== productId) })),
        update: (patch) => patchActive((o) => ({ ...o, ...patch })),
        clearActive: () =>
          patchActive((o) => ({
            ...o,
            items: [],
            customerId: null,
            tableId: null,
            discountCode: "",
            note: "",
          })),
      };
    },
    { name: "pos-cart" },
  ),
);

export function useActiveOrder(): Order {
  return useCartStore((s) => s.orders.find((o) => o.id === s.activeId) ?? s.orders[0] ?? first);
}

export function unitPrice(item: CartItem): number {
  return item.customPrice ?? item.listPrice;
}

/** Cart lines as the API expects them. */
export function toCartLines(items: CartItem[]): CartLine[] {
  return items.map((i) => ({
    productId: i.productId,
    quantity: i.quantity,
    ...(i.customPrice !== null ? { unitPrice: i.customPrice } : {}),
  }));
}
