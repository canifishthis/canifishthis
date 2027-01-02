/**
 * (T1189, T2197) THE FACTS MAP'S FOOT: the one card of every map (`MapCard`), its menu (`info/FactsMapCard.tsx`): Runs, and Stocked / Depth once a release carries
 * them (`infoSegments`). THE ONE PLACE the Facts foot is built; what stays here is which segment, the fault line and the key.
 */
import { DEPTH_PAST_SHORE, depthKeyWords, depthLegend, FISH_SIZES, infoSegments, LAYER_WORDS, MAP_KEY, NET_WORDS, runsKey, STOCK_RECENCY, STOCKING_WORDS, type InfoSegment } from "@app/core";
import { runStateColour } from "@app/map/colours";
import { ErrorState } from "../ErrorState";
import { Text } from "../Text";
import { FactsMapCard } from "../info/FactsMapCard";
import { StockBadge, StockGroupBadge } from "../info/StockedFish";
import { legendColour } from "../LayersSheet";
import type { FishImages } from "../regs/types";
import { TYPE } from "../type";
import { MAP_EDGE, SPACE, unchartedColour, type Palette } from "../theme";
import { View } from "react-native";
import { CorridorKeyGroup } from "./CorridorKey";
import { DepthBandKey } from "./DepthBandKey";
import { ChartMark, SmallSquare } from "./InfoKey";
import { KeyBody, landGroup, notFishingEntry, type KeyGroup } from "./KeyBody";
import { ObstacleKeyGroup } from "./ObstacleKey";
import { PrivateLandKeyGroup } from "./PrivateLandKey";
import { RiverPlaceKeyRow } from "./RiverPlaceKey";
import type { MapColouring } from "./useMapColouring";

/** the Runs map: what each colour says; far out whole areas wear them and no river is drawn (T2125) */
function runsGroups(col: MapColouring, theme: string): KeyGroup[] {
  const K = runsKey(col.runs.pentad === col.runs.today), more = MAP_KEY.runsMore, areas = col.fieldOn;
  return [{ title: areas ? MAP_KEY.groups.areas : MAP_KEY.groups.waters,
            rows: K.rows.map((r) => { const c = runStateColour(theme, r.state); return { key: r.state, words: r.label, mark: areas ? { area: c } : { line: c, w: 5, ...(r.state === "pass" ? { dash: "6 4" } : {}) } }; }),
            note: [areas && more.areas, K.note, areas ? more.stop : more.stopTap].filter(Boolean).join(" ") }];
}

/** the Stocked map, of what it draws at its zoom: far out the badge with a number; then the big mark and the small squares; close up every lake's badge */
function stockedGroups(col: MapColouring, palette: Palette): KeyGroup[] {
  const W = STOCKING_WORDS, badge = (band: (typeof STOCK_RECENCY)[number]["band"] | null, size: (typeof FISH_SIZES)[number] | null, likely = false) => ({ node: <StockBadge band={band} size={size} likely={likely} w={24} palette={palette} /> });
  if (col.stockedFar) return [{ rows: [{ key: "count", words: W.mapCount, mark: { node: <StockGroupBadge palette={palette} /> } }], note: W.mapFar }];
  // the feed starts in 2020: no lake on it is older than its fourth colour until 2030
  const ages: KeyGroup = { title: W.mapKey, rows: STOCK_RECENCY.filter((b) => b.band !== "old").map((b) => ({ key: b.band, words: W.band[b.band], mark: badge(b.band, null) })) };
  const likely = { key: "likely", words: W.mapLikely, mark: badge(null, null, true) };
  return col.stockedAll ? [ages, { title: MAP_KEY.groups.size, rows: [...FISH_SIZES.map((z) => ({ key: z, words: W.size[z], mark: badge(null, z) })), likely] }]
    : [ages, { title: MAP_KEY.groups.size, rows: [{ key: "big", words: W.mapBig, mark: badge("season", "big") }, { key: "other", words: W.mapOther, mark: { node: <SmallSquare palette={palette} /> } }, likely] }];
}

