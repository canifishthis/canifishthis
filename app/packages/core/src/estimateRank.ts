/**
 * (T1517, owner 2026-12-09/10: "Double of same sentence here"; "dont need drainage area ... i want it in plain concise text")
 * THE ESTIMATE CARD'S RANK, SAID ONCE, as three short labelled rows: Rank, Sure, From. The card used to say how the water ranks
 * twice (the middle, then the range) in long sentences. No drainage-area row. Pure: the card decides nothing. Words live here
 * (rule 33).
 */
import { confidenceWord, standing } from "./flow";
import { bandWord, daysRank } from "./standing";
import type { Estimate } from "./trust";

export const ESTIMATE_RANK_WORDS = {
  rankLabel: "Rank",
  sureLabel: "Sure",
  sure: (word: string): string => (word === "fairly confident" ? "Fairly" : word === "roughly" ? "A little" : "Not much"),
  fromLabel: "From",
  from: (n: number): string => (n === 1 ? "1 gauge nearby" : `${n} gauges nearby`),
  /** (T2144) every gauge counted stands on this water: never "nearby" */
  fromOwn: (n: number, noun: string): string => `${n === 1 ? "1 gauge" : `${n} gauges`} on this ${noun}`,
  /** (T2144) the box above says one word and the gauge under it another: why */
  apart: (at: string | null, word: string, others: number): string =>
    `${at ? `The gauge at ${at}` : "This gauge"} reads ${word}. The app also counts ${others === 1 ? "1 other gauge" : `${others} other gauges`}.`,
} as const;

export interface EstimateRankRow { readonly label: string; readonly value: string }

/**
 * (T2144, ui-water-19) Why the estimate and a gauge under it differ, where their words do ("Normal" over "Lower than normal"): the gauge is one of
 * several the app counts. Null where the words agree, or the gauge is not counted, or it is the only one. `name` is the gauge's, "Fraser River at Hope".
 */
export function gaugeApart(o: { estimate: number; gauge: number; name: string; counted: readonly string[]; station: string }): string | null {
  const band = standing(o.gauge), others = o.counted.filter((s) => s !== o.station).length;
  if (band === standing(o.estimate) || others === 0 || others === o.counted.length) return null;
  const word = bandWord(band), at = o.name.toLowerCase().indexOf(" at ");
  return ESTIMATE_RANK_WORDS.apart(at < 0 ? null : o.name.slice(at + 4), word.charAt(0).toLowerCase() + word.slice(1), others);
}

/** The estimate's three rows: Rank, Sure, From. `own` (T2144): this water's word ("river") where every gauge counted stands on it. `far` (T1841): the forecast starts far from today's reading, so the app is not sure of it. */
export function estimateRank(e: Estimate, far = false, own: string | null = null): readonly EstimateRankRow[] {
  const W = ESTIMATE_RANK_WORDS;
  return [{ label: W.rankLabel, value: daysRank(e.percentile) },
          { label: W.sureLabel, value: far ? W.sure("very rough") : W.sure(confidenceWord(e.plusMinus)) },
          { label: W.fromLabel, value: own ? W.fromOwn(e.donors, own) : W.from(e.donors) }];
}
