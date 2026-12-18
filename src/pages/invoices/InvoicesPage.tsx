import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/api";
import type { Invoice } from "@/api/types";
import {
  Badge,
  DataTable,
  DateRange,
  Page,
  PageHeader,
  Pagination,
  SearchInput,
  type Column,
} from "@/components/ui";
import { useDebounced } from "@/hooks/use-debounced";
import { useSettings } from "@/hooks/use-lookups";
import { daysAgo, formatDateTime, formatMoney, toDateInput } from "@/lib/format";
import { PAYMENT_METHODS } from "@/lib/labels";
import { InvoiceDetailDialog } from "./InvoiceDetailDialog";

const PAGE_SIZE = 25;

export function InvoicesPage() {
  const [search, setSearch] = useState("");
  const [range, setRange] = useState({
    from: toDateInput(daysAgo(29)),
    to: toDateInput(new Date()),
  });
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<number | null>(null);
  const q = useDebounced(search.trim());
  const settings = useSettings();
  const prefix = settings.data?.invoicePrefix ?? "INV-";
  const query = { q, page, pageSize: PAGE_SIZE, from: range.from, to: range.to };
  const list = useQuery({
    queryKey: ["invoices", query],
    queryFn: () => api.invoices.list(query),
    placeholderData: keepPreviousData,
  });
  const pageTotal = list.data?.items.reduce((sum, i) => sum + i.total, 0) ?? 0;

  const columns: Column<Invoice>[] = [
    {
      key: "code",
      header: "Số hóa đơn",
      cell: (i) => (
        <span className="font-mono font-medium">{`${prefix}${String(i.id).padStart(6, "0")}`}</span>
      ),
    },
    { key: "time", header: "Thời gian", cell: (i) => formatDateTime(i.createdAt) },
    {
      key: "customer",
      header: "Khách hàng",
      cell: (i) => i.customerName ?? <span className="text-text-muted">Khách lẻ</span>,
    },
    { key: "table", header: "Bàn", cell: (i) => i.tableName ?? "—" },
    { key: "employee", header: "Thu ngân", cell: (i) => i.employeeName ?? "—" },
    {
      key: "payment",
      header: "Thanh toán",
      cell: (i) =>
        i.paymentMethod ? <Badge dot={false}>{PAYMENT_METHODS[i.paymentMethod]}</Badge> : "—",
    },
    { key: "items", header: "SL", align: "right", cell: (i) => i.itemCount },
    {
      key: "total",
      header: "Tổng tiền",
      align: "right",
      cell: (i) => <span className="font-semibold">{formatMoney(i.total)}</span>,
    },
  ];

  return (
    <Page>
      <PageHeader title="Hóa đơn" subtitle="Lịch sử bán hàng, in lại và trả hàng" />
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onValueChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder={`Số hóa đơn (${prefix}000012) hoặc khách hàng`}
          className="w-80"
        />
        <DateRange
          from={range.from}
          to={range.to}
          onChange={(r) => {
            setRange(r);
            setPage(1);
          }}
        />
        {list.data ? (
          <p className="ml-auto text-sm text-text-secondary">
            Trang này:{" "}
            <span className="font-semibold text-text-primary">{formatMoney(pageTotal)}</span>
          </p>
        ) : null}
      </div>
      <DataTable
        columns={columns}
        rows={list.data?.items}
        rowKey={(i) => i.id}
        loading={list.isLoading}
        onRowClick={(i) => setOpenId(i.id)}
        emptyTitle="Không có hóa đơn trong khoảng này"
      />
      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={list.data?.total ?? 0}
        onPageChange={setPage}
      />
      <InvoiceDetailDialog invoiceId={openId} onClose={() => setOpenId(null)} />
    </Page>
  );
}
