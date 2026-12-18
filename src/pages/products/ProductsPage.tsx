import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { api } from "@/api";
import type { Product } from "@/api/types";
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  Page,
  PageHeader,
  Pagination,
  ProductImage,
  RowActions,
  SearchInput,
  Select,
  Switch,
  type Column,
} from "@/components/ui";
import { saveWith, useCrudMutations } from "@/hooks/use-crud";
import { useDebounced } from "@/hooks/use-debounced";
import { useDialogState } from "@/hooks/use-dialog-state";
import { useCategories } from "@/hooks/use-lookups";
import { formatMoney } from "@/lib/format";
import { LOW_STOCK } from "@/lib/labels";
import { ProductFormDialog } from "./ProductFormDialog";
import { stockTone } from "@/lib/stock";

const PAGE_SIZE = 20;

export function ProductsPage() {
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [page, setPage] = useState(1);
  const q = useDebounced(search.trim());
  const categories = useCategories();
  const query = {
    q,
    page,
    pageSize: PAGE_SIZE,
    ...(categoryId ? { categoryId: Number(categoryId) } : {}),
    ...(lowOnly ? { maxQuantity: LOW_STOCK } : {}),
  };
  const list = useQuery({
    queryKey: ["products", query],
    queryFn: () => api.products.list(query),
    placeholderData: keepPreviousData,
  });
  const dialogs = useDialogState<Product>();
  const mutations = useCrudMutations(api.products, {
    key: "products",
    noun: "sản phẩm",
    invalidates: ["categories", "reports"],
  });

  const columns: Column<Product>[] = [
    {
      key: "name",
      header: "Sản phẩm",
      cell: (p) => (
        <div className="flex items-center gap-3">
          <ProductImage imagePath={p.imagePath} name={p.name} className="h-10 w-10" />
          <div className="min-w-0">
            <p className="truncate font-medium">{p.name}</p>
            <p className="text-xs text-text-muted">{p.barcode ?? "Chưa có mã vạch"}</p>
          </div>
        </div>
      ),
    },
    { key: "category", header: "Danh mục", cell: (p) => p.categoryName ?? "—" },
    { key: "price", header: "Giá bán", align: "right", cell: (p) => formatMoney(p.price) },
    {
      key: "quantity",
      header: "Tồn kho",
      align: "right",
      cell: (p) => <Badge tone={stockTone(p.quantity)}>{p.quantity}</Badge>,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (p) => (
        <RowActions onEdit={() => dialogs.openEdit(p)} onDelete={() => dialogs.askDelete(p)} />
      ),
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Sản phẩm"
        subtitle="Danh mục hàng hóa, giá bán và tồn kho"
        actions={
          <Button variant="primary" onClick={dialogs.openCreate}>
            <Plus size={16} aria-hidden="true" /> Thêm sản phẩm
          </Button>
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onValueChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Tên hoặc mã vạch"
          className="w-72"
        />
        <Select
          aria-label="Lọc theo danh mục"
          value={categoryId}
          onChange={(e) => {
            setCategoryId(e.target.value);
            setPage(1);
          }}
          className="w-52"
        >
          <option value="">Tất cả danh mục</option>
          {categories.data?.items.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <label className="flex items-center gap-2 text-sm text-text-secondary">
          <Switch
            label="Chỉ hàng sắp hết"
            checked={lowOnly}
            onCheckedChange={(v) => {
              setLowOnly(v);
              setPage(1);
            }}
          />
          Sắp hết hàng (≤ {LOW_STOCK})
        </label>
      </div>
      <DataTable
        columns={columns}
        rows={list.data?.items}
        rowKey={(p) => p.id}
        loading={list.isLoading}
        onRowClick={dialogs.openEdit}
        emptyTitle={q || categoryId || lowOnly ? "Không có sản phẩm phù hợp" : "Chưa có sản phẩm"}
      />
      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={list.data?.total ?? 0}
        onPageChange={setPage}
      />

      <ProductFormDialog
        open={dialogs.formOpen}
        onOpenChange={(o) => !o && dialogs.closeForm()}
        product={dialogs.editing ?? null}
        onSave={(input) => saveWith(mutations, dialogs.editing?.id ?? null, input)}
      />
      <ConfirmDialog
        open={dialogs.deleting !== null}
        onOpenChange={(o) => !o && dialogs.closeDelete()}
        title="Xóa sản phẩm?"
        description={`"${dialogs.deleting?.name ?? ""}" sẽ bị xóa khỏi danh mục hàng hóa.`}
        loading={mutations.remove.isPending}
        onConfirm={() => {
          if (dialogs.deleting)
            mutations.remove.mutate(dialogs.deleting.id, { onSuccess: dialogs.closeDelete });
        }}
      />
    </Page>
  );
}
