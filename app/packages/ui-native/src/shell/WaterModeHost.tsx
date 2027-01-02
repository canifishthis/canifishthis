/**
 * ONE WATER SCREEN (water mode): the view the frame has in front — Rules, Conditions, Info or the water's Map — for the
 * water (or, T53, the unnamed reach) the route holds (T62 3.4: out of the Shell, unchanged). Every move it makes is a
 * route action or the one opener's.
 */
import { useContext, useMemo, useRef, useState, type ComponentProps, type MutableRefObject, type ReactNode } from "react";
import { groundGroups, now as clockNow, regsLapsedMap } from "@app/core";
import type { ItemId, StationId, WaterSource } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { crossAction, exitAction, mapPointTap, partAction, showRegsActions, tabView, useConditionsFit, useFrameViewQuiet, useRegsStoreQuiet,
         openWater, waterFrame, type MapRail, mapError, type RegsStart, useOtherNames, useSameNameLine, useWaterGone } from "@app/ui";
import { OtherNamesContext } from "../otherNamesContext";
import { WaterWhereContext } from "../waterWhere";
import type { Camera, MapSpots, TileEndpoints } from "@app/map";
import type { DeskFacts } from "../WaterViews";
import type { GoTo } from "../info/BigMap";
import { useInert } from "../inert";
import type { WaterScreen as WaterScreenType } from "../WaterScreen";
import { TabLoading, WaterPageLoading, WaterPartLoading } from "../WaterPageLoading";
import type { FishImages } from "../regs/types";
import type { Palette } from "../theme";
import { LostMarksBar } from "./LostMarksBar";
import { RulesLapsedBar } from "./RulesLapsedBar";
import { WaterGone } from "./WaterGone";
import type { ShellNav } from "./useShellNav";
import type { MapColouring } from "./useMapColouring";
import { part } from "../part";
import { WaterViewsContext, type WaterViews } from "../ViewSwipe";
import { View, type ViewInstance } from "react-native";
import { LAYOUT_BREAKPOINTS, LayoutWidthContext, PaneShownContext, WindowWidthContext } from "@app/ui";
import { WaterPlaceShownContext } from "../water/waterPlace";
import { usePaneFlow, type PaneFlow } from "./usePaneFlow";
import { DESK_SPLIT, deskCardWidth, deskSplitShape, type DeskSplitShape } from "./deskSplit";

import { DESK_SPLIT_ON } from "./deskSplitOn";
/** (T1630) the split where it is drawn (`deskSplitOn.d.ts`), else none */
const DESK_SPLIT_HERE = DESK_SPLIT_ON ? DESK_SPLIT : null;

// (T282) loaded later on the web (`part`): not on the first screen's path
const WaterConditions = part(() => import("../later").then((m) => m.WaterConditions), undefined,
                             (p) => <WaterPartLoading {...p} face="conditions" />);
const WaterInfo = part(() => import("../later").then((m) => m.WaterInfo), undefined, (p) => <WaterPartLoading {...p} face="info" />);
const WaterMap = part(() => import("../later").then((m) => m.WaterMap), undefined, (p) => <WaterPartLoading {...p} face="regulations" />);
// (T1630) the desk split's map pane
const BareMap = part(() => import("../later").then((m) => m.WaterMapBare), undefined, TabLoading);
const WaterMapView = part(() => import("../later").then((m) => m.WaterMapView));
/**
 * (T910, owner 2026-11-19 "build all 3 on webapp") THE REGULATIONS PAGE, loaded later on the web too: its code (the page,
 * the Keep / Gear / Licence / Methods tabs, the Salmon card: ~150 KiB of the first script) is in the later chunk. Until it
 * is in, the page's own loading face (`WaterPageLoading`, the one it draws while its water's sheet comes) — never an empty
 * box. Asked at once by a start on a water's page (apps/mobile startLink.web: `preloadParts`), when first drawn, or once
 * the browser is idle after the first screen; a phone has it at once (one bundle).
 */
const WaterScreen = part<React.ComponentProps<typeof WaterScreenType>>(() => import("../later").then((m) => m.WaterScreen), undefined,
                                                                       (p) => <WaterPageLoading palette={p.palette} trouble={p.trouble} failed={p.failed} />);

