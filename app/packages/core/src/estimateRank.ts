/**
 * (T1517, owner 2026-12-09/10: "Double of same sentence here"; "dont need drainage area ... i want it in plain concise text")
 * THE ESTIMATE CARD'S RANK, SAID ONCE, as three short labelled rows: Rank, Sure, From. The card used to say how the water ranks
 * twice (the middle, then the range) in long sentences. No drainage-area row. Pure: the card decides nothing. Words live here
 * (rule 33).
 */
import { confidenceWord } from "./flow";
import { daysRank } from "./standing";
import type { Estimate } from "./trust";

export const ESTIMATE_RANK_WORDS = {
  rankLabel: "Rank",
  sureLabel: "Sure",
  sure: (word: string): string => (word === "fairly confident" ? "Fairly" : word === "roughly" ? "A little" : "Not much"),
  fromLabel: "From",
  from: (n: number): string => (n === 1 ? "1 gauge nearby" : `${n} gauges nearby`),
} as const;

export interface EstimateRankRow { readonly label: string; readonly value: string }

/** The estimate's three rows: Rank, Sure, From. `far` (T1841): the forecast starts far from today's reading, so the app is not sure of it. */
export function estimateRank(e: Estimate, far = false): readonly EstimateRankRow[] {
  const W = ESTIMATE_RANK_WORDS;
  return [{ label: W.rankLabel, value: daysRank(e.percentile) },
          { label: W.sureLabel, value: far ? W.sure("very rough") : W.sure(confidenceWord(e.plusMinus)) },
          { label: W.fromLabel, value: W.from(e.donors) }];
}
