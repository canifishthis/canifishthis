/**
 * (T1297, owner 2026-11-29) THE PARTS OF A WATER'S INFO TAB, laid out the way the app's other cards are: a FOLDING SECTION (the
 * `BasinDays` fold: a name, one summary line, a chevron; `aria-expanded`), LABELLED ROWS (a quiet label, a strong value), and the PINNED DEPTH MAP of a charted lake (the gauge page's `MiniMap`, bare, the one
 * shared style). Nothing here reads data: `WaterInfo` hands it words and numbers.
 */
import { useNarrowWindow } from "./NameValue";
import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { Chevron } from "./Chevron";
import { Divider } from "./Divider";
import { hitProps, MIN_HIT } from "./regs/hit";
import { SPACE, type Palette } from "./theme";
import { TYPE } from "./type";
import { useCappedScale } from "./textScale";
import { MapNameChip } from "./info/MapNameChip";
import { MiniMap } from "./MiniMap";
import { useMapFault } from "./info/mapFault";
import { mapModes, useWindowClass } from "@app/ui";
import { zoomButtonsShown } from "./MapRail";
import { ErrorState } from "./ErrorState";
import { type Camera, type MapProps, type TileEndpoints } from "@app/map";
import { accessKey, accessKeyLabel, accessPrivateIcons, accessPrivateKey, INFO_MAP_WORDS, lakeDepths, type AccessPoint, type SectionKey } from "@app/core";
import { AccessSwatch, accessKeyCell } from "./info/AccessSwatch";
import { layersRoom, MapLayersMini } from "./shell/MapLayersMini";
import { FactsWindowContext } from "./shell/factsWindow";
import { useFactsWindowSlot } from "./shell/useFactsWindowSlot";
import { FactsWindowCover } from "./shell/FactsWindowCover";
import { SmallMapKey, useSmallKeyRoom } from "./info/SmallMapKey";
import { DepthChartMenu } from "./info/DepthChartMenu";
import { useChartOnMap, type LakeCharts } from "./info/useChartOnMap";
import { LegendRow } from "./Legend";
import { LakeDepthKey } from "./shell/DepthBandKey";

const card = (palette: Palette) => ({ borderWidth: 1, borderColor: palette.line, borderRadius: palette.r.box,
                                      backgroundColor: palette.card, overflow: "hidden" }) as const;

/**
 * A section that folds: its title sits ON THE FRAME'S GUTTER (the water frame's one left edge, `tools/water-frame-layout.test.ts`), the
 * body in a card under it. Shut, it shows one line of what is inside. `open` is its first state.
 */
export function InfoSection({ title, summary, open: first = true, palette, testID, children }: {
  title: string; summary?: string | null; open?: boolean; palette: Palette; testID: string; children: ReactNode;
}) {
  const [open, setOpen] = useState(first);
  return (
    <View testID={testID} style={{ gap: SPACE.s1 }}>
      <Pressable testID={`${testID}-toggle`} accessibilityRole="button" accessibilityLabel={title} aria-expanded={open}
                 onPress={() => setOpen(!open)} {...hitProps({ w: 200, h: MIN_HIT })}
                 style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, minHeight: MIN_HIT }}>
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{title}</Text>
          {!open && summary ? <Text numberOfLines={2} style={{ ...TYPE.small, color: palette.sub }}>{summary}</Text> : null}
        </View>
        <Chevron kind="fold" open={open} colour={palette.sub} size={16} />
      </Pressable>
      {open && <View style={{ ...card(palette), padding: SPACE.s3, gap: SPACE.s2 }}>{children}</View>}
    </View>
  );
}

/** One labelled fact: the label quiet, the value strong; they wrap under each other when the text is large. */
export function InfoRow({ label, value, sub = null, palette, testID }: {
  label: string; value: string; /** a quiet line under the value (a survey year) */ sub?: string | null; palette: Palette; testID?: string;
}) {
  return (
    <View testID={testID}>
      <Divider palette={palette} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline",
                     columnGap: SPACE.s3, rowGap: 2, paddingVertical: SPACE.s1 }}>
        <Text style={{ ...TYPE.small, color: palette.sub }}>{label}</Text>
        <View style={{ flexShrink: 1, alignItems: "flex-end" }}>
          <Text style={{ ...TYPE.bodyStrong, color: palette.ink, textAlign: "right" }}>{value}</Text>
          {sub ? <Text style={{ ...TYPE.small, color: palette.sub, textAlign: "right" }}>{sub}</Text> : null}
        </View>
      </View>
    </View>
  );
}

