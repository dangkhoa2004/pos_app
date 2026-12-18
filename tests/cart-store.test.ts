import { beforeEach, describe, expect, it } from "vitest";
import type { Product } from "@/api/types";
import { toCartLines, useCartStore } from "@/stores/cart-store";

const coffee: Product = {
  id: 1,
  barcode: "BC1",
  name: "Cà phê đen",
  price: 25000,
  quantity: 100,
  imagePath: null,
  categoryId: 2,
  categoryName: "Đồ uống",
  createdAt: null,
  version: 1,
};
const tea: Product = { ...coffee, id: 2, name: "Trà sữa", price: 30000 };

const active = () => {
  const s = useCartStore.getState();
  const order = s.orders.find((o) => o.id === s.activeId);
  if (!order) throw new Error("no active order");
  return order;
};

describe("cart store", () => {
  beforeEach(() => {
    const s = useCartStore.getState();
    for (const o of [...s.orders]) s.closeOrder(o.id);
  });

  it("merges the same product into one line", () => {
    const s = useCartStore.getState();
    s.addProduct(coffee);
    s.addProduct(coffee);
    s.addProduct(tea);
    expect(active().items.map((i) => [i.productId, i.quantity])).toEqual([
      [1, 2],
      [2, 1],
    ]);
  });

  it("drops a line when its quantity reaches zero", () => {
    const s = useCartStore.getState();
    s.addProduct(coffee);
    s.setQuantity(1, 0);
    expect(active().items).toEqual([]);
  });

  it("sends a custom price only when the cashier changed it", () => {
    const s = useCartStore.getState();
    s.addProduct(coffee);
    s.addProduct(tea);
    s.setPrice(2, 28000);
    expect(toCartLines(active().items)).toEqual([
      { productId: 1, quantity: 1 },
      { productId: 2, quantity: 1, unitPrice: 28000 },
    ]);
  });

  it("keeps each order tab separate", () => {
    const s = useCartStore.getState();
    s.addProduct(coffee);
    const first = useCartStore.getState().activeId;
    s.newOrder();
    s.addProduct(tea);
    expect(active().items.map((i) => i.productId)).toEqual([2]);
    s.select(first);
    expect(active().items.map((i) => i.productId)).toEqual([1]);
    expect(useCartStore.getState().orders).toHaveLength(2);
  });

  it("always keeps one order open", () => {
    const s = useCartStore.getState();
    s.closeOrder(useCartStore.getState().activeId);
    expect(useCartStore.getState().orders).toHaveLength(1);
  });
});
