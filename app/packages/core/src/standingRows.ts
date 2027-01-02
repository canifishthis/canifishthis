/** (T2196) THE FIVE ROWS a flow stands on, in the app's days chart and in the gauge's share picture: very low, low, normal, high, very high, each as tall as the next. */
import type { Band } from "./flow";

/** Five rows, each one step: 0 to 1 is very low, 1 to 2 low, 2 to 3 normal, 3 to 4 high, 4 to 5 very high. */
export const ROWS = 5;
/** The two outer rows have no end in the record: each is at least this many times as tall in value as the row beside it. */
export const OUTER = 1.5;

/**
 * Where `v` stands on the five rows. Even within a row, and rising over the whole. `floor` and `top` are the values at the two ends, which the
 * record does not give. Where rows share one value (a creek that is dry on this date in most years) it stands in the middle of them.
 */
export function rowOf(v: number, band: Band, floor: number, top: number): number {
  const [p10, p25, , p75, p90] = band;
  const edge = [Math.min(floor, p10), p10, p25, p75, p90, Math.max(top, p90)];
  const first = edge.indexOf(v), last = edge.lastIndexOf(v);
  if (first >= 0) return (first + last) / 2;
  if (v < edge[0]!) return 0;
  for (let i = 0; i < ROWS; i++) if (v < edge[i + 1]!) return i + (v - edge[i]!) / (edge[i + 1]! - edge[i]!);
  return ROWS;
}
