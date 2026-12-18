import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { api } from "@/api";
import type { CheckoutResponse, PaymentMethod, Product } from "@/api/types";
import { Button, Card, Dialog } from "@/components/ui";
import { useDebounced } from "@/hooks/use-debounced";
import { useSettings } from "@/hooks/use-lookups";
import { SALES_KEYS } from "@/hooks/use-crud";
import { toCartLines, useActiveOrder, useCartStore } from "@/stores/cart-store";
import { toast } from "@/stores/toast-store";
import { InvoiceReceipt } from "@/pages/invoices/InvoiceReceipt";
import { CartPanel } from "./CartPanel";
import { OrderTabs } from "./OrderTabs";
import { PaymentDialog } from "./PaymentDialog";
import { ProductBrowser } from "./ProductBrowser";

/** The sales screen: pick products, build the order, take the payment, print the receipt. */
export function PosPage() {
  const order = useActiveOrder();
  const addProduct = useCartStore((s) => s.addProduct);
  const clearActive = useCartStore((s) => s.clearActive);
  const settings = useSettings();
  const qc = useQueryClient();
  const [paying, setPaying] = useState(false);
  const [receipt, setReceipt] = useState<CheckoutResponse | null>(null);

  // Totals always come from the server, so the screen and the invoice agree.
  const lines = toCartLines(order.items);
  const cartKey = useDebounced(JSON.stringify([lines, order.discountCode]), 200);
  const [debouncedLines, debouncedCode] = JSON.parse(cartKey) as [typeof lines, string];
  const quote = useQuery({
    queryKey: ["quote", cartKey],
    queryFn: () => api.invoices.quote(debouncedLines, debouncedCode || null),
    // Keyed on the debounced cart, so a request never goes out for a cart that was still empty.
    enabled: debouncedLines.length > 0,
    placeholderData: keepPreviousData,
    retry: false,
  });

  const checkout = useMutation({
    mutationFn: ({ method, amount }: { method: PaymentMethod; amount: number }) =>
      api.invoices.checkout({
        items: lines,
        customerId: order.customerId,
        tableId: order.tableId,
        discountCode: order.discountCode || null,
        note: order.note || null,
        paymentMethod: method,
        amountReceived: amount,
      }),
    onSuccess: (result) => {
      setPaying(false);
      setReceipt(result);
      clearActive();
      for (const key of SALES_KEYS) void qc.invalidateQueries({ queryKey: [key] });
      toast.success(`Đã thanh toán hóa đơn ${result.invoice.code}`);
    },
    onError: toast.error,
  });

  const canPay =
    lines.length > 0 && quote.data !== undefined && !quote.isError && !quote.isFetching;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "F9" && canPay) {
        e.preventDefault();
        setPaying(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canPay]);

  const pick = (p: Product) => {
    const inCart = order.items.find((i) => i.productId === p.id)?.quantity ?? 0;
    if (inCart + 1 > p.quantity) {
      toast.info(`${p.name} chỉ còn ${p.quantity} trong kho`);
      return;
    }
    addProduct(p);
  };

  return (
    <div className="flex h-full gap-2">
      <Card className="min-w-0 flex-1 p-4!">
        <ProductBrowser onPick={pick} />
      </Card>
      <Card className="flex w-[400px] shrink-0 flex-col gap-3 p-4!">
        <OrderTabs />
        <div className="min-h-0 flex-1">
          <CartPanel
            quote={lines.length > 0 ? quote.data : undefined}
            quoteError={lines.length > 0 && quote.isError ? quote.error.message : null}
            quoting={quote.isFetching}
            onPay={() => setPaying(true)}
          />
        </div>
      </Card>

      <PaymentDialog
        open={paying}
        onOpenChange={setPaying}
        total={quote.data?.total ?? 0}
        submitting={checkout.isPending}
        onConfirm={(method, amount) => checkout.mutate({ method, amount })}
      />

      <Dialog
        open={receipt !== null}
        onOpenChange={(o) => !o && setReceipt(null)}
        title="Thanh toán thành công"
        description={receipt ? `Hóa đơn ${receipt.invoice.code}` : undefined}
        footer={
          <>
            <Button onClick={() => setReceipt(null)}>Đơn tiếp theo</Button>
            <Button variant="primary" onClick={() => window.print()}>
              <Printer size={15} aria-hidden="true" /> In hóa đơn
            </Button>
          </>
        }
      >
        {receipt ? (
          <InvoiceReceipt
            invoice={receipt.invoice}
            settings={settings.data}
            change={receipt.change}
          />
        ) : null}
      </Dialog>
    </div>
  );
}
