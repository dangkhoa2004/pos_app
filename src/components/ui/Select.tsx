import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { Select as SelectPrimitive } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

// ---- Select ------------------------------------------------------------------------------

interface SelectOption {
  value: string;
  label: ReactNode;
  disabled: boolean;
}

/** Radix Select reserves "" for "no value", so an empty option value is mapped to this token. */
const EMPTY_VALUE = "__pos_empty__";
const toRadixValue = (v: string) => (v === "" ? EMPTY_VALUE : v);
const fromRadixValue = (v: string) => (v === EMPTY_VALUE ? "" : v);

const nativeSelectValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");

function collectOptions(children: ReactNode): SelectOption[] {
  const out: SelectOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement<{ children?: ReactNode; value?: unknown; disabled?: boolean }>(child))
      return;
    if (child.type === Fragment) {
      out.push(...collectOptions(child.props.children));
      return;
    }
    if (child.type !== "option") return;
    const { value, children: label, disabled } = child.props;
    out.push({
      value: typeof value === "string" || typeof value === "number" ? String(value) : "",
      label,
      disabled: disabled === true,
    });
  });
  return out;
}

/**
 * Styled dropdown with the same API as a native `<select>`: `<option>` children, `value` /
 * `defaultValue` / `onChange`, and react-hook-form's `register()` (name, ref, onChange, onBlur).
 *
 * A visually hidden native select stays the source of truth, so forms and handlers keep working
 * unchanged; the visible part is a Radix Select. Picking an item writes the native value and
 * dispatches a real `change` event. The trigger re-reads the native value on every render, which
 * covers React's controlled `value` and react-hook-form's `reset()`. A react-hook-form
 * `setValue()` does not re-render by itself: watch that field so the form re-renders.
 *
 * `renderItem` customizes how an option is drawn in the list and in the trigger.
 */
export function Select({
  className,
  children,
  renderItem,
  ref,
  id,
  disabled,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
  ...nativeProps
}: ComponentProps<"select"> & {
  renderItem?: (value: string, label: ReactNode) => ReactNode;
}) {
  const options = collectOptions(children);
  const nativeRef = useRef<HTMLSelectElement | null>(null);
  const initial = nativeProps.value ?? nativeProps.defaultValue ?? options[0]?.value ?? "";
  const [current, setCurrent] = useState<string>(
    typeof initial === "string" || typeof initial === "number" ? String(initial) : "",
  );

  // Mirror React-controlled values and form resets, which re-render this component.
  useLayoutEffect(() => {
    const v = nativeRef.current?.value;
    if (v !== undefined && v !== current) setCurrent(v);
  });

  const setRefs = useCallback(
    (el: HTMLSelectElement | null) => {
      nativeRef.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );

  const commit = (value: string) => {
    setCurrent(value);
    const el = nativeRef.current;
    if (!el || !nativeSelectValue?.set) return;
    nativeSelectValue.set.call(el, value);
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };

  return (
    <SelectPrimitive.Root
      value={toRadixValue(current)}
      onValueChange={(v) => {
        commit(fromRadixValue(v));
      }}
      disabled={disabled ?? false}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        className={cn("control group flex items-center justify-between gap-2 text-left", className)}
      >
        <span className="min-w-0 flex-1 truncate">
          <SelectPrimitive.Value />
        </span>
        <SelectPrimitive.Icon asChild>
          <ChevronDown
            size={16}
            aria-hidden="true"
            className="shrink-0 text-text-muted transition-transform duration-200 group-data-[state=open]:rotate-180"
          />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <select
        {...nativeProps}
        ref={setRefs}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
      >
        {children}
      </select>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className="select-content max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width)"
        >
          <SelectPrimitive.Viewport className="scrollbar-none p-1">
            {options.map((o) => (
              <SelectPrimitive.Item
                key={o.value}
                value={toRadixValue(o.value)}
                disabled={o.disabled}
                className="select-item"
              >
                <SelectPrimitive.ItemText>
                  {renderItem ? renderItem(o.value, o.label) : o.label}
                </SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute right-2.5 inline-flex">
                  <Check size={14} aria-hidden="true" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
