import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { formatNumber, parseMoneyInput } from "@/lib/format";

/** A VND amount typed with thousands separators ("25.000"); the value stays a number. */
export function MoneyInput({
  value,
  onValueChange,
  className,
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & {
  value: number;
  onValueChange: (value: number) => void;
}) {
  return (
    <div className={cn("relative", className)}>
      <input
        inputMode="numeric"
        value={value ? formatNumber(value) : ""}
        onChange={(e) => onValueChange(parseMoneyInput(e.target.value))}
        className="control w-full pr-8 text-right tabular-nums"
        {...props}
      />
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-text-muted">
        ₫
      </span>
    </div>
  );
}
