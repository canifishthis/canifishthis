/**
 * (T1401, T1372 item 9; UI-SPEC 6.7) THE INFO MAP'S KEYS, in the one key card (`MapKeyCard`) opened by the one `MapKeyChip` in the floating
 * line, as the Rules tab's. They left the map and the foot: Runs' key was a floating card over Stave Lake and Golden Ears Park (`RunsKey`), the
 * Depth key a strip in the foot (`DepthKey`). Every row is a `LegendRow` (`[swatch cell][words, wrapped]`, `LEGEND_TEXT`, never cut). The words
 * are core's (`runsKey`, `depthLegend`, `depthKeyWords`, `DEPTH_PAST_SHORE`); the colours the map's own
 * (`runStateColour`, the palette's depth tokens).
 */
import { DEPTH_PAST_SHORE, LAKE_RINGS, MAP_KEY, FISH_SIZES, STOCK_RECENCY, STOCKING_WORDS, depthKeyWords, depthLegend, runsKey } from "@app/core";
import { runStateColour } from "@app/map/colours";
import { View } from "react-native";
import Svg, { Polyline } from "react-native-svg";
import { StockBadge, StockGroupBadge } from "../info/StockedFish";
import { DottedSwatch } from "../Chrome";
import { legendColour } from "../LayersSheet";
import { LegendRow, Swatch, SWATCH_CELL } from "../Legend";
import { Icon } from "../icons";
import { Text } from "../Text";
import { LEGEND_TEXT, typeAt } from "../type";
import { inkOn, SPACE, unchartedColour, type Palette } from "../theme";
import type { MapColouring } from "./useMapColouring";
import { DepthBandKey } from "./DepthBandKey";

/** The Runs key: one line swatch per state in the colour the stream wears, and what it says. */
export function RunsKeyGroups({ theme, palette, today, areas = false }: { theme: string; palette: Palette; /** the slider is on today */ today: boolean;
                                                                /** (T2125) far out: whole areas wear the colours, no river is drawn */ areas?: boolean }) {
  const K = runsKey(today), more = MAP_KEY.runsMore, stop = areas ? more.stop : more.stopTap;
  return (
    <View testID="runs-key-card" accessibilityRole="image" accessibilityLabel={[K.describe, areas && more.areas, stop].filter(Boolean).join(". ")} style={{ rowGap: SPACE.s1 }}>
      {K.rows.map((r) => (
        <LegendRow key={r.state} testID="runs-key-row" palette={palette} swatch={areas ? <Swatch kind="area" colour={runStateColour(theme, r.state)} /> : r.state === "pass"
          // (T1553) the map draws a stream with a run passing through DASHED (`stream-runs-pass`): the key row shows the dash
          // (T1688) and a lake it passes through whole in that colour: both stand in the row
          ? <View style={{ alignItems: "center", rowGap: SPACE.s1 }}>
              <DottedSwatch colour={runStateColour(theme, r.state)} width={SWATCH_CELL} thick={4} />
              <Swatch kind="area" colour={runStateColour(theme, r.state)} />
            </View>
          : <Swatch kind="line" colour={runStateColour(theme, r.state)} />}>
          {r.label}
        </LegendRow>
      ))}
      {areas && <Text testID="runs-key-areas" style={{ ...typeAt("small", LEGEND_TEXT), color: palette.sub }}>{more.areas}</Text>}
      <Text testID="runs-key-note" style={{ ...typeAt("small", LEGEND_TEXT), color: palette.sub }}>{K.note}</Text>
      <Text testID="runs-key-dams" style={{ ...typeAt("small", LEGEND_TEXT), color: palette.sub }}>{stop}</Text>
    </View>
  );
}

