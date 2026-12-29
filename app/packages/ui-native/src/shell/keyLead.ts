/**
 * (T1498, owner 2026-12-10 "B: bars in the map's colours") THE THREE LEAD COLOURS OF THE MAP SHOWN, the Key button's bars: the colours the
 * key's first rows wear, read from the same places the key's rows read them (palette, the map's own ramps), never typed.
 */
import { BAND_SHORT_ORDER, MAP_KEY, salmonLegend, type InfoSegment } from "@app/core";
import { runStateColour, salmonStatusColour } from "@app/map/colours";
import { changeRampStops, depthLead, rampColour, type Palette } from "../theme";
import type { ConditionsKeyFor } from "./ConditionsKey";
import type { MapColouring } from "./useMapColouring";

/** the Rules map: the first three of the salmon key, or the three water statuses (`sat`: over satellite, whose palette is `onSatellite`) */
export function rulesLead(palette: Palette, theme: string, salmon: boolean, sat: boolean): readonly string[] {
  return salmon ? salmonLegend().slice(0, 3).map((r) => salmonStatusColour(theme, r.status, sat))
    : (["own", "base", "closed"] as const).map((s) => palette.waterStatus[s]);
}

export function leadColours(palette: Palette, theme: string, f: ConditionsKeyFor): readonly string[] {
  if (f.change) { const st = changeRampStops(theme); return [rampColour(st, 1), rampColour(st, 0.5), rampColour(st, 0)]; }
  if (f.temperature) return (["cool", "warm", "critical"] as const).map((b) => palette.temp[b]);
  const high = [...BAND_SHORT_ORDER].reverse();
  return [high[0]!, high[Math.floor(high.length / 2)]!, high[high.length - 1]!].map((b) => palette.band[b]);
}

export function infoLead(picked: InfoSegment, col: MapColouring, palette: Palette, theme: string): readonly string[] {
  if (picked === "runs") return MAP_KEY.runs.rows.slice(0, 3).map((r) => runStateColour(theme, r.state));
  if (picked === "stocked") return palette.stock.slice(0, 3);
  return depthLead(theme);   // (T1688) the map's own depth steps: the key's rows are only two, and the bars wore the button's own colours
}
