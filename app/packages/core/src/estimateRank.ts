/**
 * (T1517 PROPOSAL, 0.12.1 lane P3; owner 2026-12-09: "Double of same sentence here") THE ESTIMATE CARD'S RANK, SAID ONCE. Today the
 * card says how the water ranks twice: the middle ("Higher than 8 days in 10 at this time of year") and then the range ("Higher
 * than 7 to 9 days in 10 for early December"), and they disagree a little. Three wordings, each a whole card text (the owner picks
 * one, the others are deleted); the switch is the web dev build's `?p=t1517:a|b|c`. Pure: the card decides nothing. Words
 * live here (rule 33).
 *
 *   a  the middle, once: one rank sentence, how sure, where it comes from; the drainage area its own small line
 *   b  the range, once: the same, with the range and the season in the rank sentence
 *   c  the rank sentence alone, then three small labelled facts (how sure, where from, land that drains here)
 */
import { catchmentLabel, confidenceWord, confidenceSentence, nearbyGauges, seasonPhrase } from "./flow";
import { daysRange, inTen } from "./standing";
import { interval } from "./trust";
import type { Estimate } from "./trust";
import { aheadDays, type Horizon } from "./conditions";

export type EstimateRankLook = "a" | "b" | "c";

export const ESTIMATE_RANK_WORDS = {
  drains: (km2: string): string => `${km2} of land drains to this spot`,
  sureLabel: "How sure",
  sure: (word: string): string => (word === "fairly confident" ? "Fairly sure" : word === "roughly" ? "Rough" : "Very rough"),
  fromLabel: "Comes from",
  drainsLabel: "Land that drains here",
} as const;

export interface EstimateRank {
  /** the one rank text, ink */
  readonly lead: string;
  /** small quiet lines under it */
  readonly small: readonly string[];
  /** small labelled facts (look c) */
  readonly rows: readonly { readonly label: string; readonly value: string }[];
}

const DAY_MS = 86_400_000;

export function estimateRank(look: EstimateRankLook, e: Estimate, day: Date, horizon: Horizon, areaKm2: number | null): EstimateRank {
  const noun = horizon === 0 ? "estimate" : "forecast";
  const up = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
  const drains = areaKm2 != null && Number.isFinite(areaKm2) && areaKm2 > 0 ? ESTIMATE_RANK_WORDS.drains(catchmentLabel(areaKm2)) : null;
  const sure = confidenceSentence(e.plusMinus, noun);
  const from = `The ${noun} comes from ${nearbyGauges(e.donors)}.`;
  if (look === "a") return { lead: `${up(inTen(e.percentile))}. ${sure} ${from}`, small: drains ? [drains] : [], rows: [] };
  if (look === "b") {
    const [lo, hi] = interval(e);
    const season = seasonPhrase(new Date(day.getTime() + aheadDays(horizon) * DAY_MS));
    return { lead: `${daysRange(lo, hi)} for ${season}. ${sure} ${from}`, small: drains ? [drains] : [], rows: [] };
  }
  return {
    lead: `${up(inTen(e.percentile))}.`, small: [],
    rows: [
      { label: ESTIMATE_RANK_WORDS.sureLabel, value: ESTIMATE_RANK_WORDS.sure(confidenceWord(e.plusMinus)) },
      { label: ESTIMATE_RANK_WORDS.fromLabel, value: nearbyGauges(e.donors) },
      ...(areaKm2 != null && drains ? [{ label: ESTIMATE_RANK_WORDS.drainsLabel, value: catchmentLabel(areaKm2) }] : []),
    ],
  };
}
