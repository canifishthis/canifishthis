/**
 * (T1401, T1372 item 9; UI-SPEC 6.7) THE INFO MAP'S KEYS, in the one key card (`MapKeyCard`) opened by the one `MapKeyChip` in the floating
 * line, as the Rules tab's. They left the map and the foot: Runs' key was a floating card over Stave Lake and Golden Ears Park (`RunsKey`), the
 * Depth key a strip in the foot (`DepthKey`). Every row is a `LegendRow` (`[swatch cell][words, wrapped]`, `LEGEND_TEXT`, never cut). The words
 * are core's (`MAP_KEY.runs`, `depthLegend`, `depthKeyWords`, `depthLineWords`, `DEPTH_PAST_SHORE`); the colours the map's own
 * (`runStateColour`, the palette's depth tokens).
 */
import { DEPTH_PAST_SHORE, depthKeyWords, depthLegend, depthLineWords, MAP_KEY } from "@app/core";
import { useDepthUnit } from "@app/ui";
import { runStateColour } from "@app/map/colours";
import { View } from "react-native";
import { DottedSwatch } from "../Chrome";
import { legendColour } from "../LayersSheet";
import { LegendRow, Swatch } from "../Legend";
import { SPACE, unchartedColour, type Palette } from "../theme";
import type { MapColouring } from "./useMapColouring";
import { DepthBandKey } from "./DepthBandKey";

/** the chip's samples for Runs: the colours of the first three states */
export const runsKeySamples = (theme: string): readonly string[] => MAP_KEY.runs.rows.slice(0, 3).map((r) => runStateColour(theme, r.state));

/** The Runs key: one line swatch per state in the colour the stream wears, and what it says. */
export function RunsKeyGroups({ theme, palette }: { theme: string; palette: Palette }) {
  const K = MAP_KEY.runs;
  return (
    <View testID="runs-key-card" accessibilityRole="image" accessibilityLabel={K.describe} style={{ rowGap: SPACE.s1 }}>
      {K.rows.map((r) => (
        <LegendRow key={r.state} testID="runs-key-row" palette={palette} swatch={<Swatch kind="line" colour={runStateColour(theme, r.state)} />}>
          {r.label}
        </LegendRow>
      ))}
    </View>
  );
}

/** the chip's samples for Depth: the digitised, chart-only and plain lake colours */
export function depthKeySamples(col: MapColouring, palette: Palette, theme: string): readonly string[] {
  return depthLegend(col.depthSegment.sheets).map((r) => r.swatch.kind === "neutral" ? unchartedColour(theme) : legendColour(palette, r.swatch));
}

/** The Depth key: the colouring's states, the depth lines, the 13 depth colours and, on a very shallow lake, its own steps. */
export function DepthKeyGroups({ col, palette, theme }: { col: MapColouring; palette: Palette; theme: string }) {
  const legend = depthLegend(col.depthSegment.sheets);
  const keyWords = depthKeyWords(col.depthSegment.sheets);
  const lines = depthLineWords(useDepthUnit());   // (T1397) the rows follow the Depth units setting
  return (
    <View testID="info-depth-key" style={{ rowGap: SPACE.s2 }}>
      <View style={{ rowGap: SPACE.s1 }}>
        {legend.map((r, i) => (
          <LegendRow key={r.label} testID="legend-entry" palette={palette}
                     swatch={<Swatch kind="area" colour={r.swatch.kind === "neutral" ? unchartedColour(theme) : legendColour(palette, r.swatch)} />}>
            {keyWords[i] ?? r.label}
          </LegendRow>
        ))}
      </View>
      <View testID="legend-depth-lines" style={{ rowGap: SPACE.s1 }}>
        <LegendRow testID="legend-depth-line" palette={palette} swatch={<Swatch kind="line" colour={palette.contour} />}>{lines.line}</LegendRow>
        <LegendRow testID="legend-depth-index" palette={palette} swatch={<Swatch kind="line" colour={palette.contour} />}>{lines.index}</LegendRow>
        {/* (T1289) the colour bands under the lines: their 13 steps, metres and feet, and the "Not charted" hatch */}
        <DepthBandKey palette={palette} />
        {/* (T1296, owner 2026-11-30: "B: whole ramp") a very shallow lake on screen: its own 0.5 m steps, and the words that say on that
            lake the colours mean these depths (core `DEPTH_FINE_NOTE`) */}
        {col.depthSegment.fine && <DepthBandKey palette={palette} fine />}
        {/* (T1294, owner 2026-11-30: "A only") the chart is drawn as it is; this line says why it can pass the dotted Atlas shore: its swatch is that dotted outline */}
        <LegendRow testID="legend-depth-past-shore" palette={palette} swatch={<DottedSwatch colour={palette.chartShore} width={24} thick={4} />}>{DEPTH_PAST_SHORE}</LegendRow>
      </View>
    </View>
  );
}
