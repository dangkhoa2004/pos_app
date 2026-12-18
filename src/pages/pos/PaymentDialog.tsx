import { useState, type SyntheticEvent } from "react";
import { Banknote, CreditCard, Smartphone } from "lucide-react";
import type { PaymentMethod } from "@/api/types";
import { Button, Dialog, Field, MoneyInput } from "@/components/ui";
import { formatMoney } from "@/lib/format";
import { PAYMENT_METHODS } from "@/lib/labels";
import { cn } from "@/lib/cn";
import { quickAmounts } from "@/lib/payment";

const METHOD_ICONS: Record<PaymentMethod, typeof Banknote> = {
  cash: Banknote,
  card: CreditCard,
  momo: Smartphone,
  zalo: Smartphone,
  vnpay: Smartphone,
};

/** Choose how the customer pays and, for cash, how much they hand over. */
export function PaymentDialog({
  open,
  onOpenChange,
  total,
  submitting,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  total: number;
  submitting: boolean;
  onConfirm: (method: PaymentMethod, amountReceived: number) => void;
}) {
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [received, setReceived] = useState(total);
  const [lastTotal, setLastTotal] = useState(total);
  if (lastTotal !== total) {
    setLastTotal(total);
    setReceived(total);
  }
  const cash = method === "cash";
  const paid = cash ? received : total;
  const short = paid < total;

  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    if (!short) onConfirm(method, paid);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Thanh toán" size="md">
      <form onSubmit={submit} className="flex flex-col gap-5">
        <div className="glass-chip flex items-baseline justify-between rounded-2xl px-5 py-4">
          <span className="text-sm text-text-secondary">Khách phải trả</span>
          <span className="text-3xl font-semibold text-primary tabular-nums">
            {formatMoney(total)}
          </span>
        </div>
        <div role="radiogroup" aria-label="Hình thức thanh toán" className="grid grid-cols-5 gap-2">
          {(Object.keys(PAYMENT_METHODS) as PaymentMethod[]).map((m) => {
            const Icon = METHOD_ICONS[m];
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={method === m}
                onClick={() => setMethod(m)}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-xs transition-colors",
                  method === m
                    ? "border-primary bg-primary/15 text-text-primary"
                    : "glass-chip border-transparent text-text-secondary hover:text-text-primary",
                )}
              >
                <Icon size={18} aria-hidden="true" />
                <span className="text-center leading-tight">{PAYMENT_METHODS[m]}</span>
              </button>
            );
          })}
        </div>
        {cash ? (
          <>
            <Field label="Tiền khách đưa">
              <MoneyInput autoFocus value={received} onValueChange={setReceived} />
            </Field>
            <div className="flex flex-wrap gap-2">
              {quickAmounts(total).map((v) => (
                <Button key={v} size="sm" onClick={() => setReceived(v)}>
                  {formatMoney(v)}
                </Button>
              ))}
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-text-secondary">
                {short ? "Còn thiếu" : "Tiền thừa trả khách"}
              </span>
              <span
                className={cn(
                  "text-xl font-semibold tabular-nums",
                  short ? "text-danger" : "text-success",
                )}
              >
                {formatMoney(Math.abs(received - total))}
              </span>
            </div>
          </>
        ) : (
          <p className="text-sm text-text-secondary">
            Xác nhận sau khi khách đã thanh toán đủ {formatMoney(total)} qua{" "}
            {PAYMENT_METHODS[method]}.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button onClick={() => onOpenChange(false)}>Hủy</Button>
          <Button type="submit" variant="primary" size="lg" disabled={short} loading={submitting}>
            Xác nhận thanh toán
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
