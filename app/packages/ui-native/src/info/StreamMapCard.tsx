/**
 * (T1332 stage C, the owner's M2 + R3, 2026-11-30) A STREAM'S MAP CARD on the water card's Info tab, right after its tiles
 * (it scrolls away like any section): a 220 px map with the stream's sea-run reach line — ONE line, dark where salmon and
 * steelhead both get, light and dashed where only the farther fish goes on — and the obstacles along it NUMBERED ON THE
 * MAP with the same numbers in the list under it ("Along the river" folds into this card: owner, "along the river should
 * fold into the stream image instead"); the reach in sentences, MODELLED said, a dam below said; the key; "Open on the Info
 * map".
 *
 * Nothing here decides (AGENTS 25): the card is `@app/ui` `useStreamMap`'s model (core `streamMapView` over the water's
 * facts and main stem); the map's marks are `@app/map` `info-marks.ts`'s. A stream with nothing to draw on a map (no reach
 * line, no number placed: the model's `view.map` false) shows its words and its list alone; with nothing to say there is no
 * model and no card (AGENTS 32). Text at the app's TYPE sizes; the number badges as the map draws them (13 px).
 */
import { useContext, useMemo } from "react";
import { View } from "react-native";
import { factsMapFrame, fitCamera, INFO_MAP_WORDS, infoMapLock, type AlongRow } from "@app/core";
import { useMapFault } from "./mapFault";
import { useWindowClass, type StreamMapModel } from "@app/ui";
import { ErrorState } from "../ErrorState";
import { infoMarkColours, reachKeyColours } from "@app/map/colours";
import type { MapProps, TileEndpoints } from "@app/map";
import { Text } from "../Text";
import { MiniMap } from "../MiniMap";
import { layersRoom, MapLayersMini } from "../shell/MapLayersMini";
import { FactsWindowContext } from "../shell/factsWindow";
import { useFactsWindowSlot } from "../shell/useFactsWindowSlot";
import { FactsWindowCover } from "../shell/FactsWindowCover";
import { MAP_EDGE, round, SPACE, type Palette } from "../theme";
import { CAPPED_SCALE, LABEL_SCALE, TYPE } from "../type";
import { Badge, BadgeRow } from "../Badge";
import { useCappedScale } from "../textScale";
import { SmallMapKey, useSmallKeyRoom } from "./SmallMapKey";
import { STREAM_CARD_GROUPS, STREAM_CARD_MODES } from "../InfoPanels";
import { zoomButtonsShown } from "../MapRail";
import { LegendRow } from "../Legend";

export const STREAM_MAP_HEIGHT = 220;
/** The width the camera is framed for (the card's narrowest phone, as the pinned lake map's), and its padding. */
const FRAME_W = 340, FRAME_PAD = 28, FRAME_MAX_ZOOM = 15;

/** A number in a dark disc, as the map draws it (`info-marks.ts`: 11 px radius, a 2 px paper ring, 13 px text). */
function NumberPin({ n, ink, paper }: { n: number; ink: string; paper: string }) {
  return (
    <View style={{ width: 26, height: 26, borderRadius: round(26), backgroundColor: ink, borderWidth: 2, borderColor: paper,
                   alignItems: "center", justifyContent: "center" }}>
      {/* the disc is fixed (as the map draws it): its number grows with the reader's text size only as far as it still fits */}
      <Text maxFontSizeMultiplier={LABEL_SCALE} style={{ ...TYPE.bodyStrong, fontSize: 13, lineHeight: 16, color: paper }}>{n}</Text>
    </View>
  );
}

/** The key's line sample: solid for the dark shade, dashed for the light (as the map draws them). */
function Swatch({ colour, dashed }: { colour: string; dashed: boolean }) {
  return dashed ? (
    <View style={{ flexDirection: "row", gap: 3, width: 26 }}>
      {[0, 1, 2].map((i) => <View key={i} style={{ width: 6, height: 5, backgroundColor: colour }} />)}
    </View>
  ) : <View style={{ width: 26, height: 5, backgroundColor: colour }} />;
}

