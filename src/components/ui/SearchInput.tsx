import { forwardRef, type ComponentProps } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/cn";

/** A text box with a search icon and a clear button. */
export const SearchInput = forwardRef<
  HTMLInputElement,
  Omit<ComponentProps<"input">, "onChange" | "value"> & {
    value: string;
    onValueChange: (value: string) => void;
  }
>(function SearchInput(
  { value, onValueChange, className, placeholder = "Tìm kiếm…", ...props },
  ref,
) {
  return (
    <div className={cn("relative min-w-56", className)}>
      <Search
        size={15}
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-muted"
        aria-hidden="true"
      />
      <input
        ref={ref}
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onValueChange(e.target.value)}
        className="control w-full pr-8 pl-9 [&::-webkit-search-cancel-button]:hidden"
        {...props}
      />
      {value ? (
        <button
          type="button"
          aria-label="Xóa tìm kiếm"
          onClick={() => onValueChange("")}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-text-muted hover:text-text-primary"
        >
          <X size={14} />
        </button>
      ) : null}
    </div>
  );
});
