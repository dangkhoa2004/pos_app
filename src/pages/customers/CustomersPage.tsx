import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus } from "lucide-react";
import { api } from "@/api";
import type { Customer, CustomerInput } from "@/api/types";
import {
  Button,
  ConfirmDialog,
  DataTable,
  Field,
  FormDialog,
  Input,
  Page,
  PageHeader,
  Pagination,
  RowActions,
  SearchInput,
  Textarea,
  type Column,
} from "@/components/ui";
import { saveWith, useCrudMutations } from "@/hooks/use-crud";
import { useDebounced } from "@/hooks/use-debounced";
import { useDialogState } from "@/hooks/use-dialog-state";
import { formatMoney } from "@/lib/format";

const PAGE_SIZE = 20;

const schema = z.object({
  name: z.string().trim().min(1, "Nhập tên khách hàng").max(100),
  phone: z
    .string()
    .trim()
    .regex(/^[\d\s+.-]*$/, "Số điện thoại chỉ gồm chữ số")
    .max(20),
  email: z.union([z.literal(""), z.email("Email không hợp lệ")]),
  address: z.string().trim(),
});

export function CustomersPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search.trim());
  const list = useQuery({
    queryKey: ["customers", q, page],
    queryFn: () => api.customers.list({ q, page, pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const dialogs = useDialogState<Customer>();
  const mutations = useCrudMutations(api.customers, { key: "customers", noun: "khách hàng" });

  const columns: Column<Customer>[] = [
    {
      key: "name",
      header: "Khách hàng",
      cell: (c) => <span className="font-medium">{c.name}</span>,
    },
    { key: "phone", header: "Điện thoại", cell: (c) => c.phone ?? "—" },
    { key: "email", header: "Email", cell: (c) => c.email ?? "—" },
    {
      key: "address",
      header: "Địa chỉ",
      cell: (c) => <span className="line-clamp-1 text-text-secondary">{c.address ?? "—"}</span>,
    },
    { key: "invoices", header: "Số đơn", align: "right", cell: (c) => c.invoiceCount },
    { key: "spent", header: "Đã chi", align: "right", cell: (c) => formatMoney(c.totalSpent) },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (c) => (
        <RowActions onEdit={() => dialogs.openEdit(c)} onDelete={() => dialogs.askDelete(c)} />
      ),
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Khách hàng"
        subtitle="Thông tin liên hệ và lịch sử mua hàng"
        actions={
          <Button variant="primary" onClick={dialogs.openCreate}>
            <Plus size={16} aria-hidden="true" /> Thêm khách hàng
          </Button>
        }
      />
      <SearchInput
        value={search}
        onValueChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        placeholder="Tên, số điện thoại hoặc email"
        className="w-80"
      />
      <DataTable
        columns={columns}
        rows={list.data?.items}
        rowKey={(c) => c.id}
        loading={list.isLoading}
        onRowClick={dialogs.openEdit}
        emptyTitle={q ? "Không tìm thấy khách hàng" : "Chưa có khách hàng"}
      />
      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={list.data?.total ?? 0}
        onPageChange={setPage}
      />
      <CustomerForm
        open={dialogs.formOpen}
        customer={dialogs.editing ?? null}
        onClose={dialogs.closeForm}
        onSave={(input) => saveWith(mutations, dialogs.editing?.id ?? null, input)}
      />
      <ConfirmDialog
        open={dialogs.deleting !== null}
        onOpenChange={(o) => !o && dialogs.closeDelete()}
        title="Xóa khách hàng?"
        description={`"${dialogs.deleting?.name ?? ""}" sẽ bị xóa. Khách đã có hóa đơn thì không xóa được.`}
        loading={mutations.remove.isPending}
        onConfirm={() => {
          if (dialogs.deleting)
            mutations.remove.mutate(dialogs.deleting.id, { onSuccess: dialogs.closeDelete });
        }}
      />
    </Page>
  );
}

function CustomerForm({
  open,
  customer,
  onClose,
  onSave,
}: {
  open: boolean;
  customer: Customer | null;
  onClose: () => void;
  onSave: (input: CustomerInput) => Promise<unknown>;
}) {
  const form = useForm({
    resolver: zodResolver(schema),
    values: {
      name: customer?.name ?? "",
      phone: customer?.phone ?? "",
      email: customer?.email ?? "",
      address: customer?.address ?? "",
    },
  });
  const { errors, isSubmitting } = form.formState;
  const submit = form.handleSubmit(async (v) => {
    await onSave({
      name: v.name,
      phone: v.phone || null,
      email: v.email || null,
      address: v.address || null,
      ...(customer ? { version: customer.version } : {}),
    }).then(onClose, () => undefined);
  });
  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={customer ? "Sửa khách hàng" : "Thêm khách hàng"}
      onSubmit={(e) => void submit(e)}
      submitting={isSubmitting}
    >
      <Field label="Họ tên" error={errors.name?.message}>
        <Input autoFocus {...form.register("name")} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Số điện thoại" error={errors.phone?.message}>
          <Input inputMode="tel" {...form.register("phone")} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" {...form.register("email")} />
        </Field>
      </div>
      <Field label="Địa chỉ">
        <Textarea {...form.register("address")} />
      </Field>
    </FormDialog>
  );
}
