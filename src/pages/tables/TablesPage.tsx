import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Armchair, Plus } from "lucide-react";
import { api } from "@/api";
import type { DiningTable, DiningTableInput, TableStatus } from "@/api/types";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  FormDialog,
  Input,
  Page,
  PageHeader,
  RowActions,
  SegmentedControl,
  Select,
  Skeleton,
} from "@/components/ui";
import { saveWith, useCrudMutations } from "@/hooks/use-crud";
import { useDialogState } from "@/hooks/use-dialog-state";
import { useTables } from "@/hooks/use-lookups";
import { TABLE_STATUS } from "@/lib/labels";
import { toast } from "@/stores/toast-store";

const schema = z.object({
  name: z.string().trim().min(1, "Nhập tên bàn").max(50),
  status: z.enum(["available", "occupied", "reserved"]),
});

const STATUS_OPTIONS = (Object.keys(TABLE_STATUS) as TableStatus[]).map((s) => ({
  value: s,
  label: TABLE_STATUS[s].label,
}));

/** The shop's tables as cards; the status can be switched right on the card. */
export function TablesPage() {
  const list = useTables();
  const qc = useQueryClient();
  const dialogs = useDialogState<DiningTable>();
  const mutations = useCrudMutations(api.tables, { key: "tables", noun: "bàn" });
  const setStatus = useMutation({
    mutationFn: ({ table, status }: { table: DiningTable; status: TableStatus }) =>
      api.tables.update(table.id, { name: table.name, status }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["tables"] }),
    onError: toast.error,
  });
  const tables = list.data?.items ?? [];
  const counts = (s: TableStatus) => tables.filter((t) => t.status === s).length;

  return (
    <Page>
      <PageHeader
        title="Bàn"
        subtitle={
          list.data
            ? `${counts("available")} trống · ${counts("occupied")} có khách · ${counts("reserved")} đã đặt`
            : "Sơ đồ bàn của quán"
        }
        actions={
          <Button variant="primary" onClick={dialogs.openCreate}>
            <Plus size={16} aria-hidden="true" /> Thêm bàn
          </Button>
        }
      />
      {list.isLoading ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-(--gap)">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-36 rounded-(--radius-card)" />
          ))}
        </div>
      ) : tables.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Armchair size={20} />}
            title="Chưa có bàn"
            description="Thêm bàn để gắn đơn hàng với bàn."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-(--gap)">
          {tables.map((t) => (
            <Card key={t.id} className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="glass-chip flex h-10 w-10 items-center justify-center rounded-xl text-primary">
                    <Armchair size={18} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-semibold text-text-primary">{t.name}</p>
                    <Badge tone={TABLE_STATUS[t.status].tone}>{TABLE_STATUS[t.status].label}</Badge>
                  </div>
                </div>
                <RowActions
                  onEdit={() => dialogs.openEdit(t)}
                  onDelete={() => dialogs.askDelete(t)}
                />
              </div>
              <SegmentedControl
                label={`Trạng thái ${t.name}`}
                value={t.status}
                stretch
                options={STATUS_OPTIONS}
                disabled={setStatus.isPending}
                onChange={(status) => setStatus.mutate({ table: t, status })}
              />
            </Card>
          ))}
        </div>
      )}
      <TableForm
        open={dialogs.formOpen}
        table={dialogs.editing ?? null}
        onClose={dialogs.closeForm}
        onSave={(input) => saveWith(mutations, dialogs.editing?.id ?? null, input)}
      />
      <ConfirmDialog
        open={dialogs.deleting !== null}
        onOpenChange={(o) => !o && dialogs.closeDelete()}
        title="Xóa bàn?"
        description={`${dialogs.deleting?.name ?? ""} sẽ bị xóa.`}
        loading={mutations.remove.isPending}
        onConfirm={() => {
          if (dialogs.deleting)
            mutations.remove.mutate(dialogs.deleting.id, { onSuccess: dialogs.closeDelete });
        }}
      />
    </Page>
  );
}

function TableForm({
  open,
  table,
  onClose,
  onSave,
}: {
  open: boolean;
  table: DiningTable | null;
  onClose: () => void;
  onSave: (input: DiningTableInput) => Promise<unknown>;
}) {
  const form = useForm({
    resolver: zodResolver(schema),
    values: { name: table?.name ?? "", status: table?.status ?? "available" },
  });
  const { errors, isSubmitting } = form.formState;
  const submit = form.handleSubmit(async (v) => {
    await onSave(v).then(onClose, () => undefined);
  });
  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={table ? "Sửa bàn" : "Thêm bàn"}
      onSubmit={(e) => void submit(e)}
      submitting={isSubmitting}
    >
      <Field label="Tên bàn" error={errors.name?.message}>
        <Input autoFocus placeholder="VD: Bàn 3" {...form.register("name")} />
      </Field>
      <Field label="Trạng thái">
        <Select {...form.register("status")}>
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
    </FormDialog>
  );
}