/** A row that goes somewhere: the same row, a chevron at its end. */
export function InfoLink({ label, hint, kind = "next", onPress, palette, testID }: {
  /** `next` goes to another screen; `external` leaves the app or jumps to the map (UI-SPEC 6.2) */
  label: string; hint?: string; kind?: "next" | "external"; onPress: () => void; palette: Palette; testID: string;
}) {
  return (
    <View>
      <Divider palette={palette} />
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} {...hitProps({ w: 200, h: MIN_HIT })}
                 style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, minHeight: MIN_HIT }}>
        <View style={{ flex: 1 }}>
          <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{label}</Text>
          {hint ? <Text style={{ ...TYPE.small, color: palette.sub }}>{hint}</Text> : null}
        </View>
        <Chevron kind={kind} colour={palette.sub} size={16} />
      </Pressable>
    </View>
  );
}

/**
 * THE PINNED MAP of a charted lake: the gauge page's mini map (`MiniMap`: the same component, tiles, theme and lifecycle,
 * bare), the lake fitted, lit as the water, the Depth colouring on through the shared style (the Info map's own `mapModes` with Depth chosen, never a second list). It writes no
 * saved layer choice and moves no other map.
 */
const DEPTH_CARD_LOOK = mapModes({ tab: "runs", flowParam: "discharge", horizon: 0, zoomedOut: false, paired: true, statusOk: false,
                                  water: "regulations", basemap: "map", imageryUp: true, infoDepth: true,
                                  // (T1332 review) only TOGGLEABLE groups: water, admin, protected and access are fixed, and naming them is refused (a reported error, nothing hidden; as BrowseHost learned)
                                  groups: { ownership: false } });
export const DEPTH_CARD_MODES = DEPTH_CARD_LOOK.modes;
export const DEPTH_CARD_GROUPS = DEPTH_CARD_LOOK.activeGroups;
export const DEPTH_MAP_HEIGHT = 168;
/** (T1570 proposal) a STREAM'S Facts look: the Info map's runs tab with no Depth, so every water draws plain and the stream's own reach line is the colour */
const STREAM_CARD_LOOK = mapModes({ tab: "runs", flowParam: "discharge", horizon: 0, zoomedOut: false, paired: true, statusOk: false,
                                    water: "regulations", basemap: "map", imageryUp: true, groups: { ownership: false } });
export const STREAM_CARD_MODES = STREAM_CARD_LOOK.modes;
export const STREAM_CARD_GROUPS = STREAM_CARD_LOOK.activeGroups;

