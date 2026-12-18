import type { InvoiceDetail, Settings } from "@/api/types";
import { formatDateTime, formatMoney } from "@/lib/format";
import { PAYMENT_METHODS } from "@/lib/labels";

/**
 * A printable receipt. Marked `data-print`, so window.print() puts only this on paper
 * (80 mm roll width, see globals.css).
 */
export function InvoiceReceipt({
  invoice,
  settings,
  change,
}: {
  invoice: InvoiceDetail;
  settings: Settings | undefined;
  change?: number;
}) {
  const payment = invoice.payments[0];
  return (
    <div
      data-print
      className="rounded-2xl bg-white px-5 py-5 font-mono text-[12.5px] text-neutral-900"
    >
      <div className="text-center">
        <p className="text-sm font-bold">{settings?.storeName ?? "POS App"}</p>
        {settings?.address ? <p className="text-[11px]">{settings.address}</p> : null}
        {settings?.phone ? <p className="text-[11px]">ĐT: {settings.phone}</p> : null}
        <p className="mt-3 text-sm font-bold">HÓA ĐƠN BÁN HÀNG</p>
        <p>{invoice.code}</p>
        <p className="text-[11px]">{formatDateTime(invoice.createdAt)}</p>
      </div>
      <div className="mt-3 space-y-0.5 text-[11.5px]">
        <p>Thu ngân: {invoice.employeeName ?? "—"}</p>
        {invoice.customerName ? <p>Khách hàng: {invoice.customerName}</p> : null}
        {invoice.tableName ? <p>Bàn: {invoice.tableName}</p> : null}
      </div>
      <hr className="my-2 border-dashed border-neutral-400" />
      <table className="w-full">
        <tbody>
          {invoice.items.map((i) => (
            <tr key={i.id} className="align-top">
              <td className="py-0.5 pr-2">
                {i.productName ?? "Sản phẩm đã xóa"}
                <br />
                <span className="text-[11px] text-neutral-600">
                  {i.quantity} × {formatMoney(i.unitPrice)}
                </span>
              </td>
              <td className="py-0.5 text-right whitespace-nowrap">
                {formatMoney(i.quantity * i.unitPrice)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <hr className="my-2 border-dashed border-neutral-400" />
      <Row label="Tạm tính" value={formatMoney(invoice.subtotal)} />
      {invoice.discountAmount > 0 ? (
        <Row
          label={`Khuyến mãi${invoice.discountCode ? ` (${invoice.discountCode})` : ""}`}
          value={`−${formatMoney(invoice.discountAmount)}`}
        />
      ) : null}
      {invoice.taxAmount > 0 ? (
        <Row label={`VAT (${settings?.taxRate ?? 0}%)`} value={formatMoney(invoice.taxAmount)} />
      ) : null}
      <div className="mt-1 flex justify-between text-sm font-bold">
        <span>TỔNG CỘNG</span>
        <span>{formatMoney(invoice.total)}</span>
      </div>
      {payment ? (
        <Row
          label={`Thanh toán: ${PAYMENT_METHODS[payment.method]}`}
          value={formatMoney(payment.amount)}
        />
      ) : null}
      {change !== undefined && change > 0 ? (
        <Row label="Tiền thừa" value={formatMoney(change)} />
      ) : null}
      {payment?.note ? <p className="mt-1 text-[11px] text-neutral-600">{payment.note}</p> : null}
      <p className="mt-4 text-center text-[11px]">Cảm ơn quý khách và hẹn gặp lại!</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span>{label}</span>
      <span className="whitespace-nowrap">{value}</span>
    </div>
  );
}