/**
 * (T1211 review) A WATER'S OWN MAP VIEW DRAWS EVERY CLASS. A class shown alone on the main map (the key's isolate, T377)
 * is a way of looking at the browse map, with the chip that says so; a water's Map view has no chip, and greying the
 * water you opened (a closed water drawn grey because "Its own rules" was isolated) would misstate its rules. So the
 * day's status goes in whole, and (T1746) so does the salmon: `only` is never passed.
 */
export function waterMapStatus<S extends { only?: unknown }>(s: S | null): S | null {
  return s && { ...s, only: null };
}

function WaterBody({ frame, nav, col, source, palette, loader, tiles, theme, feed, rail, spotLayer, camera,
                                waterCamera, fishImages, mapDay, onDay, onShowBox, start, onStarted, onLayers, onMapDrawn, bare = false, partsAsked = 0, deskFacts, flow = null }: {
  frame: NonNullable<ReturnType<typeof waterFrame>>; nav: ShellNav; col: MapColouring; source: WaterSource;
  palette: Palette; loader: ReleaseLoader | null; tiles: TileEndpoints; theme: string;
  feed?: import("@app/data").GaugeFeed; rail: MapRail; spotLayer: MapSpots | undefined;
  camera: MutableRefObject<Camera>;
  /**
   * The water's map view (P15, `WaterMapView`) has its own camera, so leaving water mode puts the browse map back where
   * the reader left it (APP-PREP §0 rule 1).
   */
  waterCamera: MutableRefObject<Camera | null>;
  fishImages?: FishImages;
  mapDay: Date | null; onDay: (d: Date | null) => void;
  /** (T1297) frame the browse map on a water's box and leave the water for its Info tab (the Shell's `landOnBox`, the app's one way) */
  onShowBox: (box: readonly [number, number, number, number]) => void;
  /** (T1378) the water map's Layers button: the Shell's sheet, the water's kind (the ground rows alone, T1825; the water map draws the app's one ground) */
  onLayers: () => void;
  /** (T1746) the web: this map's first report (it is painted), so the closures' files may be read (`settled`); absent once settled, and on a phone */
  onMapDrawn?: (from?: "tap") => void;
  start: RegsStart | null; onStarted: (spent: RegsStart) => void;
  /** (T1630) the Map view without its frame (no header, no name row): the map pane beside the card */
  bare?: boolean;
  /** (T1687) the desk split: how many times the card's line asked for the list of parts (0: never) */
  partsAsked?: number;
  /** (T2105) the desk split's Facts: the facts alone, or their map alone */
  deskFacts?: DeskFacts;
  /** (T2196) the desk split's map pane beside Conditions: the flow in place of the rules (`usePaneFlow`) */
  flow?: PaneFlow | null;
}) {
  const { go, back, opener } = nav;
  const item: ItemId | null = nav.item;
  const { credits, mm, mapStatus, salmonFeed, halvesFeed, closedPartsFeed } = col;
  // (T1825) this map's Layers sheet is the ground alone, so nothing a switch turned on for the big map is drawn on it
  const ownGroups = useMemo(() => groundGroups(mm.activeGroups), [mm.activeGroups]);
  // (T2100) the tab this water was opened from: what the Map's big button opens
  const askView = tabView(nav.route.mode === "water" ? nav.route.from.tab : "map");
  // beside Conditions the map is the flow's: another river opened from it opens on its Conditions too
  const otherView = flow ? "conditions" as const : undefined;
  const lapsed = regsLapsedMap(loader?.manifest?.regulations?.valid_until, clockNow());
  // (T1425 pick B, owner 2026-12-08) where the water's name is shared, the line under it on every view ("Cariboo · near 100 Mile
  // House"); null: a name no other water has, or not read yet (nothing drawn)
  const where = useSameNameLine(source, item).value ?? null;
  // (T1923) "Also called Jones Lake" beside the name on every view
  const names = useOtherNames(source, item);
  return <WaterWhereContext.Provider value={where}><OtherNamesContext.Provider value={names}>{frame.view === "conditions"
    // THE ONE CONDITIONS PANEL OF A SECTION, from either map (a frame with no item is an unnamed reach).
    ? <WaterConditions source={source} item={item} tapSid={frame.tapSid} palette={palette} loader={loader}
                       // (T369 D1) the frame's part: the reach shown is the frame's (`frameView.ts`)
                       part={frame.part}
                       tiles={tiles} theme={theme}
                       // (T728, owner 2026-11-14) a Flow / Level pick in the card is the card's: it never sets the map's Show.
                       // (T728, owner 2026-11-16 "fix anything that doesnt seem desirable"; 2026-11-10 "Flow leads, Level
                       // auxiliary") and the map's Show never sets the card's: it OPENS on Flow, whatever the map shows. A
                       // water whose station reads only level: the card says Flow is not measured and offers Level (as before
                       // for a map on Flow)
                       opening="discharge"
                       from={frame.at}
                       // (T1516) a link's gauge: the card's picker opens on it when the water lists it
                       gauge={frame.gauge}
                       // (T1851) the gauge of a river that may not speak for this part: the river, where that gauge stands
                       onGauge={(station) => void opener.gauge(station)}
                       onGaugePage={(station) => go({ type: "openGauge", station, over: true })}
                       feed={feed}
                       credits={credits}
                       // (T582) the regulations day: Conditions names its own day and links to this one
                       regsDay={mapDay} />
    // (T1189) THE WATER'S INFO: its runs, for the section the card is about (an unnamed reach has it too)
    : frame.view === "info"
      ? <WaterInfo source={source} item={item} tapSid={frame.tapSid} part={frame.part} from={frame.at} palette={palette} theme={theme} desk={deskFacts}
                   loader={loader} runs={col.runs} offered={col.runsOffered} stocking={col.stocking} depthCharts={col.depthCharts} fishImages={fishImages}
                   lakes={{ file: col.depthSegment.file, again: col.depthSegment.again, facts: col.lakeFeed?.facts ?? null }}
                   // (T1297) the pinned depth map of a charted lake: the main map's own tiles, ground and lake feed
                   tiles={tiles} basemap={mm.basemap} lakeFeed={col.lakeFeed}
                   onView={(view) => go({ type: "view", view })}
                   // (T1297) "Show on map": the Shell frames the (kept) browse map on the box, Depth chosen on the Info tab (its own state,
                   // never the saved Layers choice)
                   onShowOnMap={(box) => { col.chooseInfo("depth"); onShowBox(box); }} />
    // the water Map: a named water's, or (T1545) an unnamed reach's, of its one section (`frameViews`, `reachMap.ts`)
    : frame.view === "map"
      ? <MapFrame bare={bare} source={source} item={item} tapSid={frame.tapSid} loader={loader} palette={palette}>
          {/* (T1652) the old book's colours are drawn here too: the browse map's ended-rules bar, a row over this map */}
          {mapStatus && lapsed && !flow && <RulesLapsedBar vm={lapsed} palette={palette} row />}
          {/* (T1820) a water's own map draws DFO's closures (T1746), never the gear marks */}
          <LostMarksBar notices={flow ? [] : col.standing.map.filter((n) => n.id === "dfo")} onClose={col.standing.close} palette={palette} row />
          {/* P15: the parts, lit and framed from the release; ▼ / ▲, marks, the mouth's exit */}
          <WaterMapView loader={loader} day={mapDay} item={item} part={frame.part} tapSid={frame.tapSid} at={frame.at} whole={frame.whole} palette={palette} flow={flow}
                        // (T1140) opened from a head's "Other parts have different rules": the list open
                        listOpen={partsAsked || (frame.parts ?? false)}
                        map={{ at: tiles, theme, camera: waterCamera.current ?? camera.current,
                               basemap: mm.basemap, status: waterMapStatus(mapStatus),
                               // (T1746) what closes a line on the Rules map over the book's day closes it here too: DFO's finfish closures
                               // (read from the salmon, T796) and the book's one-bank closures (T1029)
                               salmon: waterMapStatus(salmonFeed), halves: halvesFeed,
                               // (T1801) and the closed part of a lake, red on its own closed days
                               closedParts: closedPartsFeed,
                               // (T1378) the same switch the browse maps have: the rail's Layers button, and a failed imagery tile falls back
                               onRegion: onMapDrawn && ((_region, from) => onMapDrawn(from)), onLayers, onImageryError: col.imagery.tileFailed,
                               // (T1424) a water's own map shows its spots at any zoom (the browse maps: from zoom 9)
                               spots: spotLayer && { ...spotLayer, ownMap: true },
                               // (T1411) a phone's saved satellite corridors (none on the web)
                               corridors: col.corridors.draw,
                               // T145: a tap off every spot clears the selected spot's pin, here as on the browse maps
                               onMapPoint: mapPointTap(rail, null),
                               onMoved: (at) => { waterCamera.current = at; flow?.note(at); col.corridors.noteCamera("water", at); },
                               view: "plain",
                               // (T1745) always the Game fish colours: a Salmon choice is the browse map's
                               modes: mm.waterModes, groups: ownGroups,
                               onError: mapError,
                               // (T2196) a gauge's dot or arrow opens its page over this one
                               ...(flow ? { onPressGauge: (station: string) => go({ type: "openGauge", station: station as StationId, over: true }) } : {}) }}
                        // (T58) through the opener: the receiving water's lake areas known, a late answer dropped
                        onOpenWater={(id, p) => void opener.flow(id, (g) => exitAction(id, p, g, otherView))}
                        askView={askView}
                        onShowRegs={(id, p) => { for (const a of item === null ? [{ type: "view", view: askView } as const] : showRegsActions(item, id, p, askView)) go(a); }}
                        // P15 follow-ups: a step is the frame's part (one water screen); ▲ / ▼ into the water this
                        // one goes on from or as opens it, Map in front (back returns here)
                        onPart={(id, p) => { if (item !== null) go(partAction(item, id, p)); }}
                        onCross={(id, p) => go(crossAction(id, p, otherView))}
                        // (T369 D7) ⤢ is the frame's: a route move, kept across views, back and a reload
                        onWhole={() => go({ type: "whole" })}
                        // another water opens on top (back returns here), at the point tapped (its "you are here")
                        onOtherSection={(sid, at) => opener.tap(sid, at, otherView ?? "regs", item)} />
        </MapFrame>
      : <WaterScreen source={source} item={item} palette={palette} fishImages={fishImages}
                     // T01: what the Regulations page reads — the release, the ONE day (the map's), the part tapped
                     // (T53: an unnamed reach, item null, is answered by the tapped section itself)
                     loader={loader} day={mapDay} onDay={onDay} section={frame.tapSid} at={frame.at}
                     part={frame.part} start={start} onStarted={onStarted}
                     // NO `feed`. The view quotes no number, so it reads no gauge data — the Conditions view, one
                     // swipe away, is where a water's numbers are.
                     // (T221, a try) the Keep tab's at-a-glance table, in the app (a screen mounted alone keeps the cards)
                     glance
                     // (T1152) on top of this water, as a flow into another one: Back returns here
                     onOpenWater={(id, p) => void opener.flow(id, (group) => openWater({ item: id, part: p, view: "regs", group }))}
                     onBack={back} />}</OtherNamesContext.Provider></WaterWhereContext.Provider>;
}

