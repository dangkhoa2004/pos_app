import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Printer, Undo2 } from "lucide-react";
import { api } from "@/api";
import { Button, ConfirmDialog, Dialog, Spinner, Switch } from "@/components/ui";
import { SALES_KEYS } from "@/hooks/use-crud";
import { useSettings } from "@/hooks/use-lookups";
import { useIsAdmin } from "@/stores/auth-store";
import { toast } from "@/stores/toast-store";
import { InvoiceReceipt } from "./InvoiceReceipt";

/** An invoice as its receipt, with print and (for admins) return/cancel. */
export function InvoiceDetailDialog({
  invoiceId,
  onClose,
}: {
  invoiceId: number | null;
  onClose: () => void;
}) {
  const admin = useIsAdmin();
  const settings = useSettings();
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const [restock, setRestock] = useState(true);
  const detail = useQuery({
    queryKey: ["invoices", "detail", invoiceId],
    queryFn: () => api.invoices.get(invoiceId ?? 0),
    enabled: invoiceId !== null,
  });
  const refund = useMutation({
    mutationFn: () => api.invoices.refund(invoiceId ?? 0, restock),
    onSuccess: () => {
      for (const key of SALES_KEYS) void qc.invalidateQueries({ queryKey: [key] });
      toast.success(restock ? "Đã trả hàng và cộng lại tồn kho" : "Đã hủy hóa đơn");
      setConfirm(false);
      onClose();
    },
    onError: toast.error,
  });

  return (
    <>
      <Dialog
        open={invoiceId !== null}
        onOpenChange={(o) => !o && onClose()}
        title={detail.data ? `Hóa đơn ${detail.data.code}` : "Hóa đơn"}
        footer={
          detail.data ? (
            <>
              {admin ? (
                <Button variant="danger" onClick={() => setConfirm(true)} className="mr-auto">
                  <Undo2 size={15} aria-hidden="true" /> Trả hàng / Hủy
                </Button>
              ) : null}
              <Button onClick={onClose}>Đóng</Button>
              <Button variant="primary" onClick={() => window.print()}>
                <Printer size={15} aria-hidden="true" /> In lại
              </Button>
            </>
          ) : undefined
        }
      >
        {detail.isLoading ? <Spinner /> : null}
        {detail.isError ? <p className="text-sm text-danger">{detail.error.message}</p> : null}
        {detail.data ? <InvoiceReceipt invoice={detail.data} settings={settings.data} /> : null}
      </Dialog>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Trả hàng / hủy hóa đơn?"
        description="Hóa đơn sẽ bị xóa khỏi doanh thu. Thao tác này được ghi vào nhật ký."
        confirmLabel="Xác nhận"
        loading={refund.isPending}
        onConfirm={() => refund.mutate()}
      >
        <label className="mb-4 flex items-center gap-3 text-sm text-text-primary">
          <Switch label="Cộng lại tồn kho" checked={restock} onCheckedChange={setRestock} />
          Cộng số lượng đã bán trở lại kho
        </label>
      </ConfirmDialog>
    </>
  );
}
