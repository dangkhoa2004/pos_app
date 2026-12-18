import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus } from "lucide-react";
import { api } from "@/api";
import type { Category, CategoryInput } from "@/api/types";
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
  Textarea,
  type Column,
} from "@/components/ui";
import { saveWith, useCrudMutations } from "@/hooks/use-crud";
import { useDialogState } from "@/hooks/use-dialog-state";
import { useCategories } from "@/hooks/use-lookups";
import { formatDate } from "@/lib/format";

const schema = z.object({
  name: z.string().trim().min(1, "Nhập tên danh mục").max(100),
  description: z.string().trim(),
});

export function CategoriesPage() {
  const list = useCategories();
  const dialogs = useDialogState<Category>();
  const mutations = useCrudMutations(api.categories, {
    key: "categories",
    noun: "danh mục",
    invalidates: ["products"],
  });

  const columns: Column<Category>[] = [
    {
      key: "name",
      header: "Tên danh mục",
      cell: (c) => <span className="font-medium">{c.name}</span>,
    },
    {
      key: "description",
      header: "Mô tả",
      cell: (c) => <span className="text-text-secondary">{c.description || "—"}</span>,
    },
    {
      key: "count",
      header: "Sản phẩm",
      align: "right",
      cell: (c) => <Badge dot={false}>{c.productCount}</Badge>,
    },
    { key: "updated", header: "Cập nhật", cell: (c) => formatDate(c.updatedAt) },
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
        title="Danh mục"
        subtitle="Nhóm sản phẩm để tìm nhanh khi bán hàng"
        actions={
          <Button variant="primary" onClick={dialogs.openCreate}>
            <Plus size={16} aria-hidden="true" /> Thêm danh mục
          </Button>
        }
      />
      <DataTable
        columns={columns}
        rows={list.data?.items}
        rowKey={(c) => c.id}
        loading={list.isLoading}
        onRowClick={dialogs.openEdit}
        emptyTitle="Chưa có danh mục"
      />
      <CategoryForm
        open={dialogs.formOpen}
        category={dialogs.editing ?? null}
        onClose={dialogs.closeForm}
        onSave={(input) => saveWith(mutations, dialogs.editing?.id ?? null, input)}
      />
      <ConfirmDialog
        open={dialogs.deleting !== null}
        onOpenChange={(o) => !o && dialogs.closeDelete()}
        title="Xóa danh mục?"
        description={`Danh mục "${dialogs.deleting?.name ?? ""}" sẽ bị xóa. Danh mục còn sản phẩm thì không xóa được.`}
        loading={mutations.remove.isPending}
        onConfirm={() => {
          if (dialogs.deleting)
            mutations.remove.mutate(dialogs.deleting.id, { onSuccess: dialogs.closeDelete });
        }}
      />
    </Page>
  );
}

function CategoryForm({
  open,
  category,
  onClose,
  onSave,
}: {
  open: boolean;
  category: Category | null;
  onClose: () => void;
  onSave: (input: CategoryInput) => Promise<unknown>;
}) {
  const form = useForm({
    resolver: zodResolver(schema),
    values: { name: category?.name ?? "", description: category?.description ?? "" },
  });
  const { errors, isSubmitting } = form.formState;
  const submit = form.handleSubmit(async (v) => {
    await onSave({ name: v.name, description: v.description || null }).then(
      onClose,
      () => undefined,
    );
  });
  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={category ? "Sửa danh mục" : "Thêm danh mục"}
      onSubmit={(e) => void submit(e)}
      submitting={isSubmitting}
    >
      <Field label="Tên danh mục" error={errors.name?.message}>
        <Input autoFocus {...form.register("name")} />
      </Field>
      <Field label="Mô tả">
        <Textarea {...form.register("description")} />
      </Field>
    </FormDialog>
  );
}
