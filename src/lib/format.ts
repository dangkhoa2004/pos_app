const money = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});
const number = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });
const dateTime = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const dateOnly = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/** 25000 → "25.000 ₫" */
export function formatMoney(value: number | null | undefined): string {
  return money.format(value ?? 0);
}

export function formatNumber(value: number | null | undefined): string {
  return number.format(value ?? 0);
}

/** API timestamps are local times without a zone ("2026-12-18T09:30:00"). */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : dateTime.format(d);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  return Number.isNaN(d.getTime()) ? value : dateOnly.format(d);
}

/** A Date as "YYYY-MM-DD" in local time, for `<input type="date">` and API filters. */
export function toDateInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "YYYY-MM-DDTHH:mm" for `<input type="datetime-local">`, from an API timestamp. */
export function toDateTimeInput(value: string | null | undefined): string {
  return value ? value.slice(0, 16) : "";
}

/** Back from `<input type="datetime-local">` to the API format, or null when empty. */
export function fromDateTimeInput(value: string): string | null {
  return value ? (value.length === 16 ? `${value}:00` : value) : null;
}

export function daysAgo(days: number, from: Date = new Date()): Date {
  const d = new Date(from);
  d.setDate(d.getDate() - days);
  return d;
}

/** Digits only, as a number: for money fields typed as "25.000". */
export function parseMoneyInput(value: string): number {
  const digits = value.replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

/** "Quản trị viên" → "QV" */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return picked.map((w) => (w ?? "").charAt(0).toUpperCase()).join("") || "?";
}
