/** Delay before the next poll: the base interval, doubling after each failure, capped. */
export function nextDelay(baseMs: number, failures: number, maxMs = 60_000): number {
  if (failures <= 0) return baseMs
  return Math.min(baseMs * 2 ** failures, maxMs)
}