/** the Depth map: which lakes have a chart, and the 13 depth colours; on a very shallow lake, its own steps (T1296) */
function depthGroups(col: MapColouring, palette: Palette, theme: string): KeyGroup[] {
  const W = MAP_KEY.depth, words = depthKeyWords(col.depthSegment.sheets);
  return [
    { title: MAP_KEY.groups.charts, note: col.chartMarks && col.chartsFar ? W.far : null, rows: col.chartMarks ? [
      { key: "both", words: W.both, mark: { node: <ChartMark palette={palette} lines /> } },
      { key: "sheet", words: W.sheet, mark: { node: <ChartMark palette={palette} lines={false} /> } },
      { key: "none", words: W.none, mark: { area: unchartedColour(theme) } },
    ] : depthLegend(col.depthSegment.sheets).map((r, i) => ({ key: r.label, words: words[i] ?? r.label, mark: { area: r.swatch.kind === "neutral" ? unchartedColour(theme) : legendColour(palette, r.swatch) } })) },
    { title: MAP_KEY.groups.deep, body: <>
      <DepthBandKey palette={palette} />
      {col.depthSegment.fine && <DepthBandKey palette={palette} fine />}
    </>,
      // (T1294) the chart is drawn as it is; this says why it can pass the dotted Atlas shore
      rows: [{ key: "shore", words: DEPTH_PAST_SHORE, mark: { line: palette.chartShore, w: 2, dash: "2 3" } }] },
  ];
}

/**
 * (T1189 lane ii, T1288) THE DEPTH SEGMENT is the Facts tab's OWN state (`col.infoDepth` / `col.chooseInfo`): no Layers choice, nothing kept. It is drawn only from
 * the release carrying depth tint data (`infoSegments`, `depthSegment.has`); while the lake file is being read it is a greyed cell that
 * says "Checking", and when the file is there and unreadable one that says "Could not load" and a line says it is a fault: a segment is
 * never absent for a reason the reader is not told. A release with no lake file draws no Depth segment (the one legitimate no-data).
 * (T200) Stocked is drawn once the stocking feed is read and lists lakes; with no feed it is absent; (T2211) with a feed that
 * could not be read it stays, and says so with a way to ask again.
 */
export function InfoFoot({ col, palette, theme, fishImages }: { col: MapColouring; palette: Palette; theme: string; fishImages?: FishImages }) {
  const { has, file } = col.depthSegment;
  const segments = infoSegments({ runs: col.runsOffered, stocked: col.hasStocked, depth: has });
  const picked: InfoSegment = col.infoDepth ? "depth" : col.infoStocked ? "stocked" : "runs";
  // the Depth cell that is not (yet) a segment: asked and not answered, or answered with a fault
  const wait = !has && (file === "loading" || file === "idle") ? "loading" as const : !has && file === "failed" ? "load-failed" as const : null;
  // the badges' places could not be read: an empty map would say that no lake was stocked
  const shut = picked === "depth" ? wait === "load-failed" : picked === "stocked" && (col.stocking.lost || col.stockedState === "failed");
  const fault = shut || wait === "load-failed", on = col.layers.effective.groups;
  if (segments.length === 0 && !wait) return null;
  const keys = (
    <KeyBody palette={palette} theme={theme} groups={[
      ...(picked === "depth" ? depthGroups(col, palette, theme) : picked === "stocked" ? stockedGroups(col, palette) : runsGroups(col, theme)),
      { rows: [notFishingEntry(theme)] },
      landGroup(theme),
      { body: <>
        {on.obstacles === true && <ObstacleKeyGroup palette={palette} far={col.obstaclesFar} />}
        <RiverPlaceKeyRow col={col} palette={palette} />
        {on.ownership === true && <PrivateLandKeyGroup palette={palette} theme={theme} far={col.landFar} />}
        <CorridorKeyGroup palette={palette} corridors={col.corridors} />
      </> },
    ]} />
  );
  return <FactsMapCard col={col} segments={segments} wait={wait} picked={picked} palette={palette} theme={theme} fishImages={fishImages} shut={shut} keys={keys}
                       fault={fault && <View style={{ paddingHorizontal: MAP_EDGE, paddingVertical: SPACE.s2 }}>
                         {picked === "stocked" && col.stocking.lost
                           ? <ErrorState palette={palette} message={NET_WORDS.part.failed(NET_WORDS.part.stocked)} testID="info-stocked-fault"
                                         onRetry={col.stocking.again} retryLabel={NET_WORDS.part.retry} retryTestID="info-stocked-again" />
                           : <Text testID="info-depth-fault" style={{ ...TYPE.body, color: palette.ink }}>{LAYER_WORDS.reasons["load-failed"]}</Text>}
                       </View>} />;
}
