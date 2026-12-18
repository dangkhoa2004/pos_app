import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { api } from "@/api";
import type { StockInput, StockKind, StockMovement } from "@/api/types";
import {
  Badge,
  Button,
  DataTable,
  Field,
  FormDialog,
  Input,
  Page,
  PageHeader,
  Pagination,
  SegmentedControl,
  Select,
  Textarea,
  type Column,
} from "@/components/ui";
import { SALES_KEYS } from "@/hooks/use-crud";
import { formatDateTime } from "@/lib/format";
import { LOW_STOCK } from "@/lib/labels";
import { toast } from "@/stores/toast-store";

const PAGE_SIZE = 25;

const schema = z.object({
  productId: z.string().min(1, "Chọn sản phẩm"),
  quantity: z.number({ error: "Nhập số lượng" }).int().positive("Phải lớn hơn 0"),
  note: z.string().trim(),
});

/** Stock movements in and out, and the forms to record them. */
export function StockPage() {
  const [kind, setKind] = useState<"all" | StockKind>("all");
  const [page, setPage] = useState(1);
  const [recording, setRecording] = useState<StockKind | null>(null);
  const qc = useQueryClient();
  const query = { page, pageSize: PAGE_SIZE, ...(kind !== "all" ? { kind } : {}) };
  const list = useQuery({
    queryKey: ["stock", query],
    queryFn: () => api.stock.list(query),
    placeholderData: keepPreviousData,
  });
  const lowStock = useQuery({
    queryKey: ["products", "low"],
    queryFn: () => api.products.list({ maxQuantity: LOW_STOCK, pageSize: 50 }),
  });
  const record = useMutation({
    mutationFn: ({ kind: k, input }: { kind: StockKind; input: StockInput }) =>
      api.stock.record(k, input),
    onSuccess: (product, { kind: k }) => {
      for (const key of SALES_KEYS) void qc.invalidateQueries({ queryKey: [key] });
      toast.success(
        `Đã ${k === "in" ? "nhập" : "xuất"} kho. ${product.name} còn ${product.quantity}.`,
      );
      setRecording(null);
    },
    onError: toast.error,
  });

  const columns: Column<StockMovement>[] = [
    {
      key: "kind",
      header: "Loại",
      cell: (m) =>
        m.kind === "in" ? <Badge tone="success">Nhập</Badge> : <Badge tone="warning">Xuất</Badge>,
    },
    {
      key: "product",
      header: "Sản phẩm",
      cell: (m) => <span className="font-medium">{m.productName ?? "—"}</span>,
    },
    {
      key: "quantity",
      header: "Số lượng",
      align: "right",
      cell: (m) => (
        <span className={m.kind === "in" ? "text-success" : "text-warning"}>
          {m.kind === "in" ? "+" : "−"}
          {m.quantity}
        </span>
      ),
    },
    {
      key: "note",
      header: "Ghi chú",
      cell: (m) => <span className="text-text-secondary">{m.note ?? "—"}</span>,
    },
    { key: "time", header: "Thời gian", cell: (m) => formatDateTime(m.createdAt) },
  ];

  return (
    <Page>
      <PageHeader
        title="Kho hàng"
        subtitle="Lịch sử nhập, xuất kho và hàng sắp hết"
        actions={
          <>
            <Button onClick={() => setRecording("out")}>
              <ArrowUpFromLine size={16} aria-hidden="true" /> Xuất kho
            </Button>
            <Button variant="primary" onClick={() => setRecording("in")}>
              <ArrowDownToLine size={16} aria-hidden="true" /> Nhập kho
            </Button>
          </>
        }
      />
      {lowStock.data && lowStock.data.total > 0 ? (
        <div className="glass flex flex-wrap items-center gap-2 rounded-(--radius-card) px-4 py-3">
          <span className="text-sm font-medium text-warning">Sắp hết hàng:</span>
          {lowStock.data.items.map((p) => (
            <Badge key={p.id} tone={p.quantity <= 0 ? "danger" : "warning"}>
              {p.name} · {p.quantity}
            </Badge>
          ))}
        </div>
      ) : null}
      <SegmentedControl
        label="Loại phiếu"
        value={kind}
        onChange={(k) => {
          setKind(k);
          setPage(1);
        }}
        options={[
          { value: "all", label: "Tất cả" },
          { value: "in", label: "Nhập kho" },
          { value: "out", label: "Xuất kho" },
        ]}
        className="self-start"
      />
      <DataTable
        columns={columns}
        rows={list.data?.items}
        rowKey={(m) => `${m.kind}-${m.id}`}
        loading={list.isLoading}
        emptyTitle="Chưa có phiếu kho"
      />
      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={list.data?.total ?? 0}
        onPageChange={setPage}
      />
      <StockForm
        kind={recording}
        onClose={() => setRecording(null)}
        submitting={record.isPending}
        onSave={(k, input) => record.mutate({ kind: k, input })}
      />
    </Page>
  );
}

function StockForm({
  kind,
  onClose,
  submitting,
  onSave,
}: {
  kind: StockKind | null;
  onClose: () => void;
  submitting: boolean;
  onSave: (kind: StockKind, input: StockInput) => void;
}) {
  const products = useQuery({
    queryKey: ["products", "all"],
    queryFn: () => api.products.list({ pageSize: 200 }),
    enabled: kind !== null,
  });
  const form = useForm({
    resolver: zodResolver(schema),
    values: { productId: "", quantity: 1, note: "" },
  });
  const { errors } = form.formState;
  const selected = products.data?.items.find((p) => String(p.id) === form.watch("productId"));
  const submit = form.handleSubmit((v) => {
    if (kind)
      onSave(kind, { productId: Number(v.productId), quantity: v.quantity, note: v.note || null });
  });
  return (
    <FormDialog
      open={kind !== null}
      onOpenChange={(o) => !o && onClose()}
      title={kind === "in" ? "Nhập kho" : "Xuất kho"}
      onSubmit={(e) => void submit(e)}
      submitting={submitting}
      submitLabel={kind === "in" ? "Nhập kho" : "Xuất kho"}
    >
      <Field
        label="Sản phẩm"
        error={errors.productId?.message}
        hint={selected ? `Đang còn ${selected.quantity} trong kho` : undefined}
      >
        <Select {...form.register("productId")}>
          <option value="">Chọn sản phẩm…</option>
          {products.data?.items.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} (còn {p.quantity})
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Số lượng" error={errors.quantity?.message}>
        <Input type="number" min={1} {...form.register("quantity", { valueAsNumber: true })} />
      </Field>
      <Field label="Ghi chú">
        <Textarea
          placeholder={
            kind === "in" ? "VD: Nhập lô mới từ nhà cung cấp" : "VD: Hàng hỏng, chuyển chi nhánh"
          }
          {...form.register("note")}
        />
      </Field>
    </FormDialog>
  );
}
