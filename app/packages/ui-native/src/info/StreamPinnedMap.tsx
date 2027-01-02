/**
 * (T1332 stage C, M2 + R3; T1507; T2197) A STREAM'S MAP, pinned at the top of its Facts page: its sea-run reach line (dark where salmon and steelhead both get, light and dashed where
 * only the farther fish goes on) and the obstacles along it NUMBERED with the numbers of "Along the river" (`RiverCard.tsx`).
 *
 * Nothing here decides (AGENTS 25): the map is `@app/ui` `useStreamMap`'s model (core `streamMapView` over the water's facts and main stem); its marks are `@app/map` `info-marks.ts`'s.
 * A stream with nothing to draw on a map (the model's `view.map` false) has no map (AGENTS 32).
 */
import { useContext, useMemo, useState } from "react";
import { View } from "react-native";
import { CHART_MAP_LOCK, factsKeyHeight, factsMapFrame, fitCameraIn, INFO_MAP_WORDS, infoMapLock, MAP_KEY } from "@app/core";
import { useWindowClass, type StreamMapModel } from "@app/ui";
import { reachKeyColours } from "@app/map/colours";
import type { MapProps, TileEndpoints } from "@app/map";
import { ErrorState } from "../ErrorState";
import { STREAM_CARD_GROUPS, STREAM_CARD_MODES } from "../InfoPanels";
import { zoomButtonsShown } from "../MapRail";
import { MiniMap } from "../MiniMap";
import { FactsWindowContext } from "../shell/factsWindow";
import { FactsWindowCover } from "../shell/FactsWindowCover";
import { useFactsWindowSlot } from "../shell/useFactsWindowSlot";
import { ClosedLandKey } from "../shell/KeyBody";
import { useCappedScale } from "../textScale";
import { MAP_EDGE, type Palette } from "../theme";
import { BigMapOver, useBigMap, useStreamPlaces, type GoTo } from "./BigMap";
import { BarKey, barRoom, GroundSwitch, MapKeys } from "./FactsMapBar";
import { useMapFault } from "./mapFault";
import { MapNameChip } from "./MapNameChip";

const FRAME_PAD = 28, FRAME_MAX_ZOOM = 15;

/** The key's line sample: solid for the dark shade, dashed for the light (as the map draws them). */
function Swatch({ colour, dashed }: { colour: string; dashed: boolean }) {
  return dashed ? (
    <View style={{ flexDirection: "row", justifyContent: "space-between", width: 26 }}>
      {[0, 1, 2].map((i) => <View key={i} style={{ width: 6, height: 5, backgroundColor: colour }} />)}
    </View>
  ) : <View style={{ width: 26, height: 5, backgroundColor: colour }} />;
}

/**
 * (T1507, owner 2026-12-10: "A: pinned at top") PINNED THE WAY A LAKE'S IS (owner 2026-12-09: "i think the stream map should also be stickied the same way"): the same height rule
 * (`factsMapFrame`), corner button and words on the map. `fill`: the wide split's map pane. Draws nothing without a model that has a map.
 */
