import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus } from "lucide-react";
import { api } from "@/api";
import type { Discount, DiscountInput } from "@/api/types";
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  Field,
  FormDialog,
  Input,
  Page,
  PageHeader,
  RowActions,
  Select,
  Switch,
  type Column,
} from "@/components/ui";
import { saveWith, useCrudMutations } from "@/hooks/use-crud";
import { useDialogState } from "@/hooks/use-dialog-state";
import { useDiscounts } from "@/hooks/use-lookups";
import { formatDateTime, formatMoney, fromDateTimeInput, toDateTimeInput } from "@/lib/format";
import { useIsAdmin } from "@/stores/auth-store";
import { discountState } from "@/lib/discount";

const schema = z
  .object({
    code: z.string().trim().min(1, "Nhập mã").max(50).regex(/^\S+$/, "Mã không có khoảng trắng"),
    description: z.string().trim(),
    discountType: z.enum(["percent", "amount"]),
    value: z.number({ error: "Nhập giá trị" }).positive("Giá trị phải lớn hơn 0"),
    startDate: z.string(),
    endDate: z.string(),
    active: z.boolean(),
  })
  .refine((v) => v.discountType !== "percent" || v.value <= 100, {
    path: ["value"],
    error: "Tối đa 100%",
  })
  .refine((v) => !v.startDate || !v.endDate || v.endDate >= v.startDate, {
    path: ["endDate"],
    error: "Phải sau ngày bắt đầu",
  });

export function DiscountsPage() {
  const list = useDiscounts();
  const admin = useIsAdmin();
  const dialogs = useDialogState<Discount>();
  const mutations = useCrudMutations(api.discounts, { key: "discounts", noun: "mã khuyến mãi" });

  const columns: Column<Discount>[] = [
    {
      key: "code",
      header: "Mã",
      cell: (d) => <span className="font-mono font-semibold">{d.code}</span>,
    },
    {
      key: "description",
      header: "Mô tả",
      cell: (d) => <span className="text-text-secondary">{d.description ?? "—"}</span>,
    },
    {
      key: "value",
      header: "Giảm",
      align: "right",
      cell: (d) => (d.discountType === "percent" ? `${d.value}%` : formatMoney(d.value)),
    },
    {
      key: "period",
      header: "Thời gian",
      cell: (d) => (
        <span className="text-xs text-text-secondary">
          {formatDateTime(d.startDate)} → {formatDateTime(d.endDate)}
        </span>
      ),
    },
    {
      key: "state",
      header: "Trạng thái",
      cell: (d) => {
        const s = discountState(d);
        return <Badge tone={s.tone}>{s.label}</Badge>;
      },
    },
    ...(admin
      ? [
          {
            key: "actions",
            header: "",
            align: "right" as const,
            cell: (d: Discount) => (
              <RowActions
                onEdit={() => dialogs.openEdit(d)}
                onDelete={() => dialogs.askDelete(d)}
              />
            ),
          },
        ]
      : []),
  ];

  return (
    <Page>
      <PageHeader
        title="Khuyến mãi"
        subtitle={
          admin ? "Mã giảm giá áp dụng khi thanh toán" : "Chỉ quản trị viên được tạo hoặc sửa mã"
        }
        actions={
          admin ? (
            <Button variant="primary" onClick={dialogs.openCreate}>
              <Plus size={16} aria-hidden="true" /> Tạo mã
            </Button>
          ) : null
        }
      />
      <DataTable
        columns={columns}
        rows={list.data?.items}
        rowKey={(d) => d.id}
        loading={list.isLoading}
        {...(admin ? { onRowClick: dialogs.openEdit } : {})}
        emptyTitle="Chưa có mã khuyến mãi"
      />
      <DiscountForm
        open={dialogs.formOpen}
        discount={dialogs.editing ?? null}
        onClose={dialogs.closeForm}
        onSave={(input) => saveWith(mutations, dialogs.editing?.id ?? null, input)}
      />
      <ConfirmDialog
        open={dialogs.deleting !== null}
        onOpenChange={(o) => !o && dialogs.closeDelete()}
        title="Xóa mã khuyến mãi?"
        description={`Mã ${dialogs.deleting?.code ?? ""} sẽ bị xóa. Mã đã dùng trong hóa đơn thì chỉ tắt được.`}
        loading={mutations.remove.isPending}
        onConfirm={() => {
          if (dialogs.deleting)
            mutations.remove.mutate(dialogs.deleting.id, { onSuccess: dialogs.closeDelete });
        }}
      />
    </Page>
  );
}

function DiscountForm({
  open,
  discount,
  onClose,
  onSave,
}: {
  open: boolean;
  discount: Discount | null;
  onClose: () => void;
  onSave: (input: DiscountInput) => Promise<unknown>;
}) {
  const form = useForm({
    resolver: zodResolver(schema),
    values: {
      code: discount?.code ?? "",
      description: discount?.description ?? "",
      discountType: discount?.discountType ?? "percent",
      value: discount?.value ?? 10,
      startDate: toDateTimeInput(discount?.startDate),
      endDate: toDateTimeInput(discount?.endDate),
      active: discount?.active ?? true,
    },
  });
  const { errors, isSubmitting } = form.formState;
  const type = form.watch("discountType");
  const submit = form.handleSubmit(async (v) => {
    await onSave({
      code: v.code.toUpperCase(),
      description: v.description || null,
      discountType: v.discountType,
      value: v.value,
      startDate: fromDateTimeInput(v.startDate),
      endDate: fromDateTimeInput(v.endDate),
      active: v.active,
    }).then(onClose, () => undefined);
  });
  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={discount ? "Sửa mã khuyến mãi" : "Tạo mã khuyến mãi"}
      onSubmit={(e) => void submit(e)}
      submitting={isSubmitting}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Mã" error={errors.code?.message}>
          <Input autoFocus className="font-mono uppercase" {...form.register("code")} />
        </Field>
        <Field label="Trạng thái">
          <Controller
            control={form.control}
            name="active"
            render={({ field }) => (
              <div className="flex h-9 items-center gap-2 text-sm text-text-secondary">
                <Switch label="Đang bật" checked={field.value} onCheckedChange={field.onChange} />
                {field.value ? "Đang bật" : "Đang tắt"}
              </div>
            )}
          />
        </Field>
        <Field label="Loại giảm">
          <Select {...form.register("discountType")}>
            <option value="percent">Phần trăm (%)</option>
            <option value="amount">Số tiền (₫)</option>
          </Select>
        </Field>
        <Field label={type === "percent" ? "Giảm (%)" : "Giảm (₫)"} error={errors.value?.message}>
          <Input
            type="number"
            min={0}
            step="any"
            {...form.register("value", { valueAsNumber: true })}
          />
        </Field>
        <Field label="Bắt đầu">
          <Input type="datetime-local" {...form.register("startDate")} />
        </Field>
        <Field label="Kết thúc" error={errors.endDate?.message}>
          <Input type="datetime-local" {...form.register("endDate")} />
        </Field>
      </div>
      <Field label="Mô tả">
        <Input {...form.register("description")} />
      </Field>
    </FormDialog>
  );
}
