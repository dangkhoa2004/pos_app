import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ImagePlus, Loader2 } from "lucide-react";
import { api } from "@/api";
import type { Product, ProductInput } from "@/api/types";
import {
  Button,
  Field,
  FormDialog,
  Input,
  MoneyInput,
  ProductImage,
  Select,
} from "@/components/ui";
import { useCategories } from "@/hooks/use-lookups";
import { toast } from "@/stores/toast-store";

const schema = z.object({
  name: z.string().trim().min(1, "Nhập tên sản phẩm").max(100),
  barcode: z.string().trim().max(100),
  price: z.number().min(0, "Giá không được âm"),
  quantity: z.number().int("Số lượng phải là số nguyên").min(0, "Số lượng không được âm"),
  categoryId: z.string(),
  imagePath: z.string(),
});
type FormValues = z.infer<typeof schema>;

export function ProductFormDialog({
  product,
  open,
  onOpenChange,
  onSave,
}: {
  product: Product | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (input: ProductInput) => Promise<unknown>;
}) {
  const categories = useCategories();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    values: {
      name: product?.name ?? "",
      barcode: product?.barcode ?? "",
      price: product?.price ?? 0,
      quantity: product?.quantity ?? 0,
      categoryId: product?.categoryId?.toString() ?? "",
      imagePath: product?.imagePath ?? "",
    },
  });
  const { errors, isSubmitting } = form.formState;
  const imagePath = form.watch("imagePath");

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      form.setValue("imagePath", await api.products.uploadImage(file), { shouldDirty: true });
    } catch (err) {
      toast.error(err);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const submit = form.handleSubmit(async (v) => {
    await onSave({
      name: v.name,
      barcode: v.barcode || null,
      price: v.price,
      quantity: v.quantity,
      categoryId: v.categoryId ? Number(v.categoryId) : null,
      imagePath: v.imagePath || null,
      ...(product ? { version: product.version } : {}),
    }).then(
      () => onOpenChange(false),
      () => undefined,
    );
  });

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={product ? "Sửa sản phẩm" : "Thêm sản phẩm"}
      onSubmit={(e) => void submit(e)}
      submitting={isSubmitting}
      size="md"
    >
      <div className="flex gap-4">
        <div className="flex flex-col items-center gap-2">
          <ProductImage
            imagePath={imagePath}
            name={form.watch("name") || "Ảnh"}
            className="h-28 w-28"
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => void upload(e.target.files?.[0])}
          />
          <Button size="sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
            {uploading ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}
            Chọn ảnh
          </Button>
          {imagePath ? (
            <button
              type="button"
              className="text-xs text-text-muted hover:text-danger"
              onClick={() => form.setValue("imagePath", "", { shouldDirty: true })}
            >
              Bỏ ảnh
            </button>
          ) : null}
        </div>
        <div className="grid flex-1 grid-cols-2 gap-3">
          <Field label="Tên sản phẩm" error={errors.name?.message} className="col-span-2">
            <Input
              autoFocus
              {...form.register("name")}
              aria-invalid={errors.name ? true : undefined}
            />
          </Field>
          <Field label="Mã vạch" error={errors.barcode?.message}>
            <Input {...form.register("barcode")} placeholder="Quét hoặc nhập" />
          </Field>
          <Field label="Danh mục">
            <Select {...form.register("categoryId")}>
              <option value="">Chưa phân loại</option>
              {categories.data?.items.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Giá bán" error={errors.price?.message}>
            <Controller
              control={form.control}
              name="price"
              render={({ field }) => (
                <MoneyInput value={field.value} onValueChange={field.onChange} />
              )}
            />
          </Field>
          <Field
            label="Số lượng tồn"
            error={errors.quantity?.message}
            hint={product ? "Nên dùng Kho hàng để nhập/xuất có ghi chép" : undefined}
          >
            <Input type="number" min={0} {...form.register("quantity", { valueAsNumber: true })} />
          </Field>
        </div>
      </div>
    </FormDialog>
  );
}
