/**
 * The water-temperature steps and their legend (P12, T2151), on the publisher's edges.
 *
 * The publisher writes a class onto every temperature reading (`TEMP_BANDS` in pipeline/gauges/feed/policy.py); the map's
 * steps keep its edges and add colder ones. The Conditions legend used to type "under 18 °C / 18–20 °C / 20 °C and over"
 * into `Shell.tsx` — a second copy of the thresholds that a curated change would have left behind. It now reads the
 * same bands, emitted by `python -m pipeline.tools.emit.gauge_policy`.
 */
import { TEMP_BANDS } from "./gauge-policy.generated";

import { bcClockWords } from "./day";
import { gaugeTempText, type Units } from "./units";

export interface TempLegendRow<B extends string = TempStep> { band: B; label: string }

/**
 * One label per band: "under 18 °C", "18–20 °C", "20 °C and over"; a lone open band is "any temperature". (T1855) In °F to a tenth
 * ("64.4–68 °F"), as the dots are: 18 °C written as "64 °F" would put a 64.2 °F dot in the wrong row.
 */
export function tempLegend<B extends string>(
  bands: readonly (readonly [B, number | null])[], units: Units = "metric",
): TempLegendRow<B>[] {
  const mark = units === "imperial" ? "°F" : "°C";
  const edge = (c: number | null) => (c === null ? null : units === "imperial" ? Math.round((c * 9 / 5 + 32) * 10) / 10 : c);
  return bands.map(([band, top], i) => {
    const floor = edge(i > 0 ? bands[i - 1]![1] : null), ceiling = edge(top);
    const label = floor === null
      ? (ceiling === null ? "any temperature" : `under ${ceiling} ${mark}`)
      : ceiling === null ? `${floor} ${mark} and over` : `${floor}–${ceiling} ${mark}`;
    return { band, label };
  });
}

/**
 * (T2151, owner 2026-12-29 "C: 6 steps, weather map colours") THE STEPS THE MAP COLOURS A TEMPERATURE BY: the publisher's two edges,
 * 18 and 20 °C (`TEMP_BANDS`, never typed here), and three more below them, so that winter's rivers do not all wear one colour. They are
 * steps of a scale, never a rule: a step says how warm the water is, not whether to fish it.
 */
export type TempStep = "t1" | "t2" | "t3" | "t4" | "t5" | "t6";
const COLD_EDGES = [5, 10, 15] as const;
export const TEMP_STEPS: readonly (readonly [TempStep, number | null])[] =
  [...COLD_EDGES, ...TEMP_BANDS.map(([, top]) => top)].map((top, i) => [`t${i + 1}` as TempStep, top] as const);

/** The step a reading is in: each holds the readings below its ceiling. By the tenth the dot shows (`gaugeTempText`), or 4.96 would say "5.0 °C" in the colour of "under 5". */
export const tempStepOf = (c: number): TempStep => {
  const shown = Math.round(c * 10) / 10;
  return TEMP_STEPS.find(([, top]) => top === null || shown < top)![0];
};

/** The token a step is painted with: the river's line, the gauge's dot and the key's swatch, one table (the hex is the map's: `tempStepColour`). */
export const tempStepToken = (s: TempStep): string => `color.temp.${s}`;

/** The shipped legend, coldest first, in the reader's units. */
export const TEMP_LEGEND: Readonly<Record<Units, readonly TempLegendRow[]>> = {
  metric: tempLegend(TEMP_STEPS), imperial: tempLegend(TEMP_STEPS, "imperial"),
};

/** (T2151) The key's grey under Temp: no gauge on this water measures it (`NO_ESTIMATE_KEY` is Flow's: nothing is estimated here). */
export const NO_TEMPERATURE_KEY = "No water temperature here";

/** (T1855) The line on a gauge's card, where the gauge measures it: "Water 4.1 °C, measured at 4:00 a.m. PT". */
export const gaugeTempLine = (c: number, at: number, u: Units): string => `Water ${gaugeTempText(c, u)}, measured at ${bcClockWords(at)}`;