export function DepthMap({ at, theme, palette, camera, sections, basemap, lakes, label, testID, access = null, lockTo = null, fill = false,
                          height: rest = DEPTH_MAP_HEIGHT, name = null, onMap = null, box = null, charts = null, chartsAsked = 0, page = null }: {
  at: TileEndpoints; theme: string; palette: Palette; camera: Camera; sections: readonly SectionKey[];
  basemap?: MapProps["basemap"]; lakes: MapProps["lakes"]; label: string; testID: string;
  /**
   * (T1332, M2) the lake's public access points (`access_points`: launch, dock, marina, campground), drawn over the chart and
   * CLUSTERED by the map so they never overlap (a cluster says what is in it); a key under the map names the letters. Null
   * or none: nothing drawn, no key (an uncharted lake gets this map only with some: core `lakeGetsPinnedMap`). (T1354) A
   * possibly private point is drawn with its own brown mark, and the key names it.
   */
  access?: readonly AccessPoint[] | null;
  /** (T1332, owner 2026-11-30) hold the map to the lake (core `infoMapLock` of its box); null: not held */
  lockTo?: MapProps["lockTo"];
  /** (T1742) where the lake is: its outline is read from the atlas file there (`MapProps.waterLine`) */
  box?: readonly [number, number, number, number] | null;
  /** (T1366) fill the pane it is in (the wide split's bordered map pane, which draws the frame) instead of its fixed height and own foot line */
  fill?: boolean;
  /** (T1362) the map's height, px (the lake's shape: core `factsMapFrame`); the phone's Facts map only */
  height?: number;
  /**
   * (T1362) the water's name, as a framed chip at the map's top-left (it is the page's heading, role `header`: the title row
   * above the map is gone on this view). Null: no chip, the frame's title row says it.
   */
  name?: string | null;
  /**
   * (T1506) this slot is a window onto the browse map kept under the card (`shell/factsWindow.ts`) when the Shell offers one: the
   * lake's box, the room kept clear and the closest zoom. Null: this map draws its own (always, in the wide split).
   */
  onMap?: { box: readonly [number, number, number, number]; room: { top: number; right: number; bottom: number; left: number }; maxZoom: number; key: string } | null;
  /** (T1910) the Province's scanned depth charts of this lake; null: it has none, and nothing of them is drawn */
  charts?: LakeCharts | null;
  /** (T2144) how often the "Depth charts" link was pressed: each press opens the menu */
  chartsAsked?: number;
  /** (T1910) the height the map may grow to while a chart is read (the page's own); null: not known yet */
  page?: number | null;
}) {
  const chart = useChartOnMap({ charts, rest, page, fill, box, camera });
  const asked = useRef(chartsAsked), showCharts = chart.show;
  useEffect(() => { if (asked.current !== chartsAsked) { asked.current = chartsAsked; showCharts(); } }, [chartsAsked, showCharts]);
  // (T1401, T1372 item 10; owner T1212 "definitely drop +/-") no + / - on a phone-width window: a phone pinches and double-taps; wide windows keep them
  const zoomControls = zoomButtonsShown(useWindowClass());
  const marks = useMemo(() => (access?.length ? { key: `access:${sections.join(",")}`, box: null, stem: null, reach: null, marks: [], access } : null),
                       [access, sections]);
  const info = chart.covered ? null : marks;
  const key = accessKey(access);
  // (T1354, T1401 owner 2026-12-04) a possibly private mark is the same icon in brown with a "?" on the map; the key names it
  const privateKey = accessPrivateKey(access);
  const privateIcons = accessPrivateIcons(access);
  // (T1555) every row of this key stands its swatch in the same cell: the widest mark's, so no icon is under its words
  const keyCell = accessKeyCell(theme, [...key.map((k) => ({ icons: [k.icon] })), ...(privateKey ? [{ icons: privateIcons, maybe: true }] : [])]);
  // (T2104) the depth colours the map draws on this lake: its own bar heads the Key
  const depths = lakeDepths(lakes?.facts ?? null, sections.map(Number));
  const rows = key.length > 0 || !!privateKey, hasKey = rows || depths.deepestM !== null;
  // (T2104) a lake with none is the normal lake blue here: the grey of "no depth colours" is explained only by the big Depth map's key. Its charts open: the depth look, whose credit names the chart's source
  const look = depths.drawn || chart.active ? { modes: DEPTH_CARD_MODES, groups: DEPTH_CARD_GROUPS } : { modes: STREAM_CARD_MODES, groups: STREAM_CARD_GROUPS };
  const lines = Math.ceil(2 * useCappedScale());   // the name keeps its words at larger text, as the title row's did (T40)
  const { height, room: keyRoom, onName, onNeed } = useSmallKeyRoom(chart.height, lines);
  const framed = name !== null;
  // (W46) a map failure is reported AND said under the map, never a map quietly missing its marks
  const { failed, onError, onWhole } = useMapFault();
  // (T1506) a window onto the browse map: this slot draws no map of its own, it asks the Shell for one
  const store = useContext(FactsWindowContext);
  // (T1570, owner 2026-12-14 "A: grey others") a lake's chart is always on and the other waters are grey, as the Map tab draws them
  // (T1910) while its charts are looked at, the card draws its own map: the browse map keeps its own look and camera
  const slot = useFactsWindowSlot(store, store && onMap && !fill && !chart.active ? { key: depths.drawn ? onMap.key : `${onMap.key}:plain`, box: onMap.box, maxZoom: onMap.maxZoom, room: onMap.room, info,
    look: { ...look, sections } } : null, height);
  // (T1571, owner 2026-12-14 "under the name") the Key stands under the name box; without a name box (the wide split) it keeps the bottom
  const keyPlace = framed && name !== "" ? "inline" : "bottom";
  const keyEl = !chart.active && (
    <SmallMapKey palette={palette} testID={`${testID}-map-key`} place={keyPlace} room={keyRoom} onNeed={onNeed} rows={<>
            {depths.deepestM !== null && <LakeDepthKey palette={palette} deepestM={depths.deepestM} />}
            {rows && <View testID={`${testID}-access-key`} accessibilityLabel={accessKeyLabel(access)} style={{ rowGap: SPACE.s1 }}>
              {key.map((k) => (
                <LegendRow key={k.kind} cell={keyCell} palette={palette} swatch={<AccessSwatch theme={theme} icons={[k.icon]} testID={`${testID}-access-key-${k.kind}`} />}>
                  {k.words}
                </LegendRow>
              ))}
              {privateKey && (
                <LegendRow testID={`${testID}-access-key-private`} cell={keyCell} palette={palette} swatch={<AccessSwatch theme={theme} icons={privateIcons} maybe />}>
                  {privateKey}
                </LegendRow>
              )}
            </View>}
          </>} />
  );
  const narrow = useNarrowWindow();
  const chartMenu = <DepthChartMenu chart={chart} palette={palette} testID="depth-charts" raised={keyPlace === "bottom" && !chart.active && hasKey} beside={narrow && keyPlace === "inline" && hasKey} />;
  return (
    <View testID={testID} pointerEvents={slot.on ? "box-none" : undefined} style={fill ? { flex: 1 } : { borderBottomWidth: 1, borderBottomColor: palette.line2 }}>
      <View ref={slot.ref} onLayout={(e) => { chart.onMapHeight(Math.round(e.nativeEvent.layout.height)); if (slot.on) slot.onLayout(); }} accessibilityLabel={label} pointerEvents={slot.on ? "box-none" : undefined}
            style={fill ? { flex: 1, overflow: "hidden" } : { height, overflow: "hidden" }}>
        {/* (T1362) the lake lit (feature-state `selected`: its ring) and the rest of the map veiled and faded, on both engines */}
        {!slot.on && (
        <MiniMap at={at} palette={palette} theme={theme} camera={camera} height={height} style={fill ? { flex: 1 } : undefined} bare creditsChip zoomControls={zoomControls} view="plain"
                 basemap={basemap} {...look} lakes={lakes}
                 waterLine={{ sections, box }} highlight={sections} focus selection="dim"
                 info={info} onError={onError} onWhole={onWhole} lockTo={chart.lockTo ?? lockTo} scan={chart.scan} fit={chart.fit} />
        )}
        {/* (T1629) the window covered until the browse map has drawn its fit */}
        {slot.covered && <FactsWindowCover palette={palette} testID={`${testID}-window-cover`} />}
        <MapLayersMini palette={palette} testID={`${testID}-layers`} belowZoom={zoomControls} />
        {/* (T2104) the charts' small icon stands under the open Key, which can reach it; the menu and a chart's bar stand over all */}
        {!chart.active && chartMenu}
        {framed && name !== "" && (
          <MapNameChip name={name} palette={palette} testID={`${testID}-name`} onBox={onName} room={layersRoom(zoomControls)}>
            {keyPlace === "inline" && hasKey && keyEl}
          </MapNameChip>
        )}
        {chart.active && chartMenu}
        {/* (T1536 A, owner 2026-12-11) the access marks' key is ON the map, behind the Key button (the one key pattern), never a strip
            under it. (T1354 review) the brown line alone is a key too: a lake whose only marks may be private */}
        {keyPlace !== "inline" && hasKey && keyEl}
      </View>
      {failed && <ErrorState palette={palette} size="small" message={INFO_MAP_WORDS.mapFailed} testID={`${testID}-failed`} />}
    </View>
  );
}
