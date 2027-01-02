/**
 * (T1401) PRIVATE LAND'S KEY ROW, in the one key card of every map tab, while the Layers sheet's "Private land" switch has it drawn
 * (group `ownership`), as `ObstacleKey.tsx` does for the obstacles. The word is core's (`MAP_KEY.privateLand`); (T2211) the sample is
 * the map's own look: a pale tint and a thin line round every lot, not the full colour.
 */
import { MAP_KEY } from "@app/core";
import { privateLandKeyColours } from "@app/map/colours";
import { View } from "react-native";
import type { Palette } from "../theme";
import { KeyRow } from "./KeyBody";

export function PrivateLandKeyGroup({ palette, theme, far }: {
  palette: Palette; theme: string;
  /** (T1825) the camera is further out than the map draws it: the row says to zoom in */
  far: boolean;
}) {
  const c = privateLandKeyColours(theme);
  return (
    <View testID="legend-private-land">
      <KeyRow palette={palette} theme={theme} r={{ key: "private", words: far ? MAP_KEY.privateLandFar : MAP_KEY.privateLand, mark: { area: c.colour, soft: c.opacity, lots: c.line } }} />
    </View>
  );
}
