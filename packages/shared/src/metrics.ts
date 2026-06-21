/** Conversion rate as a percentage with one decimal (e.g. 25 of 100 → 25.0). Safe at zero. */
export function conversionRate(total: number, converted: number): number {
  if (total <= 0) return 0
  return Math.round((converted / total) * 1000) / 10
}
