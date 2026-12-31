/**
 * (T1796) THE NAMED RIVER PLACES' KEY ROW, in the one key card of every map tab, while the Layers sheet's switch is on and the camera is
 * close enough that the map draws them. The word is core's (`MAP_KEY.riverPlace`); the diamond is the map's mark (`river-places.ts`).
 */
import { MAP_KEY } from "@app/core";
import { LegendRow, MarkSwatch } from "../Legend";
import type { Palette } from "../theme";
import type { MapColouring } from "./useMapColouring";

export function RiverPlaceKeyRow({ col, palette }: { col: Pick<MapColouring, "layers" | "riverPlacesFar">; palette: Palette }) {
  if (col.layers.effective.groups.river_places !== true || col.riverPlacesFar) return null;
  return <LegendRow testID="legend-river-place" palette={palette} swatch={<MarkSwatch shape="diamond" colour={palette.ink} />}>{MAP_KEY.riverPlace}</LegendRow>;
}
