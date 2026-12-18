import { ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton } from "./primitives";

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) {
    return <p className="text-xs text-text-muted">{total} kết quả</p>;
  }
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-xs text-text-muted">
        {from}–{to} / {total} kết quả
      </p>
      <div className="flex items-center gap-1">
        <IconButton label="Trang trước" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft size={16} />
        </IconButton>
        <span className="min-w-16 text-center text-xs text-text-secondary">
          {page} / {pages}
        </span>
        <IconButton
          label="Trang sau"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight size={16} />
        </IconButton>
      </div>
    </div>
  );
}
