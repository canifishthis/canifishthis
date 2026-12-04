/**
 * (T1289, owner 2026-11-28: "a color spectrum for depth then the fills for each band are on the spectrum showing depth") THE
 * DEPTH COLOURS' KEY: the 13 fixed steps the map's `depth_band` fills step on, pale to dark, one swatch each, with the shallow
 * edge of each step under it in metres and, below that, in feet. One row at any width (13 narrow cells), so it never grows
 * the foot by more than three short lines; read aloud whole (`depthBandKeyAloud`). The words and steps are core's
 * (`depthBandTicks`, `depthBandKeyAloud`); the colours the theme's (`palette.depthBands`).
 *
 * (T1296, owner 2026-11-30: "B: whole ramp") `fine`: a very shallow lake's OWN steps (`depth_band_fine`: 0.5 m each on the ramp's
 * first seven colours), drawn while one is on the map, under core's line that says on that lake the colours mean these depths
 * (`depthFineNote`); no "Not charted" row (the 13-step key above it has one).
 */
import { DEPTH_FINE_STEPS_M, DEPTH_UNCHARTED, depthBandKeyAloud, depthBandTicks, depthFineKeyAloud, depthFineNote } from "@app/core";
import { useDepthUnit } from "@app/ui";
import { View } from "react-native";
import { Text } from "../Text";
import { LEGEND_TEXT, TYPE } from "../type";
import type { Palette } from "../theme";

export function DepthBandKey({ palette, fine = false }: { palette: Palette; fine?: boolean }) {
  const small = { ...TYPE.small, fontSize: LEGEND_TEXT - 3, lineHeight: 13, color: palette.sub } as const;
  const unit = useDepthUnit();   // (T1397) one row of numbers, in the reader's one unit
  const { ticks, mark } = fine ? depthBandTicks(DEPTH_FINE_STEPS_M, unit) : depthBandTicks(undefined, unit);
  const swatches = fine ? palette.depthBands.slice(0, DEPTH_FINE_STEPS_M.length) : palette.depthBands;
  const id = fine ? "legend-depth-fine" : "legend-depth-band";
  return (
    <View testID={fine ? "legend-depth-fine" : "legend-depth-bands"} accessible accessibilityRole="image"
          accessibilityLabel={fine ? depthFineKeyAloud(unit) : depthBandKeyAloud(unit)}
          style={{ width: "100%", maxWidth: 420, rowGap: 1 }}>
      {fine && (
        <Text testID="legend-depth-fine-note" style={{ ...TYPE.small, fontSize: LEGEND_TEXT, lineHeight: 20, color: palette.ink, marginBottom: 2 }}>
          {depthFineNote(unit)}
        </Text>
      )}
      <View style={{ flexDirection: "row" }}>
        {swatches.map((c, i) => (
          <View key={i} testID={fine ? "legend-depth-fine-swatch" : "legend-depth-band"} style={{ flex: 1, height: 10, backgroundColor: c }} />
        ))}
        <View style={{ width: 16 }} />
      </View>
      <View style={{ flexDirection: "row" }} testID={`${id}-${mark}`}>
        {ticks.map((t) => <Text key={t} style={{ ...small, flex: 1 }}>{t}</Text>)}
        <Text style={{ ...small, width: 16 }}>{mark}</Text>
      </View>
      {/* (T1289) the hatch of a charted lake's water the chart does not cover, in its dotted shore's ink */}
      {!fine && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
          <View testID="legend-depth-uncharted-swatch"
                style={{ width: 14, height: 10, borderWidth: 1, borderStyle: "dotted", borderColor: palette.chartShore }} />
          <Text testID="legend-depth-uncharted" style={small}>{DEPTH_UNCHARTED}</Text>
        </View>
      )}
    </View>
  );
}