export function StreamPinnedMap({ model, tiles, theme, palette, basemap, width, name = null, fill = false, low = false, most = null, paneHeight = 600, page = null, go = null, testID = "stream-pinned-map" }: {
  /** the page's height, that the map may grow to */ page?: number | null; /** a place asked for by the page */ go?: GoTo | null;
  model: StreamMapModel; tiles: TileEndpoints; theme: string; palette: Palette; basemap?: MapProps["basemap"];
  width: number; name?: string | null; fill?: boolean; paneHeight?: number; testID?: string;
  /** (T1817) in a low window: the least height (core `factsMapFrame`) */
  low?: boolean;
  /** (T2214) the most the map and its key may take on a small phone, px (core `factsMapMost`) */
  most?: number | null;
}) {
  const { view, stem, box, key } = model;
  // (T2214) the row that names closed land (T2211) has its room kept too: it comes and goes with the map, and the map's height never moves for it
  const scale = useCappedScale(), legend = view.words ? null : view.reach?.legend;
  const keyHeight = useMemo(() => factsKeyHeight([...(legend ?? []).map((l) => ({ words: l.words, mark: 24 })), { words: MAP_KEY.land.closed, mark: 48 }], { width, edge: MAP_EDGE, scale }), [legend, width, scale]);
  const frame = useMemo(() => {
    if (!box) return null;
    if (fill) return { height: paneHeight, camera: fitCameraIn(box, FRAME_MAX_ZOOM, width, paneHeight, barRoom(FRAME_PAD, low)), pad: FRAME_PAD, room: null };
    const f = factsMapFrame(box, { width, edge: MAP_EDGE, maxZoom: FRAME_MAX_ZOOM, low, most: most && most - keyHeight });
    return { height: f.height, camera: f.camera, pad: f.room.top, room: f.room };
  }, [box, width, fill, low, most, keyHeight, paneHeight, name, view.reach]);
  // (T1536 A) each "Along the river" number is named on the map once zoomed in (`INFO_NAMES_FROM`)
  const info = useMemo(() => ({ key, box, stem, reach: view.reach, marks: view.marks, access: null,
                                names: Object.fromEntries((view.along?.rows ?? []).map((r) => [r.n, r.words])) }), [key, box, stem, view]);
  const shade = reachKeyColours(theme);
  const sections = useMemo(() => [...(stem?.spans.map((s) => s.sid) ?? []), ...(stem?.off ?? []), ...(stem?.polys ?? [])], [stem]);
  const lock = useMemo(() => (box && frame ? infoMapLock(box, { maxZoom: FRAME_MAX_ZOOM, width, height: frame.height, pad: frame.pad }) : null), [box, frame, width]);
  const { failed, onError, onWhole } = useMapFault();
  const places = useStreamPlaces(tiles.atlas, model, info, theme);
  const grown = useBigMap({ places, box, rest: frame, page: low ? null : page, fill, go }), { height } = grown;
  // (T1506) a window onto the browse map kept under the card (`shell/factsWindow.ts`): this slot draws no map of its own
  const store = useContext(FactsWindowContext);
  // (T2211) the red hatching is named while it is in view: this map's height is its own, so the row under it moves no edge of it
  const [closedLand, setClosedLand] = useState(false);
  // (T1570, owner 2026-12-14 "A: grey others") the other waters grey, this stream lit and plain, its reach line over it
  const slot = useFactsWindowSlot(store, store && !fill && !grown.big && frame?.room && box && view.map
    ? { key: `stream:${box.join(",")}`, box, maxZoom: FRAME_MAX_ZOOM, room: frame.room, info, onClosedLand: setClosedLand,
        look: { modes: STREAM_CARD_MODES, groups: STREAM_CARD_GROUPS, sections: sections as never } } : null, height);
  // (T1687) the window's class, as the lake's map: a desktop's card is as narrow as a phone, its window is not
  const windowClass = useWindowClass(), zoomControls = (fill && !name) || zoomButtonsShown(windowClass);
  if (!view.map || !frame) return null;
  // under the small map the river's own card says how far the fish swim, in the same colour
  const reach = view.reach && view.reach.legend.length > 0 && (fill || grown.big || !view.words) ? view.reach.legend : [];
  const bar = (reach.length > 0 || closedLand) && (
    <MapKeys palette={palette} floating={fill && !low}>
      {reach.map((l) => <BarKey key={l.shade} palette={palette} word={l.words} swatch={<Swatch colour={l.shade === "dark" ? shade.dark : shade.light} dashed={l.shade === "light"} />} />)}
      {closedLand && <ClosedLandKey palette={palette} theme={theme} />}
    </MapKeys>
  );
  return (
    <View testID={testID} pointerEvents={slot.on ? "box-none" : undefined} style={fill ? { flex: 1 } : { borderBottomWidth: 1, borderBottomColor: palette.line2 }}>
      <View ref={slot.ref} onLayout={slot.on ? slot.onLayout : undefined} pointerEvents={slot.on ? "box-none" : undefined}
            accessibilityLabel={INFO_MAP_WORDS.streamMap(view.noun)} style={fill ? { flex: 1, overflow: "hidden" } : { height, overflow: "hidden" }}>
        {!slot.on && (
        <MiniMap at={tiles} palette={palette} theme={theme} camera={frame.camera} height={height} style={fill ? { flex: 1 } : undefined} bare creditsChip creditsBottom={grown.foot}
                 zoomControls={zoomControls} view="plain" basemap={basemap} waterLine={{ sections: sections as never, box }} info={info} onError={onError} onWhole={onWhole} lockTo={grown.moving ? CHART_MAP_LOCK : lock} fit={grown.fit}
                 modes={STREAM_CARD_MODES} groups={STREAM_CARD_GROUPS} highlight={sections as never} focus selection="dim" onClosedLand={setClosedLand} />
        )}
        {/* (T1629) the window covered until the browse map has drawn its fit */}
        {slot.covered && <FactsWindowCover palette={palette} testID={`${testID}-window-cover`} />}
        {fill && !low && bar}
        {grown.can && !low && <BigMapOver of={grown} places={places} keys={bar} palette={palette} />}
        {name && (
          <MapNameChip name={name} palette={palette} testID={`${testID}-name`} />
        )}
        <GroundSwitch palette={palette} named={!!name} chart={null} />
      </View>
      {(!fill || low) && !grown.big && bar}
      {failed && <ErrorState palette={palette} size="small" message={INFO_MAP_WORDS.mapFailed} testID={`${testID}-failed`} />}
    </View>
  );
}
