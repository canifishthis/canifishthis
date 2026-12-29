/**
 * (T1910) THE DEPTH CHARTS' OWN CONTROLS ON A LAKE'S FACTS MAP (owner 2026-12-24: "Maybe a small icon on map opens a menu to show the
 * scans", then "A: a row of small pictures" and "Only need a grid if there is enough").
 *
 *   shut, no chart on   one small icon at the map's foot
 *   shut, a chart on    a bar that names it, with a cross that takes it off
 *   open                the charts as small pictures at the foot of the map, the lake's own shape first ("Map only"); under them, for the
 *                       chart that is on, "Open the chart" and "White paper"
 * It draws `useChartOnMap`'s state and decides nothing.
 */
import { useMemo, useState } from "react";
import { Image, Platform, ScrollView, View } from "react-native";
import { chartTiles, DEPTH_CHART_WORDS as W, depthChartFile, depthChartName, type DepthChart } from "@app/core";
import { smallKeyBottom } from "@app/map";
import { useBackLayer, useWindowClass } from "@app/ui";
import { Chevron } from "../Chevron";
import { ErrorState } from "../ErrorState";
import { Icon } from "../icons";
import { Pressable } from "../Pressable";
import { useSwipeShield } from "../ViewSwipe";
import { SHEET_TITLE } from "../Sheet";
import { Text } from "../Text";
import { hitProps, MIN_HIT } from "../regs/hit";
import { useScaleUpTo } from "../textScale";
import { MAP_EDGE, SPACE, type Palette } from "../theme";
import { LABEL_PROPS, LABEL_SCALE, TYPE } from "../type";
import { chartPicture } from "./chartFile";
import type { ChartOnMap } from "./useChartOnMap";

/** the browser's own tab reads the chart on the web, the app's viewer on a phone */
const READS_OUTSIDE = Platform.select({ web: true, default: false });

/** the small icon, as the small map's Layers button; the bar beside a chart */
const SMALL = 28, BAR = 36;
/** a tile, its picture (264 × 176 files), the room between two */
const TILE = 92, PICTURE = { w: 88, h: 60 }, GAP = SPACE.s2;

