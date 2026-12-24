/**
 * The water-temperature legend (P12), worded from the publisher's bands.
 *
 * The publisher writes a class onto every temperature reading (`TEMP_BANDS` in pipeline/gauges/feed/policy.py) and
 * the map colours the gauge dots by it. The Conditions legend used to type "under 18 °C / 18–20 °C / 20 °C and over"
 * into `Shell.tsx` — a second copy of the thresholds that a curated change would have left behind. It now reads the
 * same bands, emitted by `python -m pipeline.tools.emit.gauge_policy`.
 */
import { TEMP_BANDS, type TempBand } from "./gauge-policy.generated";

import { bcClockTime } from "./clock";
import { gaugeTempText, type Units } from "./units";

export { TEMP_BANDS, type TempBand };

export interface TempLegendRow<B extends string = TempBand> { band: B; label: string }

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
 * THE TOKEN EACH BAND IS PAINTED WITH — the gauge dot on the map and the legend swatch beside it, one table (the hex is
 * the map's: `tempBandColour` in @app/map). Cool and critical are the map's "fishable" and "don't" (`status.open`,
 * `status.closed`). Warm has a hue of its own, `color.temp.warm` (T83): it was `status.restricted`, the permit-only
 * plum, and a warm river's dot read as a permit area.
 */
export const TEMP_BAND_TOKEN: Readonly<Record<TempBand, string>> = {
  cool: "color.status.open",
  warm: "color.temp.warm",
  critical: "color.status.closed",
};

/** The shipped legend, in band order, in the reader's units. */
export const TEMP_LEGEND: Readonly<Record<Units, readonly TempLegendRow[]>> = {
  metric: tempLegend(TEMP_BANDS), imperial: tempLegend(TEMP_BANDS, "imperial"),
};

/** (T1855) The line on a gauge's card, where the gauge measures it: "Water 4.1 °C, measured at 04:00 PT". */
export const gaugeTempLine = (c: number, at: number, u: Units): string => `Water ${gaugeTempText(c, u)}, measured at ${bcClockTime(at)}`;
