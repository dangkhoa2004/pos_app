import { useState } from "react";
import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import type { CartQuote } from "@/api/types";
import {
  Button,
  EmptyState,
  Field,
  IconButton,
  Input,
  MoneyInput,
  ProductImage,
  Select,
} from "@/components/ui";
import { useAllCustomers, useTables } from "@/hooks/use-lookups";
import { formatMoney } from "@/lib/format";
import { TABLE_STATUS } from "@/lib/labels";
import { cn } from "@/lib/cn";
import { unitPrice, useActiveOrder, useCartStore, type CartItem } from "@/stores/cart-store";

/** Right side of the sales screen: the active order's lines, customer, table, code, totals. */
export function CartPanel({
  quote,
  quoteError,
  quoting,
  onPay,
}: {
  quote: CartQuote | undefined;
  quoteError: string | null;
  quoting: boolean;
  onPay: () => void;
}) {
  const order = useActiveOrder();
  const update = useCartStore((s) => s.update);
  const clear = useCartStore((s) => s.clearActive);
  const customers = useAllCustomers();
  const tables = useTables();
  const [code, setCode] = useState(order.discountCode);
  const [codeFor, setCodeFor] = useState(order.id);
  if (codeFor !== order.id) {
    setCodeFor(order.id);
    setCode(order.discountCode);
  }
  const empty = order.items.length === 0;
  const discountError = quoteError && order.discountCode ? quoteError : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        {empty ? (
          <EmptyState
            icon={<ShoppingCart size={20} />}
            title="Chưa có sản phẩm"
            description="Chọn sản phẩm bên trái hoặc quét mã vạch để thêm vào đơn."
          />
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {order.items.map((item) => (
              <CartRow key={item.productId} item={item} />
            ))}
          </ul>
        )}
      </div>

      <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
        <div className="grid grid-cols-2 gap-2">
          <Field label="Khách hàng">
            <Select
              value={order.customerId?.toString() ?? ""}
              onChange={(e) =>
                update({ customerId: e.target.value ? Number(e.target.value) : null })
              }
            >
              <option value="">Khách lẻ</option>
              {customers.data?.items.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.phone ? ` · ${c.phone}` : ""}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Bàn">
            <Select
              value={order.tableId?.toString() ?? ""}
              onChange={(e) => update({ tableId: e.target.value ? Number(e.target.value) : null })}
            >
              <option value="">Mang đi</option>
              {tables.data?.items.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} · {TABLE_STATUS[t.status].label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Mã khuyến mãi" error={discountError ?? undefined}>
          <div className="flex gap-2">
            <Input
              value={code}
              placeholder="VD: SALE10"
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  update({ discountCode: code.trim() });
                }
              }}
              aria-invalid={discountError ? true : undefined}
              className="flex-1"
            />
            {order.discountCode ? (
              <Button
                onClick={() => {
                  setCode("");
                  update({ discountCode: "" });
                }}
              >
                Bỏ mã
              </Button>
            ) : (
              <Button disabled={!code.trim()} onClick={() => update({ discountCode: code.trim() })}>
                Áp dụng
              </Button>
            )}
          </div>
        </Field>
        <Input
          value={order.note}
          placeholder="Ghi chú đơn hàng"
          onChange={(e) => update({ note: e.target.value })}
        />

        <dl className="flex flex-col gap-1 text-sm">
          <Line label="Tạm tính" value={quote?.subtotal} />
          {quote && quote.discountAmount > 0 ? (
            <Line
              label={`Khuyến mãi (${quote.discount?.code ?? ""})`}
              value={-quote.discountAmount}
              className="text-success"
            />
          ) : null}
          {quote && quote.taxRate > 0 ? (
            <Line label={`VAT ${quote.taxRate}%`} value={quote.taxAmount} />
          ) : null}
          <div className="mt-1 flex items-baseline justify-between">
            <dt className="font-medium text-text-primary">Khách phải trả</dt>
            <dd
              className={cn(
                "text-2xl font-semibold text-primary tabular-nums",
                quoting && "opacity-60",
              )}
            >
              {formatMoney(empty ? 0 : quote?.total)}
            </dd>
          </div>
        </dl>
        {quoteError && !discountError ? (
          <p role="alert" className="text-xs text-danger">
            {quoteError}
          </p>
        ) : null}
        <div className="flex gap-2">
          <IconButton
            label="Xóa toàn bộ đơn"
            disabled={empty}
            onClick={clear}
            className="h-[46px]! w-[46px]!"
          >
            <Trash2 size={17} />
          </IconButton>
          <Button
            variant="primary"
            size="lg"
            className="flex-1"
            disabled={empty || !quote || quoting || Boolean(quoteError)}
            onClick={onPay}
          >
            Thanh toán (F9)
          </Button>
        </div>
      </div>
    </div>
  );
}