/** (T200) The Stocked key, of what the map draws at its zoom. Far out: the badge with a number. (T2125) Then the big mark, the small squares and the colours. Close up (`all`): how long ago (the colour), how big the fish were (the picture), and the "?" of a lake not confirmed. */
export function StockedKeyGroups({ palette, far, all }: { palette: Palette; far: boolean; all: boolean }) {
  const line = (words: string) => <Text style={{ ...typeAt("small", LEGEND_TEXT), color: palette.sub }}>{words}</Text>;
  if (far) {
    return (
      <View testID="info-stocked-key-card" style={{ rowGap: SPACE.s1 }}>
        <LegendRow palette={palette} swatch={<StockGroupBadge palette={palette} />}>{STOCKING_WORDS.mapCount}</LegendRow>
        {line(STOCKING_WORDS.mapFar)}
      </View>
    );
  }
  const badge = (band: (typeof STOCK_RECENCY)[number]["band"] | null, size: (typeof FISH_SIZES)[number] | null, likely = false) =>
    <StockBadge band={band} size={size} likely={likely} w={22} palette={palette} />;
  // the feed starts in 2020: no lake on it is older than its fourth colour until 2030
  const bands = STOCK_RECENCY.filter((b) => b.band !== "old").map((b) => <LegendRow key={b.band} palette={palette} swatch={badge(b.band, null)}>{STOCKING_WORDS.band[b.band]}</LegendRow>);
  const likelyRow = <LegendRow palette={palette} swatch={badge(null, null, true)}>{STOCKING_WORDS.mapLikely}</LegendRow>;
  if (!all) {
    return (
      <View testID="info-stocked-key-card" style={{ rowGap: SPACE.s1 }}>
        <LegendRow palette={palette} swatch={badge("season", "big")}>{STOCKING_WORDS.mapBig}</LegendRow>
        <LegendRow palette={palette} swatch={<View style={{ width: 9, height: 9, backgroundColor: palette.stock[0], borderWidth: 1, borderColor: palette.card }} />}>{STOCKING_WORDS.mapOther}</LegendRow>
        {likelyRow}
        <View style={{ paddingTop: SPACE.s1 }}>{line(STOCKING_WORDS.mapKey)}</View>
        {bands}
      </View>
    );
  }
  return (
    <View testID="info-stocked-key-card" style={{ rowGap: SPACE.s1 }}>
      {line(STOCKING_WORDS.mapKey)}
      {bands}
      {FISH_SIZES.map((z) => <LegendRow key={z} palette={palette} swatch={badge(null, z)}>{STOCKING_WORDS.size[z]}</LegendRow>)}
      {likelyRow}
    </View>
  );
}

/** the lines of the lake in the mark, in its 24 px drawing */
const LAKE_LINE = 2.2;
/** (T2125) a lake's mark on the Depth map (`@app/map` `chart-marks.ts`): blue with the lake's lines, or white with the chart */
function ChartMark({ palette, lines }: { palette: Palette; lines: boolean }) {
  const fill = lines ? palette.survey[0] : palette.card, on = lines ? inkOn(fill, palette) : palette.ink;
  return (
    <View style={{ width: 24, height: 24, borderWidth: 1.5, borderColor: palette.ink, backgroundColor: fill, alignItems: "center", justifyContent: "center" }}>
      {lines ? <Svg width={16} height={16} viewBox="0 0 24 24">{LAKE_RINGS.map((l, i) => <Polyline key={i} points={l.map((p) => p.join(",")).join(" ")} stroke={on} strokeWidth={LAKE_LINE} fill="none" />)}</Svg>
             : <Icon name="chart" colour={on} size={16} />}
    </View>
  );
}
function ChartKeyRows({ palette, theme, far }: { palette: Palette; theme: string; far: boolean }) {
  const W = MAP_KEY.depth;
  return (
    <>
      <LegendRow testID="legend-entry" palette={palette} swatch={<ChartMark palette={palette} lines />}>{W.both}</LegendRow>
      <LegendRow testID="legend-entry" palette={palette} swatch={<ChartMark palette={palette} lines={false} />}>{W.sheet}</LegendRow>
      <LegendRow testID="legend-entry" palette={palette} swatch={<Swatch kind="area" colour={unchartedColour(theme)} />}>{W.none}</LegendRow>
      {far && <Text style={{ ...typeAt("small", LEGEND_TEXT), color: palette.sub }}>{W.far}</Text>}
    </>
  );
}

/** The Depth key: the colouring's states, the 13 depth colours and, on a very shallow lake, its own steps. */
export function DepthKeyGroups({ col, palette, theme }: { col: MapColouring; palette: Palette; theme: string }) {
  const legend = depthLegend(col.depthSegment.sheets);
  const keyWords = depthKeyWords(col.depthSegment.sheets);
  return (
    <View testID="info-depth-key" style={{ rowGap: SPACE.s2 }}>
      <View style={{ rowGap: SPACE.s1 }}>
        {col.chartMarks ? <ChartKeyRows palette={palette} theme={theme} far={col.chartsFar} /> : legend.map((r, i) => (
          <LegendRow key={r.label} testID="legend-entry" palette={palette}
                     swatch={<Swatch kind="area" colour={r.swatch.kind === "neutral" ? unchartedColour(theme) : legendColour(palette, r.swatch)} />}>
            {keyWords[i] ?? r.label}
          </LegendRow>
        ))}
      </View>
      <View testID="legend-depth-lines" style={{ rowGap: SPACE.s1 }}>
        {/* (T1289) the colour bands (the map draws no depth lines, so the key has none: T1856): their 13 steps, metres and feet, and the "Not charted" hatch */}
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
