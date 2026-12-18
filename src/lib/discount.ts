import type { Discount } from "@/api/types";
import type { Tone } from "@/components/ui/primitives";

/** Whether a code can be used right now, as a badge. */
export function discountState(d: Discount, now = new Date()): { label: string; tone: Tone } {
  if (!d.active) return { label: "Đang tắt", tone: "neutral" };
  if (d.startDate && new Date(d.startDate) > now) return { label: "Chưa bắt đầu", tone: "info" };
  if (d.endDate && new Date(d.endDate) < now) return { label: "Hết hạn", tone: "danger" };
  return { label: "Đang áp dụng", tone: "success" };
}
