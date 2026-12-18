import type { ReportSummary } from "@/api/types";
import { toDateInput } from "./format";

/** One bar per day in the range, days without sales included (as zero). */
export function fillDays(
  summary: ReportSummary,
): { date: string; revenue: number; invoices: number }[] {
  const byDate = new Map(summary.revenueByDay.map((d) => [d.date, d]));
  const out: { date: string; revenue: number; invoices: number }[] = [];
  const day = new Date(`${summary.from}T00:00:00`);
  const end = new Date(`${summary.to}T00:00:00`);
  while (day <= end && out.length < 400) {
    const key = toDateInput(day);
    out.push(byDate.get(key) ?? { date: key, revenue: 0, invoices: 0 });
    day.setDate(day.getDate() + 1);
  }
  return out;
}
