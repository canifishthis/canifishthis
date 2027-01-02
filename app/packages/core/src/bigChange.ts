/**
 * A BIG CHANGE COMING, one rule for the map, the river page and the gauge page: the forecast moves the flow at least one step of the scale away
 * from today's AND to at least twice, or at most half, of today's water. One without the other is no news: a creek that doubles and stays "low",
 * or a river that goes from the top of "normal" to the foot of "high".
 */
import { rises } from "./change";
import { CHANGE_POLICY } from "./gauge-policy.generated";
import { BAND_SHORT_ORDER } from "./standing";
import { standing } from "./flow";

export interface BigChange {
  readonly dir: "up" | "down";
  /** the forecast day (1 = tomorrow) the flow is furthest from today's */
  readonly day: number;
  /** that day's flow, 0 to 1 of the past years */
  readonly percentile: number;
}

/** how many steps of the scale `a` stands over `b` */
export const stepsOver = (a: number, b: number): number =>
  BAND_SHORT_ORDER.indexOf(standing(a) as (typeof BAND_SHORT_ORDER)[number]) - BAND_SHORT_ORDER.indexOf(standing(b) as (typeof BAND_SHORT_ORDER)[number]);

/** `now`: today's percentile; `ahead[0]` is tomorrow's; `ratio`: the largest move the forecast expects over today's flow. Null: no big change, or not known. */
export function bigChange(now: number | null, ahead: readonly (number | null)[], ratio: number | null | undefined): BigChange | null {
  if (now === null || ratio === null || ratio === undefined || !(ratio >= CHANGE_POLICY.riseRatio || ratio <= CHANGE_POLICY.fallRatio)) return null;
  const up = rises(ratio);
  let best: BigChange | null = null;
  ahead.forEach((p, i) => {
    // half a hundredth and less is the same day again: the first day of a crest is the one to say
    if (p !== null && (!best || (up ? p > best.percentile + 0.005 : p < best.percentile - 0.005))) best = { dir: up ? "up" : "down", day: i + 1, percentile: p };
  });
  const b = best as BigChange | null;
  return b && (up ? stepsOver(b.percentile, now) > 0 : stepsOver(b.percentile, now) < 0) ? b : null;
}
