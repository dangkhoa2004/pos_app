import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ScanBarcode } from "lucide-react";
import { api, ApiError } from "@/api";
import type { Product } from "@/api/types";
import { ProductImage, SearchInput, Skeleton } from "@/components/ui";
import { useCategories } from "@/hooks/use-lookups";
import { useDebounced } from "@/hooks/use-debounced";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { toast } from "@/stores/toast-store";

/**
 * Left side of the sales screen: search (also takes a barcode scanner, which types the code
 * and presses Enter), category filter and product tiles. F3 jumps to the search box.
 */
export function ProductBrowser({ onPick }: { onPick: (product: Product) => void }) {
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const q = useDebounced(search.trim(), 250);
  const inputRef = useRef<HTMLInputElement>(null);
  const categories = useCategories();
  const products = useQuery({
    queryKey: ["products", "pos", q, categoryId],
    queryFn: () => api.products.list({ q, pageSize: 200, ...(categoryId ? { categoryId } : {}) }),
  });

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "F3") {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onEnter = async (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    const code = search.trim();
    if (!code) return;
    e.preventDefault();
    try {
      onPick(await api.products.byBarcode(code));
      setSearch("");
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 404)) {
        toast.error(err);
        return;
      }
      const only = products.data?.items.length === 1 ? products.data.items[0] : undefined;
      if (only) {
        onPick(only);
        setSearch("");
      } else {
        toast.info(`Không có sản phẩm nào mang mã vạch "${code}"`);
      }
    }
  };

  const chips = [{ id: null, name: "Tất cả" }, ...(categories.data?.items ?? [])];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex items-center gap-2">
        <SearchInput
          ref={inputRef}
          autoFocus
          value={search}
          onValueChange={setSearch}
          onKeyDown={(e) => void onEnter(e)}
          placeholder="Tìm tên hoặc quét mã vạch (F3)"
          className="flex-1"
        />
        <span className="hidden items-center gap-1.5 text-xs text-text-muted xl:flex">
          <ScanBarcode size={14} aria-hidden="true" /> Enter để thêm
        </span>
      </div>
      <div
        className="scrollbar-none flex gap-1.5 overflow-x-auto pb-1"
        role="group"
        aria-label="Danh mục"
      >
        {chips.map((c) => (
          <button
            key={c.id ?? "all"}
            type="button"
            aria-pressed={categoryId === c.id}
            onClick={() => setCategoryId(c.id)}
            className={cn(
              "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
              categoryId === c.id
                ? "bg-primary text-on-primary"
                : "glass-chip text-text-secondary hover:text-text-primary",
            )}
          >
            {c.name}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {products.isLoading ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-44 rounded-2xl" />
            ))}
          </div>
        ) : products.data?.items.length === 0 ? (
          <p className="py-16 text-center text-sm text-text-muted">Không tìm thấy sản phẩm</p>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
            {products.data?.items.map((p) => {
              const out = p.quantity <= 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={out}
                  onClick={() => onPick(p)}
                  className="product-tile glass flex flex-col gap-2 rounded-2xl p-2.5 text-left disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <ProductImage
                    imagePath={p.imagePath}
                    name={p.name}
                    className="aspect-[4/3] w-full"
                  />
                  <div className="min-w-0 px-0.5">
                    <p className="line-clamp-2 min-h-10 text-sm leading-5 font-medium text-text-primary">
                      {p.name}
                    </p>
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-primary">
                        {formatMoney(p.price)}
                      </span>
                      <span className={cn("text-[11px]", out ? "text-danger" : "text-text-muted")}>
                        {out ? "Hết hàng" : `Còn ${p.quantity}`}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