function AlongRowView({ row, ink, paper, palette }: { row: AlongRow; ink: string; paper: string; palette: Palette }) {
  return (
    <View testID={`stream-along-${row.n}`} accessible accessibilityLabel={row.label}
          style={{ flexDirection: "row", alignItems: "flex-start", gap: SPACE.s2, paddingVertical: SPACE.s1,
                   borderTopWidth: 1, borderTopColor: palette.line }}>
      <NumberPin n={row.n} ink={ink} paper={paper} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{row.words}</Text>
        {row.sub && <Text style={{ ...TYPE.small, color: palette.sub }}>{row.sub}</Text>}
      </View>
      {/* (owner 2026-11-30 "B: a small table") the km on the right, under the list's "km from the mouth" */}
      <Text style={{ ...TYPE.bodyStrong, color: palette.ink, fontVariant: ["tabular-nums"], textAlign: "right" }}>{row.kmText}</Text>
    </View>
  );
}

export function StreamMapCard({ model, tiles, theme, palette, basemap, testID = "stream-map-card", noMap = false }: {
  model: StreamMapModel;
  /** (T1507) the map is drawn elsewhere (pinned at the top of the page): the card keeps its key, words and list */
  noMap?: boolean;
  /** the main map's tiles (absent: no map is drawn, the words and the list still are) */
  tiles?: TileEndpoints;
  theme: string;
  palette: Palette;
  basemap?: MapProps["basemap"];
  testID?: string;
}) {
  const { view, stem, box, key } = model;
  const camera = useMemo(() => (box ? fitCamera(box, FRAME_MAX_ZOOM, FRAME_W, STREAM_MAP_HEIGHT, FRAME_PAD) : null), [box]);
  const info = useMemo(() => ({ key, box, stem, reach: view.reach, marks: view.marks, access: null }), [key, box, stem, view]);
  const sections = useMemo(() => [...(stem?.spans.map((s) => s.sid) ?? []), ...(stem?.off ?? []), ...(stem?.polys ?? [])], [stem]);
  const shade = reachKeyColours(theme);
  const { ink, paper } = infoMarkColours(theme);
  const showMap = view.map && !!tiles && !!camera && !noMap;
  // (owner 2026-11-30) the map is held to this water: a pan or a zoom out stops around it
  const lock = useMemo(() => (box ? infoMapLock(box, { maxZoom: FRAME_MAX_ZOOM, width: FRAME_W, height: STREAM_MAP_HEIGHT, pad: FRAME_PAD }) : null),
                       [box]);
  // (W46) a map failure is reported AND said under the map, never a map quietly missing its reach line or numbers
  const { failed, onError, onWhole } = useMapFault();
  const zoomControls = zoomButtonsShown(useWindowClass());   // (T1510) as the Facts map: none on a phone-wide window
  return (
    <View testID={testID} style={{ borderWidth: 1, borderColor: palette.line, borderRadius: palette.r.box, backgroundColor: palette.card,
                                   overflow: "hidden" }}>
      {/* the map's box is `stream-map-card-map` (the test bed's info-pan scenario finds it by that id) */}
      {showMap && (
        <View testID={`${testID}-map`} accessibilityLabel={INFO_MAP_WORDS.streamMap(view.noun)}
              style={{ height: STREAM_MAP_HEIGHT, borderBottomWidth: 1, borderBottomColor: palette.line }}>
          <MiniMap at={tiles!} palette={palette} theme={theme} camera={camera!} height={STREAM_MAP_HEIGHT} bare creditsChip zoomControls={zoomControls}
                   view="plain" basemap={basemap} waterLine={{ sections: sections as never, box }} info={info} onError={onError} onWhole={onWhole} lockTo={lock} />
          <MapLayersMini palette={palette} testID={`${testID}-layers`} />
        </View>
      )}
      {showMap && failed && <ErrorState palette={palette} size="small" message={INFO_MAP_WORDS.mapFailed} testID={`${testID}-map-failed`} />}
      <View style={{ padding: SPACE.s3, gap: SPACE.s2 }}>
        {showMap && view.reach && (
          <View testID={`${testID}-key`} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACE.s3, rowGap: SPACE.s1 }}>
            {view.reach.legend.map((l) => (
              <View key={l.shade} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
                <Swatch colour={l.shade === "dark" ? shade.dark : shade.light} dashed={l.shade === "light"} />
                <Text style={{ ...TYPE.small, color: palette.ink }}>{l.words}</Text>
              </View>
            ))}
          </View>
        )}
        {/* (owner 2026-11-30 "B: a small table", plain English) how far each fish swims up: a row each, MODELLED on its heading */}
        {view.words && (
          <View testID={`${testID}-words`} style={{ gap: 2 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACE.s2, rowGap: SPACE.s1 }}>
              <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{view.words.title}</Text>
              <BadgeRow><Badge palette={palette} label={view.modelled} /></BadgeRow>
            </View>
            {view.words.rows.map((r) => (
              <View key={r.fish} testID={`${testID}-reach-${r.fish}`} style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between",
                                                                            columnGap: SPACE.s2, paddingVertical: SPACE.s1, borderTopWidth: 1, borderTopColor: palette.line }}>
                <Text style={{ ...TYPE.body, color: palette.ink }}>{r.fish}</Text>
                <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.value}</Text>
              </View>
            ))}
            {view.words.dam && <Text testID={`${testID}-dam`} style={{ ...TYPE.body, color: palette.ink, paddingTop: SPACE.s1 }}>{view.words.dam}</Text>}
          </View>
        )}
        {view.along && (
          <View testID={`${testID}-along`} style={{ gap: 2 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", columnGap: SPACE.s2 }}>
              <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{view.along.title}</Text>
              <Text style={{ ...TYPE.small, color: palette.sub }}>{view.along.kmHead}</Text>
            </View>
            {view.along.rows.map((r) => <AlongRowView key={r.key} row={r} ink={ink} paper={paper} palette={palette} />)}
            <Text testID={`${testID}-caption`} style={{ ...TYPE.small, color: palette.sub, paddingTop: SPACE.s1 }}>{view.along.caption}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

/**
 * (T1507, owner 2026-12-10: "A: pinned at top") A STREAM'S MAP, PINNED THE WAY A LAKE'S IS (owner 2026-12-09: "i think the stream map should
 * also be stickied the same way"): the same map as the card's (the reach line, the numbers), the water's name as a framed chip at
 * the top-left, no expand button. The height is the lake's own rule (`factsMapFrame`:
 * 160 to 320 px from the water's shape). `fill`: the wide split's map pane. Draws nothing without a model that has a map.
 */
export function StreamPinnedMap({ model, tiles, theme, palette, basemap, width, name = null, fill = false, low = false, paneHeight = 600, testID = "stream-pinned-map" }: {
  model: StreamMapModel; tiles: TileEndpoints; theme: string; palette: Palette; basemap?: MapProps["basemap"];
  width: number; name?: string | null; fill?: boolean; paneHeight?: number; testID?: string;
  /** (T1817) in a low window: the least height (core `factsMapFrame`) */
  low?: boolean;
}) {
  const { view, stem, box, key } = model;
  const frame = useMemo(() => {
    if (!box) return null;
    if (fill) return { height: paneHeight, camera: fitCamera(box, FRAME_MAX_ZOOM, width, paneHeight, FRAME_PAD), pad: FRAME_PAD, room: null };
    const f = factsMapFrame(box, { width, edge: MAP_EDGE, maxZoom: FRAME_MAX_ZOOM, low });
    return { height: f.height, camera: f.camera, pad: f.room.top, room: f.room };
  }, [box, width, fill, low, paneHeight]);
  // (T1536 A) each "Along the river" number is named on the map once zoomed in (`INFO_NAMES_FROM`)
  const info = useMemo(() => ({ key, box, stem, reach: view.reach, marks: view.marks, access: null,
                                names: Object.fromEntries((view.along?.rows ?? []).map((r) => [r.n, r.words])) }), [key, box, stem, view]);
  const shade = reachKeyColours(theme);
  const sections = useMemo(() => [...(stem?.spans.map((s) => s.sid) ?? []), ...(stem?.off ?? []), ...(stem?.polys ?? [])], [stem]);
  const lock = useMemo(() => (box && frame ? infoMapLock(box, { maxZoom: FRAME_MAX_ZOOM, width, height: frame.height, pad: frame.pad }) : null), [box, frame, width]);
  const { failed, onError, onWhole } = useMapFault();
  const lines = Math.ceil(2 * useCappedScale());
  const { height, room: keyRoom, onName, onNeed } = useSmallKeyRoom(frame?.height ?? 0, lines);
  // (T1506) a window onto the browse map kept under the card (`shell/factsWindow.ts`): this slot draws no map of its own
  const store = useContext(FactsWindowContext);
  // (T1570, owner 2026-12-14 "A: grey others") the other waters grey, this stream lit and plain, its reach line over it
  const slot = useFactsWindowSlot(store, store && !fill && frame?.room && box && view.map
    ? { key: `stream:${box.join(",")}`, box, maxZoom: FRAME_MAX_ZOOM, room: frame.room, info,
        look: { modes: STREAM_CARD_MODES, groups: STREAM_CARD_GROUPS, sections: sections as never } } : null, height);
  // (T1571, owner 2026-12-14 "under the name") the Key stands under the name box; without one (the wide split) it keeps the bottom
  const keyPlace = name ? "inline" : "bottom";
  if (!view.map || !frame) return null;
  const keyEl = view.reach && (
    <SmallMapKey palette={palette} testID={`${testID}-map-key`} lead={[shade.dark, shade.light, palette.ink]}
                 place={keyPlace} room={keyRoom} onNeed={onNeed} rows={
      <View testID={`${testID}-key`} style={{ rowGap: SPACE.s1 }}>
        {view.reach.legend.map((l) => (
          <LegendRow key={l.shade} palette={palette} swatch={<Swatch colour={l.shade === "dark" ? shade.dark : shade.light} dashed={l.shade === "light"} />}>
            {l.words}
          </LegendRow>
        ))}
      </View>
    } />
  );
  // (T1687) the window's class, as the lake's map: a desktop's card is as narrow as a phone, its window is not
  const windowClass = useWindowClass(), zoomControls = (fill && !name) || zoomButtonsShown(windowClass);
  return (
    <View testID={testID} pointerEvents={slot.on ? "box-none" : undefined} style={fill ? { flex: 1 } : { borderBottomWidth: 1, borderBottomColor: palette.line2 }}>
      <View ref={slot.ref} onLayout={slot.on ? slot.onLayout : undefined} pointerEvents={slot.on ? "box-none" : undefined}
            accessibilityLabel={INFO_MAP_WORDS.streamMap(view.noun)} style={fill ? { flex: 1, overflow: "hidden" } : { height, overflow: "hidden" }}>
        {!slot.on && (
        <MiniMap at={tiles} palette={palette} theme={theme} camera={frame.camera} height={height} style={fill ? { flex: 1 } : undefined} bare creditsChip
                 zoomControls={zoomControls} view="plain" basemap={basemap} waterLine={{ sections: sections as never, box }} info={info} onError={onError} onWhole={onWhole} lockTo={lock}
                 modes={STREAM_CARD_MODES} groups={STREAM_CARD_GROUPS} highlight={sections as never} focus selection="dim" />
        )}
        {/* (T1629) the window covered until the browse map has drawn its fit */}
        {slot.covered && <FactsWindowCover palette={palette} testID={`${testID}-window-cover`} />}
        <MapLayersMini palette={palette} testID={`${testID}-layers`} belowZoom={zoomControls} />
        {/* (T1536 A, owner 2026-12-11) the reach line's key is ON the map, behind the Key button (the one key pattern) */}
        {keyPlace !== "inline" && keyEl}
        {name && (
          <View pointerEvents="box-none" style={{ position: "absolute", left: MAP_EDGE, right: MAP_EDGE, top: MAP_EDGE, alignItems: "flex-start" }}>
            {/* (T2050) the name ends before the layers button, on as many lines as it takes */}
            <View pointerEvents="box-none" style={{ width: "100%", paddingRight: layersRoom(zoomControls), alignItems: "flex-start" }}>
              <View testID={`${testID}-name`} onLayout={onName} style={{ maxWidth: "100%", backgroundColor: palette.card, borderWidth: 1, borderColor: palette.ink,
                                                      borderRadius: palette.r.box, paddingHorizontal: SPACE.s2, paddingVertical: SPACE.s1, ...palette.lift }}>
                <Text accessibilityRole="header" numberOfLines={lines} maxFontSizeMultiplier={CAPPED_SCALE} style={[TYPE.headerName, { color: palette.ink }]}>{name}</Text>
              </View>
            </View>
            {keyPlace === "inline" && keyEl}
          </View>
        )}
      </View>
      {failed && <ErrorState palette={palette} size="small" message={INFO_MAP_WORDS.mapFailed} testID={`${testID}-failed`} />}
    </View>
  );
}
