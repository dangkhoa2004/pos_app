import type { ReactNode } from "react";

/** Ranked horizontal bars (one hue): a label, a bar proportional to the value, the value. */
export function BarList({
  rows,
  format,
  empty = "Chưa có dữ liệu trong khoảng này",
}: {
  rows: { key: string | number; label: ReactNode; value: number; hint?: ReactNode }[];
  format: (value: number) => string;
  empty?: string;
}) {
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-text-muted">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.key} className="flex flex-col gap-1.5" title={format(r.value)}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-text-primary">{r.label}</span>
            <span className="shrink-0 text-text-secondary tabular-nums">
              {format(r.value)}
              {r.hint ? <span className="ml-2 text-xs text-text-muted">{r.hint}</span> : null}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-elevated">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500"
              style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
