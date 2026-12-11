/**
 * (T1517, owner 2026-12-09/10: "Double of same sentence here"; "dont need drainage area ... i want it in plain concise text")
 * THE ESTIMATE CARD'S RANK, SAID ONCE, as three short labelled rows: Rank, Sure, From. The card used to say how the water ranks
 * twice (the middle, then the range) in long sentences. No drainage-area row. Pure: the card decides nothing. Words live here
 * (rule 33).
 */
import { confidenceWord } from "./flow";
import { inTen } from "./standing";
import type { Estimate } from "./trust";

export const ESTIMATE_RANK_WORDS = {
  rankLabel: "Rank",
  /** "higher than 8 days in 10 at this time of year" -> "Higher than 8 in 10 days" */
  rank: (percentileSentence: string): string => {
    const s = percentileSentence.replace(/ (?:at|for) this time of year$/, "")
      .replace(/(\d+) days in 10/, "$1 in 10 days").replace("almost every day on record", "almost all days");
    return `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
  },
  sureLabel: "Sure",
  sure: (word: string): string => (word === "fairly confident" ? "Fairly" : word === "roughly" ? "A little" : "Not much"),
  fromLabel: "From",
  from: (n: number): string => (n === 1 ? "1 gauge nearby" : `${n} gauges nearby`),
} as const;

export interface EstimateRankRow { readonly label: string; readonly value: string }

/** The estimate's three rows: Rank, Sure, From. */
export function estimateRank(e: Estimate): readonly EstimateRankRow[] {
  const W = ESTIMATE_RANK_WORDS;
  return [{ label: W.rankLabel, value: W.rank(inTen(e.percentile)) },
          { label: W.sureLabel, value: W.sure(confidenceWord(e.plusMinus)) },
          { label: W.fromLabel, value: W.from(e.donors) }];
}
