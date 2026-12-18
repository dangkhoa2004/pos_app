import { Input } from "./primitives";

/** Two date boxes, "from" and "to", as YYYY-MM-DD strings. */
export function DateRange({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Input
        type="date"
        aria-label="Từ ngày"
        value={from}
        max={to || undefined}
        onChange={(e) => onChange({ from: e.target.value, to })}
        className="w-40"
      />
      <span className="text-text-muted">→</span>
      <Input
        type="date"
        aria-label="Đến ngày"
        value={to}
        min={from || undefined}
        onChange={(e) => onChange({ from, to: e.target.value })}
        className="w-40"
      />
    </div>
  );
}