/**
 * (T1342) THE VIEW STRIP'S GAUGE FIT, read UNDER the water screen's boundary: a fault in the frame read (a part with no `part_geo`
 * row) ends this screen only, with its own line and Go back, never the app. The fit reaches the strip through a nested
 * `WaterViewsContext` (the Shell's own value, plus `conditionsFit`). The reads are the quiet ones (`useRegsStoreQuiet`,
 * `useFrameViewQuiet`): the same cached answers the views read, which report a failure once, not twice.
 */
export function ConditionsFitProvider({ frame, loader, source, children }: {
  frame: NonNullable<ReturnType<typeof waterFrame>>; loader: ReleaseLoader | null; source: WaterSource; children: ReactNode;
}) {
  const ctx = useContext(WaterViewsContext);
  const store = useRegsStoreQuiet(loader);
  const fv = useFrameViewQuiet(store.value ?? null, { item: frame.item, part: frame.part, tapSid: frame.tapSid, at: frame.at });
  const conditionsFit = useConditionsFit(source, loader ? fv.value?.section ?? null : null);
  return ctx ? <WaterViewsContext.Provider value={{ ...ctx, conditionsFit }}>{children}</WaterViewsContext.Provider> : <>{children}</>;
}

/** The water's Map in its frame, or (`bare`, the desk split's map pane) the map alone. */
function MapFrame({ bare, children, ...p }: ComponentProps<typeof WaterMap> & { bare: boolean }) {
  return bare ? <BareMap {...p}>{children}</BareMap> : <WaterMap {...p}>{children}</WaterMap>;
}

