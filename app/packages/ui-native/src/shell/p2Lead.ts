/**
 * (0.12.1 proposal lane P2, DEV ONLY, goes with `@app/core` p2-proposal.ts) THE THREE LEAD COLOURS OF THE MAP SHOWN, for the
 * Key button's options b and c (`?p2key`): the colours the key's first rows wear, read from the same places the key's rows
 * read them (palette, the map's own ramps), never typed.
 */
import { BAND_SHORT_ORDER, depthLegend, MAP_KEY } from "@app/core";
import { runStateColour } from "@app/map/colours";
import { legendColour } from "../LayersSheet";
import { changeRampStops, rampColour, unchartedColour, type Palette } from "../theme";
import type { ConditionsKeyFor } from "./ConditionsKey";
import type { MapColouring } from "./useMapColouring";

export function leadColours(palette: Palette, theme: string, f: ConditionsKeyFor): readonly string[] {
  if (f.change) { const st = changeRampStops(theme); return [rampColour(st, 1), rampColour(st, 0.5), rampColour(st, 0)]; }
  if (f.temperature) return (["cool", "warm", "critical"] as const).map((b) => palette.temp[b]);
  const high = [...BAND_SHORT_ORDER].reverse();
  return [high[0]!, high[Math.floor(high.length / 2)]!, high[high.length - 1]!].map((b) => palette.band[b]);
}

export function infoLead(picked: "depth" | "runs", col: MapColouring, palette: Palette, theme: string): readonly string[] {
  if (picked === "runs") return MAP_KEY.runs.rows.slice(0, 3).map((r) => runStateColour(theme, r.state));
  const legend = depthLegend(col.depthSegment.sheets);
  return legend.slice(0, 3).map((r) => (r.swatch.kind === "neutral" ? unchartedColour(theme) : legendColour(palette, r.swatch)));
}