export function DepthChartMenu({ chart, palette, raised, beside = false, testID }: {
  chart: ChartOnMap; palette: Palette;
  /** the map's Key stands at its foot too (the wide split): the icon stands over it */
  raised: boolean; testID: string;
  /** (T2125) the map is too low for the icon under the shut Key: it stands beside it */
  beside?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const shield = useSwipeShield();                       // the row of pictures moves sideways: that drag is not the page's
  const scale = useScaleUpTo(LABEL_SCALE);
  const wide = useWindowClass() !== "phone";
  const { charts, open, on, paper, file } = chart;
  // once per opening, not at each drawing: a saved region's pictures are read out of its file
  const pictures = useMemo(() => new Map(!charts || !open ? [] : [null, ...charts.list].map((c) => {
    const file = c ? depthChartFile.thumb(c.sheet, charts.item) : depthChartFile.lake(charts.item);
    return [c?.sheet ?? "", chartPicture(file, charts.url(file))] as const;
  })), [charts, open]);
  // the phone's Back shuts the menu before it leaves the page
  useBackLayer(open && !!charts, chart.close);
  if (!charts) return null;
  const { list } = charts;
  if (!open) return <ShutBar chart={chart} palette={palette} raised={raised} beside={beside} testID={testID} />;
  const tile = Math.round(TILE * scale), room = width - 2 * MAP_EDGE;
  const lay = chartTiles({ count: list.length + 1, width: room, tile, gap: GAP, wide });
  const tiles = [null, ...list].map((c) => (
    <Tile key={c?.sheet ?? "none"} testID={`${testID}-${c?.sheet ?? "none"}`} chart={c} list={list} picked={(on?.sheet ?? null) === (c?.sheet ?? null)}
          opening={!!c && file?.state === "opening" && file.sheet === c.sheet && (file.what === "map" || !c.corners)}
          width={tile} picture={pictures.get(c?.sheet ?? "")!} palette={palette} onPress={() => chart.pick(c)} />
  ));
  const name = on && depthChartName(list, on);
  const stacked = width > 0 && width < 300 * scale;      // large text on a narrow phone: the two controls under each other
  const reading = file?.state === "opening" && file.what === "read" && file.sheet === on?.sheet;
  return (
    <View testID={`${testID}-menu`} {...shield} onLayout={(e) => { chart.onMenuHeight(Math.round(e.nativeEvent.layout.height)); setWidth(e.nativeEvent.layout.width); }}
          style={{ position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "100%", backgroundColor: palette.card, borderTopWidth: 1, borderTopColor: palette.ink }}>
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 48, paddingHorizontal: MAP_EDGE }}>
        <Text accessibilityRole="header" style={{ ...SHEET_TITLE, color: palette.ink, flex: 1 }}>{W.title}</Text>
        <Pressable testID={`${testID}-done`} accessibilityRole="button" accessibilityLabel={W.done} onPress={chart.close} {...hitProps({ w: MIN_HIT, h: MIN_HIT })}
                   style={{ minWidth: MIN_HIT, minHeight: MIN_HIT, alignItems: "flex-end", justifyContent: "center" }}>
          <Text {...LABEL_PROPS} style={{ ...TYPE.bodyStrong, color: palette.accent }}>{W.done}</Text>
        </Pressable>
      </View>
      {/* a low window: the pictures move up under the heading, "Done" stays */}
      <ScrollView style={{ flexGrow: 0, flexShrink: 1 }}>
      <View accessibilityRole="radiogroup" accessibilityLabel={W.title}>
        {lay === "grid"
          ? <View testID={`${testID}-grid`} style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP, paddingHorizontal: MAP_EDGE, paddingBottom: SPACE.s3 }}>{tiles}</View>
          : <ScrollView testID={`${testID}-row`} horizontal showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ paddingHorizontal: MAP_EDGE, columnGap: GAP, paddingBottom: SPACE.s3 }}>{tiles}</ScrollView>}
      </View>
      {file?.state === "failed" && (
        <View style={{ paddingHorizontal: MAP_EDGE, paddingBottom: SPACE.s2 }}>
          <ErrorState palette={palette} size="small" message={W.failed} testID={`${testID}-failed`} />
        </View>
      )}
      {on && name && (
        <View style={{ flexDirection: stacked ? "column" : "row", borderTopWidth: 1, borderTopColor: palette.line, paddingHorizontal: MAP_EDGE }}>
          <Pressable testID={`${testID}-read`} accessibilityRole="button" accessibilityLabel={`${W.open}: ${name.line}`} aria-busy={reading}
                     onPress={() => chart.read(on)} {...hitProps({ w: 140, h: 48 })}
                     style={{ ...(stacked ? null : { flex: 1 }), minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingRight: stacked ? 0 : SPACE.s3 }}>
            <Text {...LABEL_PROPS} style={{ ...TYPE.bodyStrong, color: palette.accent }}>{reading ? W.loading : W.open}</Text>
            <Chevron kind={READS_OUTSIDE ? "external" : "next"} colour={palette.accent} size={20} />
          </Pressable>
          <View style={stacked ? { height: 1, backgroundColor: palette.line } : { width: 1, backgroundColor: palette.line, marginRight: SPACE.s3 }} />
          <Pressable testID={`${testID}-paper`} accessibilityRole="switch" aria-checked={paper} accessibilityLabel={W.paper} onPress={() => chart.setPaper(!paper)}
                     {...hitProps({ w: 140, h: 48 })}
                     style={{ ...(stacked ? null : { flex: 1 }), minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", columnGap: SPACE.s2 }}>
            <Text {...LABEL_PROPS} style={{ ...TYPE.bodyStrong, color: palette.ink }}>{W.paper}</Text>
            <SquareSwitch on={paper} palette={palette} />
          </Pressable>
        </View>
      )}
      </ScrollView>
    </View>
  );
}