/**
 * (T1630) THE DESK SPLIT (owner 2026-12-18 "A: card column left, map beside"): from 1100 px wide (`DESK_FROM`) a named water's card is a column and its Map is the
 * pane beside it, always shown, so the card never takes the window as a phone page scaled up. The card keeps Rules,
 * Conditions and Facts; the Map tab is not drawn (the map is beside it). Each pane is laid out by its own width
 * (`LayoutWidthContext`); what belongs to the window (sheets, the header's ground) reads the window's (`WindowWidthContext`).
 * A link to the Map view shows the Rules beside the map. Swipes between views are off: a desktop has a mouse.
 * ONE TREE AT EVERY WIDTH: narrower than that (`split` null) the same card pane fills the window and only the map pane is
 * absent, so a window resized, zoomed or turned across it keeps the card's chosen gauge, its Level and what is open on it.
 */
function DeskSplit({ split, window, ctx, ...p }: ComponentProps<typeof WaterBody> & { window: number; split: DeskSplitShape | null; ctx: WaterViews }) {
  const placeShown = useContext(WaterPlaceShownContext), outer = useContext(WindowWidthContext);   // not split: as outside (set, it means "in a pane")
  // switched off, never absent: a view wraps its body in the swipe it is given, so an absent one would make the body again
  const noSwipe = useMemo(() => ctx.swipe && { ...ctx.swipe, enabled: false }, [ctx.swipe]);
  const noBodySwipe = useMemo(() => ctx.bodySwipe && { ...ctx.bodySwipe, enabled: false }, [ctx.bodySwipe]);
  // (T1687) "Other parts have different rules": the map is already beside the card, so a press opens its list
  // there and the card stays on the tab it is on; each press asks again, so a list the reader closed opens. The ask is spent when
  // the frame moves on (a step, a picked row, another water): the next part starts with its list shut; and when the window is no longer split. It counts from 2, so it is
  // never the link's own ask (`parts`, which counts as 1)
  const here = `${p.frame.item}:${p.frame.part ?? ""}:${p.frame.tapSid ?? ""}`;
  const [asked, setAsked] = useState<{ at: string | null; n: number }>({ at: null, n: 1 });
  if (asked.at !== null && (asked.at !== here || !split)) setAsked({ at: null, n: asked.n });
  const partsAsked = asked.at === here ? asked.n : 0;
  const cardView = split && p.frame.view === "map" ? "regs" : p.frame.view;
  // (T2105, owner 2026-12-28 "A: One Facts map") while Facts is open its map stands in the pane, over the rules map. Both stay, once made, for
  // this water: a change of tab shows the other and loads nothing again. A water whose Facts have no map keeps the rules map.
  const water = `${p.frame.item ?? p.frame.tapSid}`, factsOpen = !!split && cardView === "info";
  const [facts, setFacts] = useState<{ of: string | null; map: boolean; asked: number; charts: number; go: GoTo | null }>({ of: null, map: false, asked: 0, charts: 0, go: null });
  if (factsOpen && facts.of !== water) setFacts({ of: water, map: false, asked: 0, charts: 0, go: null });
  const factsSide = useMemo((): { facts: DeskFacts; map: DeskFacts } => ({
    facts: { side: "facts", onAgain: () => setFacts((f) => ({ ...f, asked: f.asked + 1 })), onCharts: () => setFacts((f) => ({ ...f, charts: f.charts + 1 })),
             onGo: (n) => setFacts((f) => ({ ...f, go: { n, tick: (f.go?.tick ?? 0) + 1 } })) },
    map: { side: "map", onMap: (map) => setFacts((f) => (f.map === map ? f : { ...f, map })), charts: facts.charts, go: facts.go } }), [facts.charts, facts.go]);
  const factsShown = factsOpen && facts.of === water && facts.map;
  const flow = usePaneFlow({ source: p.source, feed: p.feed, paired: p.col.vintage.ok === true, on: !!split && cardView === "conditions", epoch: p.col.epoch,
                             camera: p.waterCamera.current ?? p.camera.current });
  const rulesMap = useRef<ViewInstance>(null), factsMap = useRef<ViewInstance>(null);
  useInert(rulesMap, factsShown);
  useInert(factsMap, !factsShown);
  const card = split ? deskCardWidth(window, split) : window;
  const mapW = window - card;
  const cardCtx = !split ? ctx : { ...ctx, views: ctx.views.filter((v) => v !== "map"), on: cardView, swipe: noSwipe, bodySwipe: noBodySwipe,
                    ...(ctx.onParts ? { onParts: () => setAsked((a) => ({ at: here, n: a.n + 1 })) } : {}) };
  const mapCtx = { ...ctx, swipe: null, bodySwipe: null };
  const cardPane = (
    <View key="card" testID={split ? "desk-card" : undefined}
          style={split ? { width: card, borderColor: p.palette.line, [split === "right" ? "borderLeftWidth" : "borderRightWidth"]: 1 } : { flex: 1 }}>
      <LayoutWidthContext.Provider value={card}>
        <WaterViewsContext.Provider value={cardCtx}><WaterPlaceShownContext.Provider value={split ? false : placeShown}>
          <WaterBody {...p} frame={{ ...p.frame, view: cardView }} deskFacts={split ? factsSide.facts : undefined} />
        </WaterPlaceShownContext.Provider></WaterViewsContext.Provider>
      </LayoutWidthContext.Provider>
    </View>
  );
  // the map pane draws the phone's water map (canvas and its bar of ▼ / ▲ and parts), whatever its width: it is one map, not a split of its own
  const mapPane = split && (
    <View key="map" testID="desk-map" style={{ width: mapW }}>
      <WaterViewsContext.Provider value={mapCtx}>
        <View ref={rulesMap} aria-hidden={factsShown} style={{ flex: 1 }}>
          <LayoutWidthContext.Provider value={Math.min(mapW, LAYOUT_BREAKPOINTS.tablet - 1)}>
            <PaneShownContext.Provider value={!factsShown}>
              <WaterBody {...p} frame={{ ...p.frame, view: "map" }} bare partsAsked={partsAsked} flow={flow} />
            </PaneShownContext.Provider>
          </LayoutWidthContext.Provider>
        </View>
        {facts.of === water && (
          <View ref={factsMap} aria-hidden={!factsShown} pointerEvents={factsShown ? "auto" : "none"}
                style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: factsShown ? 1 : 0 }}>
            <LayoutWidthContext.Provider value={mapW}>
              <PaneShownContext.Provider value={factsShown}>
                <WaterBody key={`${water}:${facts.asked}`} {...p} frame={{ ...p.frame, view: "info" }} deskFacts={factsSide.map} />
              </PaneShownContext.Provider>
            </LayoutWidthContext.Provider>
          </View>
        )}
      </WaterViewsContext.Provider>
    </View>
  );
  return (
    <WindowWidthContext.Provider value={split ? window : outer}>
      <View style={{ flex: 1, flexDirection: "row" }}>{split === "right" ? [mapPane, cardPane] : [cardPane, mapPane]}</View>
    </WindowWidthContext.Provider>
  );
}

