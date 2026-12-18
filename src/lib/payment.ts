/** Cash amounts a customer is likely to hand over, rounded up from the total. */
export function quickAmounts(total: number): number[] {
  const steps = [10_000, 50_000, 100_000, 200_000, 500_000];
  const set = new Set<number>([total]);
  for (const s of steps) set.add(Math.ceil(total / s) * s);
  return [...set]
    .filter((v) => v >= total)
    .sort((a, b) => a - b)
    .slice(0, 5);
}