/** the menu shut: the icon, or the name of the chart that is on, with the cross that takes it off */
function ShutBar({ chart, palette, raised, beside, testID }: { chart: ChartOnMap; palette: Palette; raised: boolean; beside: boolean; testID: string }) {
  const { charts, on } = chart;
  const frame = { backgroundColor: palette.card, borderWidth: 1, borderColor: palette.line2, borderRadius: palette.r.box, ...palette.lift } as const;
  const name = charts && on ? depthChartName(charts.list, on) : null;
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: MAP_EDGE + (beside ? MIN_HIT + SPACE.s3 : 0), bottom: smallKeyBottom() + (raised ? MIN_HIT + SPACE.s2 : 0), flexDirection: "row" }}>
      {!name ? (
        <Pressable testID={`${testID}-open`} accessibilityRole="button" accessibilityLabel={W.title} aria-expanded={false} onPress={chart.show}
                   {...hitProps({ w: SMALL, h: SMALL })}
                   style={({ pressed }) => ({ ...frame, width: SMALL, height: SMALL, alignItems: "center", justifyContent: "center",
                                              backgroundColor: pressed ? palette.tint : palette.card })}>
          <Icon name="chart" colour={palette.ink} size={16} />
        </Pressable>
      ) : (
        <View style={{ ...frame, flexDirection: "row", alignItems: "stretch" }}>
          <Pressable testID={`${testID}-open`} accessibilityRole="button" accessibilityLabel={`${W.title}: ${name.line}`} aria-expanded={false} onPress={chart.show}
                     {...hitProps({ w: 100, h: BAR })} style={{ flexDirection: "row", alignItems: "center", columnGap: SPACE.s1, paddingHorizontal: SPACE.s2, minHeight: BAR - 2 }}>
            <Icon name="chart" colour={palette.ink} size={16} />
            <Text {...LABEL_PROPS} style={{ ...TYPE.metaBold, color: palette.ink }}>{name.line}</Text>
          </Pressable>
          <Pressable testID={`${testID}-off`} accessibilityRole="button" accessibilityLabel={W.remove} onPress={() => chart.pick(null)}
                     {...hitProps({ w: 40, h: BAR })}
                     style={{ width: 40, alignItems: "center", justifyContent: "center", borderLeftWidth: 1, borderLeftColor: palette.line2 }}>
            <Icon name="close" colour={palette.ink} size={20} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

/** one chart of the menu: the lake as the sheet draws it, its year, its unit; the lake's own shape for no chart */
function Tile({ chart, list, picked, opening, width, picture, palette, onPress, testID }: {
  chart: DepthChart | null; list: readonly DepthChart[]; picked: boolean; /** its file is being had */ opening: boolean; width: number; picture: string; palette: Palette; onPress: () => void; testID: string;
}) {
  const name = chart ? depthChartName(list, chart) : null;
  const fileOnly = !!chart && !chart.corners;
  const [lost, setLost] = useState(false);              // its small picture did not come: the charts' icon stands for it
  const sub = opening ? W.opening : !name ? W.noneSub : fileOnly ? W.fileOnly : name.unit ?? "";
  const w = width - 4, h = Math.round(w * PICTURE.h / PICTURE.w);
  return (
    <Pressable testID={testID} aria-busy={opening} accessibilityRole={fileOnly ? "button" : "radio"} {...(fileOnly ? {} : { "aria-checked": picked })}
               accessibilityLabel={!name ? W.none : fileOnly ? `${name.line}, ${W.fileOnly}` : name.line} onPress={onPress} {...hitProps({ w: width, h: 100 })}
               style={{ width, borderWidth: picked ? 2 : 1, padding: picked ? 0 : 1, borderColor: picked ? palette.accent : palette.line2, borderRadius: palette.r.box,
                        backgroundColor: picked ? palette.tint : palette.card }}>
      {/* a sheet is black on white in every theme; the lake's own shape is the map's water on the page's ground */}
      <View style={{ width: w, height: h, backgroundColor: chart ? CHART_PAPER : palette.wash, alignItems: "center", justifyContent: "center" }}>
        {lost ? <Icon name="chart" colour={palette.faint} size={24} /> : <Image source={{ uri: picture }} onError={() => setLost(true)} resizeMode="contain" accessible={false} tintColor={chart ? undefined : palette.water[0]} style={{ width: w - 8, height: h - 6 }} />}
      </View>
      <View style={{ borderTopWidth: 1, borderTopColor: palette.line, padding: SPACE.s1 }}>
        <Text {...LABEL_PROPS} style={{ ...TYPE.metaBold, color: picked ? palette.accent : palette.ink }}>{name?.title ?? W.none}</Text>
        <Text {...LABEL_PROPS} style={{ ...TYPE.caption, color: palette.sub }}>{sub}</Text>
      </View>
    </Pressable>
  );
}
const CHART_PAPER = "white";

/** square, as every corner of the app: the mark's side and the fill say on or off */
function SquareSwitch({ on, palette }: { on: boolean; palette: Palette }) {
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants"
          style={{ width: 40, height: 24, borderWidth: 1.5, borderColor: on ? palette.accent : palette.ink, backgroundColor: on ? palette.accent : "transparent",
                   padding: SPACE.s1, alignItems: on ? "flex-end" : "flex-start" }}>
      <View style={{ width: 13, height: 13, backgroundColor: on ? palette.card : palette.ink }} />
    </View>
  );
}