/** The water screen: the view in front, under the fit's provider; in a browser, in the desk split's tree. */
export function WaterModeHost({ dataWaiting, ...p }: ComponentProps<typeof WaterBody> & {
  /** (T2096) a phone's: newer data waits to be put in use (core `newDataWaiting`) */
  dataWaiting: boolean;
}) {
  // (T2096) a water the app does not have: one page in place of every view of it. The map first, so the water is left whatever it was opened from
  const gone = useWaterGone(p.source, p.frame.item);
  const { go, toTab } = p.nav;
  const toMap = () => { go({ type: "close" }); toTab("map"); };
  if (gone) return <WaterGone palette={p.palette} waiting={dataWaiting} onMap={toMap} onSearch={() => { toMap(); go({ type: "search", open: true }); }} />;
  return <ConditionsFitProvider frame={p.frame} loader={p.loader} source={p.source}><WaterSplitOrBody {...p} /></ConditionsFitProvider>;
}

function WaterSplitOrBody(p: ComponentProps<typeof WaterBody>) {
  const ctx = useContext(WaterViewsContext);
  const window = useContext(LayoutWidthContext);
  const split = deskSplitShape(window ?? 0, ctx?.views ?? [], DESK_SPLIT_HERE);
  return DESK_SPLIT_HERE && ctx && window ? <DeskSplit {...p} ctx={ctx} window={window} split={split} /> : <WaterBody {...p} />;
}
