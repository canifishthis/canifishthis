/**
 * (T1401) PRIVATE LAND'S KEY ROW, in the one key card of every map tab, while the Layers sheet's "Private land" switch has it drawn
 * (group `ownership`), as `ObstacleKey.tsx` does for the obstacles. The word is core's (`MAP_KEY.privateLand`); the colour is the
 * map's own (`color.parcel.private`).
 */
import { MAP_KEY } from "@app/core";
import { View } from "react-native";
import { LegendRow, Swatch } from "../Legend";
import { SPACE, type Palette } from "../theme";

export function PrivateLandKeyGroup({ palette }: { palette: Palette }) {
  return (
    <View testID="legend-private-land" style={{ rowGap: SPACE.s1 }}>
      <LegendRow palette={palette} swatch={<Swatch kind="area" colour={palette.parcelPrivate} />}>{MAP_KEY.privateLand}</LegendRow>
    </View>
  );
}
