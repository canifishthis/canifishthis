/**
 * (T1517, owner 2026-12-09/10: "Double of same sentence here"; "dont need drainage area ... i want it in plain concise text")
 * THE ESTIMATE CARD'S RANK, SAID ONCE, as three short labelled rows: Rank, Sure, From. The card used to say how the water ranks
 * twice (the middle, then the range) in long sentences. No drainage-area row. Pure: the card decides nothing. Words live here
 * (rule 33).
 */
import { confidenceWord } from "./flow";
import { daysRank } from "./standing";
import { interval, type Estimate } from "./trust";
import { changeKind, changeRatio, ratioShort, ratioWords } from "./change";

export const ESTIMATE_RANK_WORDS = {
  rankLabel: "Rank",
  sureLabel: "Sure",
  sure: (word: string): string => (word === "fairly confident" ? "Fairly" : word === "roughly" ? "A little" : "Not much"),
  fromLabel: "From",
  from: (n: number): string => (n === 1 ? "1 gauge nearby" : `${n} gauges nearby`),
  /** (T1824) under Change: the ten days' highest or lowest, and the range it is likely in */
  highest: "Highest", lowest: "Lowest",
  likely: "Likely",
  between: (lo: string, hi: string): string => (lo === hi ? `${lo} today's flow` : `${lo} to ${hi} today's flow`),
} as const;

export interface EstimateRankRow { readonly label: string; readonly value: string }

/** The estimate's three rows: Rank, Sure, From. */
export function estimateRank(e: Estimate): readonly EstimateRankRow[] {
  const W = ESTIMATE_RANK_WORDS;
  return [{ label: W.rankLabel, value: daysRank(e.percentile) },
          { label: W.sureLabel, value: W.sure(confidenceWord(e.plusMinus)) },
          { label: W.fromLabel, value: W.from(e.donors) }];
}

/** (T1824, owner 2026-12-23: "the text here is very long maybe we should make it smaller and collapsed") Under Change, the same short rows. */
export function changeRank(e: Estimate): readonly EstimateRankRow[] {
  const W = ESTIMATE_RANK_WORDS, r = changeRatio(e.percentile), said = ratioWords(r), [lo, hi] = interval(e);
  return [{ label: r >= 1 || changeKind(r) === "steady" ? W.highest : W.lowest, value: `${said.charAt(0).toUpperCase()}${said.slice(1)}` },
          { label: W.likely, value: W.between(ratioShort(changeRatio(lo / 100)), ratioShort(changeRatio(hi / 100))) },
          { label: W.sureLabel, value: W.sure(confidenceWord(e.plusMinus)) },
          { label: W.fromLabel, value: W.from(e.donors) }];
}
