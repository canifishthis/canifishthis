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
import { DEPTH_FINE_STEPS_M, DEPTH_UNCHARTED, depthBandKeyAloud, depthBandTicks, depthFineKeyAloud, depthFineNote, lakeDepthKey } from "@app/core";
import { useDepthUnit } from "@app/ui";
import { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { Text } from "../Text";
import { LABEL_SCALE, LEGEND_TEXT, TYPE } from "../type";
import { useScaleUpTo } from "../textScale";
import { SPACE, type Palette } from "../theme";

/** (T1533, T2125) the room a step's number has, px at the default size: "200+" whole on one line. In a share of the cells it broke at large text on
 *  a 360 px phone, and its + stood on the 0 of 150; the next cell on its line is empty (the numbers alternate two lines) */
const TICK_ROOM = 34;
/** (T1533) the numbers grow with the system text as far as a control's label does (`LABEL_SCALE`); the two lines' height follows them */
const TICK_SCALE = LABEL_SCALE;

export function DepthBandKey({ palette, fine = false }: { palette: Palette; fine?: boolean }) {
  const small = { ...TYPE.small, fontSize: LEGEND_TEXT - 3, lineHeight: 13, color: palette.sub } as const;
  const unit = useDepthUnit();   // (T1397) one row of numbers, in the reader's one unit
  const tickLine = Math.ceil(small.lineHeight * Math.min(Math.max(useWindowDimensions().fontScale, 1), TICK_SCALE));
  const tickRoom = Math.ceil(TICK_ROOM * useScaleUpTo(TICK_SCALE));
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
      {/* (T1533) THE NUMBERS ON TWO LINES, every other step on each: 13 numbers in 13 cells ran together on a phone ("120150200+m": a
          cell is ~18 px, "200+" ~27 px). Each number stands at its own cell's left edge, with its own width and the next cell (empty on its
          line) to grow into; the unit ends the second line */}
      <View style={{ flexDirection: "row", height: 2 * tickLine }} testID={`${id}-${mark}`}>
        {ticks.map((t, i) => (
          <View key={t} style={{ flex: 1 }}>
            <Text maxFontSizeMultiplier={TICK_SCALE} style={{ ...small, position: "absolute", left: 0, top: (i % 2) * tickLine, width: tickRoom }}>{t}</Text>
          </View>
        ))}
        <View style={{ width: 16 }}>
          <Text maxFontSizeMultiplier={TICK_SCALE} style={{ ...small, position: "absolute", left: 0, top: tickLine, width: tickRoom }}>{mark}</Text>
        </View>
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

/** (T2104) a step of a lake's own bar as wide as it wants to be, the bar's least width, and a number's own width (three figures), px at 1x */
const LAKE_CELL = 32, LAKE_BAR = 130, LAKE_TICK = 27;

/**
 * (T2104, owner 2026-12-28 "A: This lake") A LAKE'S OWN DEPTH BAR, in the Key of its Facts map: only the steps this lake has, its numbers
 * large (`lakeDepthKey`). A deep lake on a narrow phone has cells narrower than its numbers: they then stand on two lines, as the whole bar's.
 */
export function LakeDepthKey({ palette, deepestM }: { palette: Palette; deepestM: number }) {
  const { title, ticks, said } = lakeDepthKey(deepestM, useDepthUnit());
  const scale = useScaleUpTo(TICK_SCALE), [width, setWidth] = useState(0);
  const rows = width > 0 && width / ticks.length < LAKE_TICK * scale ? 2 : 1, line = Math.ceil(18 * scale);
  return (
    <View testID="lake-depth-key" accessible accessibilityRole="image" accessibilityLabel={said} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          style={{ width: Math.max(LAKE_BAR, Math.round(LAKE_CELL * scale) * ticks.length), maxWidth: "100%", rowGap: SPACE.s1,
                   paddingRight: rows === 2 ? SPACE.s3 : 0 }}>{/* the last mark, "200+", is wider than a narrow band */}
      <Text style={{ ...TYPE.small, fontSize: LEGEND_TEXT, lineHeight: 20, color: palette.ink }}>{title}</Text>
      <View style={{ flexDirection: "row" }}>
        {ticks.map((t, i) => <View key={t} testID="lake-depth-swatch" style={{ flex: 1, height: 14, backgroundColor: palette.depthBands[i] }} />)}
      </View>
      <View testID="lake-depth-ticks" style={{ flexDirection: "row", height: rows * line }}>
        {ticks.map((t, i) => (
          <View key={t} style={{ flex: 1 }}>
            <Text maxFontSizeMultiplier={TICK_SCALE} style={{ ...TYPE.small, fontSize: LEGEND_TEXT - 1, lineHeight: 18, color: palette.ink,
                                                               position: "absolute", left: 0, top: (i % rows) * line, width: Math.ceil(44 * scale) }}>{t}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
