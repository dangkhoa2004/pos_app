import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/** A row of mutually exclusive buttons with a highlight that slides to the selected one. */
export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled = false,
  stretch = false,
  className,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
  disabled?: boolean;
  /** Fill the available width and split it evenly between the options. */
  stretch?: boolean;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  // Measure the selected button after layout; runs every render so resizes and label changes
  // keep the highlight aligned. State only changes when the geometry does.
  useLayoutEffect(() => {
    const buttons = containerRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? [];
    const selected = [...buttons].find((b) => b.dataset.value === value);
    const next = selected ? { left: selected.offsetLeft, width: selected.offsetWidth } : null;
    setPill((prev) => (prev?.left === next?.left && prev?.width === next?.width ? prev : next));
  });

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={label}
      className={cn(
        "glass-chip relative flex shrink-0 gap-0.5 rounded-full p-0.5",
        stretch && "w-full",
        className,
      )}
    >
      {pill ? (
        <span
          aria-hidden="true"
          className="glass-pill absolute top-0.5 bottom-0.5 rounded-full transition-[left,width] duration-300 ease-(--ease-out)"
          style={{ left: pill.left, width: pill.width }}
        />
      ) : null}
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          data-value={o.value}
          aria-pressed={value === o.value}
          disabled={disabled}
          onClick={() => {
            onChange(o.value);
          }}
          className={cn(
            "relative z-10 rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50",
            stretch && "flex flex-auto items-center justify-center whitespace-nowrap",
            value === o.value ? "text-text-primary" : "text-text-secondary hover:text-text-primary",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
