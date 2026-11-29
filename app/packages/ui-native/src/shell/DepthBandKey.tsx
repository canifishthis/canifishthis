/**
 * (T1289, owner 2026-11-28: "a color spectrum for depth then the fills for each band are on the spectrum showing depth") THE
 * DEPTH COLOURS' KEY: the 13 fixed steps the map's `depth_band` fills step on, pale to dark, one swatch each, with the shallow
 * edge of each step under it in metres and, below that, in feet. One row at any width (13 narrow cells), so it never grows
 * the foot by more than three short lines; read aloud whole (`depthBandKeyAloud`). The words and steps are core's
 * (`depthBandTicks`, `depthBandKeyAloud`); the colours the theme's (`palette.depthBands`).
 */
import { depthBandKeyAloud, depthBandTicks } from "@app/core";
import { View } from "react-native";
import { Text } from "../Text";
import { LEGEND_TEXT, TYPE } from "../type";
import type { Palette } from "../theme";

export function DepthBandKey({ palette }: { palette: Palette }) {
  const small = { ...TYPE.small, fontSize: LEGEND_TEXT - 3, lineHeight: 13, color: palette.sub } as const;
  const ticks = depthBandTicks();
  const row = (unit: "m" | "ft") => (
    <View style={{ flexDirection: "row" }} testID={`legend-depth-band-${unit}`}>
      {ticks[unit].map((t) => <Text key={t} style={{ ...small, flex: 1 }}>{t}</Text>)}
      <Text style={{ ...small, width: 16 }}>{unit}</Text>
    </View>
  );
  return (
    <View testID="legend-depth-bands" accessible accessibilityRole="image" accessibilityLabel={depthBandKeyAloud()}
          style={{ width: "100%", maxWidth: 420, rowGap: 1 }}>
      <View style={{ flexDirection: "row" }}>
        {palette.depthBands.map((c, i) => (
          <View key={i} testID="legend-depth-band" style={{ flex: 1, height: 10, backgroundColor: c }} />
        ))}
        <View style={{ width: 16 }} />
      </View>
      {row("m")}
      {row("ft")}
    </View>
  );
}
