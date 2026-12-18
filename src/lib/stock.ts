import { LOW_STOCK } from "./labels";
import type { Tone } from "@/components/ui/primitives";

export function stockTone(quantity: number): Tone {
  return quantity <= 0 ? "danger" : quantity <= LOW_STOCK ? "warning" : "success";
}