function Line({
  label,
  value,
  className,
}: {
  label: string;
  value: number | undefined;
  className?: string;
}) {
  return (
    <div className={cn("flex justify-between text-text-secondary", className)}>
      <dt>{label}</dt>
      <dd className="tabular-nums">
        {value !== undefined && value < 0 ? `−${formatMoney(-value)}` : formatMoney(value)}
      </dd>
    </div>
  );
}

function CartRow({ item }: { item: CartItem }) {
  const setQuantity = useCartStore((s) => s.setQuantity);
  const setPrice = useCartStore((s) => s.setPrice);
  const remove = useCartStore((s) => s.removeItem);
  const [editing, setEditing] = useState(false);
  const price = unitPrice(item);
  const over = item.quantity > item.stock;
  return (
    <li className="flex gap-3 py-2.5">
      <ProductImage imagePath={item.imagePath} name={item.name} className="h-12 w-12" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="truncate text-sm font-medium text-text-primary">{item.name}</p>
          <button
            type="button"
            aria-label={`Bỏ ${item.name}`}
            onClick={() => remove(item.productId)}
            className="shrink-0 rounded p-0.5 text-text-muted hover:text-danger"
          >
            <Trash2 size={14} />
          </button>
        </div>
        {editing ? (
          <div className="mt-1 flex items-center gap-2">
            <MoneyInput
              autoFocus
              value={price}
              aria-label="Giá bán cho đơn này"
              onValueChange={(v) => setPrice(item.productId, v === item.listPrice ? null : v)}
              onBlur={() => setEditing(false)}
              onKeyDown={(e) => e.key === "Enter" && setEditing(false)}
              className="w-32"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            title="Bấm để đổi giá bán cho đơn này"
            className={cn(
              "text-xs hover:underline",
              item.customPrice !== null ? "text-warning" : "text-text-secondary",
            )}
          >
            {formatMoney(price)}
            {item.customPrice !== null ? " (giá đã đổi)" : ""}
          </button>
        )}
        <div className="mt-1.5 flex items-center justify-between">
          <div className="glass-chip flex items-center rounded-full">
            <button
              type="button"
              aria-label="Giảm"
              onClick={() => setQuantity(item.productId, item.quantity - 1)}
              className="p-1.5 text-text-secondary hover:text-text-primary"
            >
              <Minus size={13} />
            </button>
            <input
              aria-label={`Số lượng ${item.name}`}
              inputMode="numeric"
              value={item.quantity}
              onChange={(e) => {
                const n = Number(e.target.value.replace(/\D/g, ""));
                if (n > 0) setQuantity(item.productId, n);
              }}
              className="w-9 bg-transparent text-center text-sm text-text-primary tabular-nums outline-none"
            />
            <button
              type="button"
              aria-label="Tăng"
              onClick={() => setQuantity(item.productId, item.quantity + 1)}
              className="p-1.5 text-text-secondary hover:text-text-primary"
            >
              <Plus size={13} />
            </button>
          </div>
          <span className="text-sm font-semibold text-text-primary tabular-nums">
            {formatMoney(price * item.quantity)}
          </span>
        </div>
        {over ? <p className="mt-1 text-xs text-danger">Chỉ còn {item.stock} trong kho</p> : null}
      </div>
    </li>
  );
}
