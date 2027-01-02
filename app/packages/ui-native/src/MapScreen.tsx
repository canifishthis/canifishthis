/**
 * The map, and the furniture that floats over it.
 *
 * The map is home: you arrive here and every other tab is a way back to one. This component
 * decides nothing about how water is coloured — it names a VIEW and per-layer MODES, and
 * @app/map resolves those through the generated style, so the phone and the desktop cannot
 * colour the same river differently.
 */
import { useCoachTarget } from "./CoachMarks";
import type { SectionKey } from "@app/core";
import { useContext, useState, type ReactNode } from "react";
import { View } from "react-native";
import { LAB_ON, MAP_GEOMETRY, Map, type Camera, type MapProps, type TileEndpoints } from "@app/map";
import { DeveloperModal } from "./DeveloperModal";
import { useHeldStep } from "./heldMap";
import { PausedMap } from "./PausedMap";
import { MapTopContext } from "./shell/mapRoom";
import { ModalBack } from "./ModalBack";
import type { MenuInfo } from "./menu/MenuHost";
import { mapError, useBackLayer, useWindowClass, type MyLocation } from "@app/ui";
import { openLink } from "./openLink";
import { MapRail, zoomButtonsShown } from "./MapRail";
import type { Palette } from "./theme";


export function MapScreen({ at, palette, theme, view, modes, groups, hide, show, camera,
                            onLayers, onLongPress, onPressFeature, onPressStart, onPressObstacle, onPressNotFishing, onPressGauge, onMoved, onMapPoint,
                            highlight, inSeason, marker, pins, status, standing, temps, known, conditions, lakes, stocked, charts, salmon, method, issue, halves, closedParts, parked, runs, gauges, onVisible, onDepthFine, onClosedLand, closedLandBand, onError,
                            fit, basemap, onImageryError, corridors, stretch, litLine, info, lockTo, creditsWindow, water, waterLine, selection, focus, near, marks, onPressMark, spots,
                            insetTop = 0, insetBottom = 0, creditsBottom = 0, insetLeft = 0, onRegion, corner, cornerButton, railBelow, me = null, developer, onDrawn, lookKey, onLookDrawn, compact = false }: {
  at: TileEndpoints; palette: Palette; theme: string; view: string;
  /** (T1537) a small map (the water page's Map view): while the map is held it says only "paused" (`PausedMap` `compact`) */
  compact?: boolean;
  groups?: Record<string, boolean>;
  /** Layers this view does not draw — see `hiddenLayers`. Not a user toggle. */
  hide?: readonly string[];
  /** Layers only this view draws — see `shownLayers`. Absent: none of them. */
  show?: readonly string[];
  modes?: Record<string, string>;
  onPressFeature?: (layerId: string, featureId: SectionKey,
                    lat?: number, lon?: number) => void;
  /** (T716) The section under a tap as the finger lifts, before `onPressFeature` — see MapProps.onPressStart. */
  onPressStart?: MapProps["onPressStart"];
  /** (T173) A tapped fish obstacle mark — see MapProps.onPressObstacle. */
  onPressObstacle?: MapProps["onPressObstacle"];
  /** (T1194) A tapped gauge dot — see MapProps.onPressGauge (the Conditions tab only). */
  onPressGauge?: MapProps["onPressGauge"];
  /** (T292) A tap on a sewage lagoon / tailings pond / dump — see MapProps.onPressNotFishing. */
  onPressNotFishing?: MapProps["onPressNotFishing"];
  onMoved?: (at: Camera) => void;
  /** A raw tapped coordinate — for picking a PLACE rather than a feature. */
  onMapPoint?: (lat: number, lon: number) => void;
  /** Feature ids to draw as selected. */
  highlight?: readonly SectionKey[];
  /** (T518) the sections an in-season change covers, outlined (MapProps.inSeason). */
  inSeason?: readonly SectionKey[];
  /** The rest of the selected part's water (P15) — see MapProps.water. */
  water?: MapProps["water"];
  /** (T151) How `highlight` is marked — see MapProps.selection. */
  selection?: MapProps["selection"];
  /** (T459) a water's Map view: every other water grey, `near` kept — see MapProps.focus / near */
  focus?: boolean;
  near?: MapProps["near"];
  /** (T175) The water's own line at every zoom — see MapProps.waterLine. */
  waterLine?: MapProps["waterLine"];
  /** A water's boundary marks (P15) — see MapProps.marks. */
  marks?: MapProps["marks"];
  onPressMark?: MapProps["onPressMark"];
  /** The day's status, on a proven pair only — see MapProps.status. */
  status?: MapProps["status"];
  /** The Conditions standings, labelled per tile, on a proven pair only — see MapProps.standing. */
  standing?: MapProps["standing"];
  /** (T2151) The rivers' own water temperature, on a proven pair only: see MapProps.temps. */
  temps?: MapProps["temps"];
  /** (T2198) the Conditions map: its rivers' own gauges and unknown clarity, and what stands over them (MapProps.known, conditions) */
  known?: MapProps["known"];
  conditions?: MapProps["conditions"];
  /** The lake modes' values (Stocked, Depth), labelled per tile, on a proven pair only — see MapProps.lakes. */
  lakes?: MapProps["lakes"];
  /** (T200) the stocked lakes' badges, see MapProps.stocked */
  stocked?: MapProps["stocked"];
  /** (T2125) the lakes with a depth chart, see MapProps.charts */
  charts?: MapProps["charts"];
  /** (T211) The Salmon colouring's chains and day, labelled per tile, on a proven pair only — see MapProps.salmon. */
  salmon?: MapProps["salmon"];
  /** (T199) The run timing's facts, species slot and month, while the Run timing mode is drawn — see MapProps.runs. */
  runs?: MapProps["runs"];
  /** (T213) The Bait & fly colouring's profiles and day, labelled per tile, on a proven pair only — see MapProps.method. */
  method?: MapProps["method"];
  /** (T759 prototype) the issue look's sections */
  issue?: MapProps["issue"];
  /** (T1029 Q6) the rule book's one-half closures (the Standard map) */
  halves?: MapProps["halves"];
  /** (T1801) the closed parts of lakes (the Standard map) */
  closedParts?: MapProps["closedParts"];
  /** (T2149) the colourings this map's look does not draw, whose labels a phone keeps for the way back */
  parked?: MapProps["parked"];
  /** Gauge points as GeoJSON. Only the Conditions view draws them. */
  gauges?: string;
  onVisible?: (sections: readonly SectionKey[]) => void;
  /** (T1296) whether the map draws a very shallow lake's bands on screen (`MapProps.onDepthFine`) */
  onDepthFine?: MapProps["onDepthFine"];
  /** (T2211) whether the map draws land of "No entry or no fishing" on screen (`MapProps.onClosedLand`) */
  onClosedLand?: MapProps["onClosedLand"]; closedLandBand?: MapProps["closedLandBand"];
  /** A point to mark — where the user tapped. */
  marker?: { lat: number; lon: number } | null;
  camera: Camera;
  onLayers?: () => void;
  /** A long press on the map, where (owner 2026-10-21: drops a provisional spot) — see MapProps.onLongPress. */
  onLongPress?: MapProps["onLongPress"];
  /** (T213) The Map tab's day strip, in the corner the horizons use on Conditions (`MapDayStrip`). */
  corner?: ReactNode;
  /** (T1464) the screen's own 44 px button stands at the map's right foot (the water Map view's ⤢): the credit words end before it (MapProps.cornerButton) */
  cornerButton?: boolean;
  /** (T1564) a button that stands in the rail's column under its last card (the water Map view's satellite download) */
  railBelow?: ReactNode;
  onError?: (e: Error) => void;
  /** Send the camera to a chosen water — see MapProps.fit. */
  fit?: MapProps["fit"];
  /** Drawn ground or satellite — the Layers sheet's Basemap choice. */
  basemap?: MapProps["basemap"];
  /** (T1411) a phone's saved satellite corridors — see MapProps.corridors. */
  corridors?: MapProps["corridors"];
  /** (T1411) the stretch of a river being chosen to save, its rings dragged on the map — see MapProps.stretch. */
  stretch?: MapProps["stretch"];
  /** (T1545) an unnamed reach's own line, a phone's only — see MapProps.litLine. */
  litLine?: MapProps["litLine"];
  /** (T1506) the Facts window's marks and lock on the browse map (`shell/factsWindow.ts`) */
  info?: MapProps["info"]; lockTo?: MapProps["lockTo"]; creditsWindow?: boolean;
  /** An imagery tile failed (satellite is online-only) — see MapProps.onImageryError. */
  onImageryError?: MapProps["onImageryError"];
  /** (T48) Marked points with their own colour — a searched town's pin, in the town's colour. See MapProps.pins. */
  pins?: MapProps["pins"];
  /** (T131) The reader's saved spots, each a mark that opens its spot — see MapProps.spots (the Shell's `spotLayer`). */
  spots?: MapProps["spots"];
  /**
   * (T48) The bottom edge of the app's bar over the map (the search field), in px: the corner's chips, the rail and the
   * web map's own controls start under it. 0: no bar.
   */
  insetTop?: number;
  /** (T275) the foot block over the map, px: the credits and scale sit above it (MapProps.insetBottom). */
  insetBottom?: number;
  /** (T1532) the part of the foot under its floating line, px: the credits row stands above it (MapProps.creditsBottom) */
  creditsBottom?: number;
  /** (T856) the desktop's see-through nav rail floats over the map's left edge: the corner starts clear of it, px */
  insetLeft?: number;
  /** (T303) My location (the rail's button, the dot): `useMyLocation`'s state, absent where the platform has none. */
  me?: MyLocation | null;
  /** (T476) the Developer card's facts (the Shell's menu info and the release in use); drawn only where `LAB_ON` (never production) */
  developer?: { info: MenuInfo; release: string | null } | undefined;
  /** (T508) The map drawn whole — see MapProps.onDrawn (a held pane's map: `paneReveal` `usePaneMap`). */
  onDrawn?: MapProps["onDrawn"];
  /** (T566) the colouring asked of the map, said back once drawn — see MapProps.lookKey */
  lookKey?: MapProps["lookKey"];
  onLookDrawn?: MapProps["onLookDrawn"];
  /** (T186) The region under the centre, each settle — see MapProps.onRegion (the web prefetch's). */
  onRegion?: MapProps["onRegion"];
}) {
  // (T257) the first-run tour's "tap a water" points at the middle of this map
  const coachTarget = useCoachTarget("map");
  // (T420, T476) a development or staging build's Developer card: the map says the long press, this screen owns the card and its back
  const [devOpen, setDevOpen] = useState(false);
  // (T1464) the corner's measured height (one day chip, two rows, or nothing on Conditions and Runs): the map's scale stands under it
  const [cornerHeight, setCornerHeight] = useState<number | undefined>(undefined);
  const [rail, setRail] = useState<MapProps["rail"]>(null);   // (T2120) the buttons' box, for the marks' labels
  // (T1532) the browse map says it to the shell too: the credits' ceiling is under it
  const tellTop = useContext(MapTopContext);
  // (T1212) the web map's + / −: wide windows only; a phone pinches and double-taps (the phone app's map draws none at all)
  const zoomButtons = zoomButtonsShown(useWindowClass());   // (T1630) the window's: a desktop's water map pane is narrower than its class
  // (T1386) the owner's Mapbox switch: the paused card where the map would be
  const held = useHeldStep();
  return (
    <View ref={coachTarget} collapsable={false} style={{ flex: 1, backgroundColor: palette.tint }}>
      {held ? <PausedMap palette={palette} step={held} compact={compact} /> : <Map at={at} theme={theme} me={me ? { on: me.on, fix: me.fix, following: me.following, centre: me.centre, centred: me.centred, zoom: me.zoom, onRelease: me.release } : null} view={view} modes={modes} groups={groups} hide={hide} show={show}
           initial={camera}
           onPressFeature={onPressFeature} onPressStart={onPressStart} onPressObstacle={onPressObstacle} onPressNotFishing={onPressNotFishing} onPressGauge={onPressGauge} onMoved={onMoved} onMapPoint={onMapPoint} onLongPress={onLongPress}
           highlight={highlight} inSeason={inSeason} pins={pins} spots={spots} insetTop={insetTop} cornerHeight={cornerHeight} rail={rail} cornerButton={cornerButton} insetBottom={insetBottom} creditsBottom={creditsBottom} insetLeft={insetLeft}
           zoomButtons={zoomButtons} onOpenLink={openLink} useBackLayer={useBackLayer} modalBack={ModalBack} water={water} waterLine={waterLine} selection={selection} focus={focus} near={near} marks={marks} onPressMark={onPressMark} marker={marker} status={status} standing={standing} temps={temps} known={known} conditions={conditions} lakes={lakes} stocked={stocked} charts={charts} salmon={salmon} method={method} issue={issue} halves={halves} closedParts={closedParts} parked={parked} runs={runs}
           gauges={gauges}
           onVisible={onVisible} onDepthFine={onDepthFine} onClosedLand={onClosedLand} closedLandBand={closedLandBand} onError={onError ?? mapError} fit={fit} basemap={basemap} onImageryError={onImageryError} corridors={corridors} stretch={stretch} litLine={litLine}
           info={info} lockTo={lockTo} creditsWindow={creditsWindow} onRegion={onRegion} onDrawn={onDrawn} lookKey={lookKey} onLookDrawn={onLookDrawn} onOpenLab={LAB_ON && developer ? () => setDevOpen(true) : undefined} />}
      {LAB_ON && developer && (
        <DeveloperModal open={devOpen} theme={theme} palette={palette} info={developer.info} release={developer.release}
                        onClose={() => setDevOpen(false)} />
      )}

      {/*
        ZOOM, COMPASS AND SCALE ARE THE MAP'S OWN (see @app/map/controls.css). What is left
        here is the chrome that is genuinely ours: the forecast horizons and the layers —
        neither of which MapLibre has an opinion about.

        (T1189) The horizons' top-left corner now holds only what a tab puts there (`corner`): on Conditions the day is picked on the
        foot's tiles (`ForecastRow`), the Map tab's day lives in the same corner (`MapDayStrip`).
      */}
      {/*
        THE TOP-LEFT CORNER, under the app's bar (T48: the search field across the top). The hamburger that sat here moved
        to the bottom bar's More tab, and search's way-back pill went with the eye: search opens over this same map now.
        NO satellite button here either: the choice is the Layers sheet's Basemap — two controls for one setting is one
        too many.
      */}
      <View testID="map-corner" style={{ position: "absolute", top: insetTop + MAP_GEOMETRY.cornerTop, left: 14 + insetLeft, right: 72, flexDirection: "column",
                                          gap: MAP_GEOMETRY.cornerGap, alignItems: "flex-start" }} pointerEvents="box-none"
            onLayout={(e) => { const h = Math.round(e.nativeEvent.layout.height); setCornerHeight(h); tellTop?.("corner", h); }}>
      {/* (T213) the Map tab's day, the same strip in the same corner (`MapDayStrip`) */}
      {creditsWindow ? null : corner}
      </View>

      {/*
        THE RAIL (owner 2026-10-21): Layers moved here from a bottom-left pill — the map's own buttons in one stack on the
        right, under MapLibre's zoom stack (`MapRail`). Layers alone since T48: Spots is a bottom-bar tab again.
      */}
      {/* (T1537) a held map has no Layers or locate to press */}
      {!held && !creditsWindow && <MapRail palette={palette} me={me} onLayers={onLayers} top={insetTop} below={railBelow} onBox={setRail} />}
    </View>
  );
}
