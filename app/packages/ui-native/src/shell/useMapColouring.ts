/**
 * WHAT EVERY MAP IS COLOURED BY: the layers choice, the tiles/data pair, the day's status, the lake values, the
 * Conditions colouring and its horizon — decided in `@app/ui` hooks and only gathered here for the Shell (T62 3.4).
 */
import { useConditionsLookState } from "./conditionsLook";
import { chooseLayer, DFO_GAP_WORDS, dfoGapMap, dfoGapOfMap, RUN_WORDS, now as clockNow, chooseShow, groundOnly, IMAGERY, OBSTACLE_Z, PRIVATE_LAND_Z, RIVER_PLACE_Z, CHARTS_NEAR_Z, STOCKED_ALL_Z, STOCKED_NEAR_Z, layersVM, mapHorizon, wantsLakeFacts, withImageryCredit, type Horizon, type InfoSegment, type SalmonMapStatus,
         type MapCover, type SectionKey, type WaterStatus } from "@app/core";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { tilesHandles, type GaugeFeed, type RunTimingSource, type DepthChartSource, type WaterSource, type SectionId } from "@app/data";
import { useBcToday, useMapModes, useLayerChoice, type BrowseTab, type FlowParam, type LayerStore, type ViewCover } from "@app/ui";
import { viewBasinAsk, useForecastRow, type ForecastRowState, useViewBasin, useConditionsColour, useTemperatureColour, useGaugeGeoJSON, useBigChanges, useGaugeTemps, useLakeColour, lakeFileState, releaseHasDepthTint, lakeModesReady, lakeValuesCarried, usePairing,
         useStatusRead, statusFeed, useHorizon, useStandingNotices, flowHorizon, useImageryReach,
         useBookHalves, useClosedParts, useFinfishCue, useIssueColour, useMethodColour, useRegsLayer, useRunTiming, useSalmonColour, useStockedInView, useStockedMap, useChartMap, useStocking, useDepthCharts, useSalmonHead, type PairingInput, type RegsLayer, type RunSpeciesStore,
         type StatusSource } from "@app/ui";
import { useMapGuard, type Camera, type TileEndpoints } from "@app/map";
import { FIELD_HANDOVER_Z, imageryTiles } from "@app/map/colours";
import { NONE_PARKED, PARKED } from "./parked";
import { connectivity } from "../connectivity";
import { imageryProbe } from "../imageryProbe";
import { usePrewarmRuns } from "./prewarm";
import type { CorridorMap } from "@app/core/corridors";
import { SPOTS_HERE } from "../spotParts";
import { HAS_CORRIDORS, useCorridors, useCorridorsSaved } from "../corridors/useCorridors";

/** Where the map starts the FIRST time. After that the camera is whatever the user left. */
// z10, above the field's handover: the app opens on rivers you can tap on the Conditions map too
export const HOME: Camera = { lon: -121.85, lat: 49.15, zoom: 10 };

/**
 * WHERE THE FIELD HANDS OVER TO THE RIVERS: the style's one number (`FIELD_HANDOVER_Z`, the basin layer's maxzoom),
 * read, never typed here (T130, owner 2026-10-22: "should be able to zoom out quite a bit more first").
 *
 * Below it the Conditions map is catchments and NOTHING IS TAPPABLE: a tap would open a
 * reach sheet for a shape the size of a valley, answering a question nobody asked. Above it
 * the rivers are back and they are what you tap.
 */
/** What this surface's Layers sheets leave out, by file: the web has no spots (T1607 item 3) and keeps no map offline (T1707). */
const SURFACE = { ...(SPOTS_HERE ? {} : { spots: false as const }), ...(HAS_CORRIDORS ? {} : { offline: false as const }) };

export const HANDOVER_Z = FIELD_HANDOVER_Z;
/** (T1934) nothing over the map */
const BARE: ViewCover = { top: 0, bottom: 0, width: 0, height: 0 };
/** what stands over the map, as a fit keeps clear of it: the lake is then on the part of the map that is seen */
export const overMap = (c: ViewCover): MapCover | undefined =>
  c.height > c.top + c.bottom ? { top: c.top, sheet: c.bottom / (c.height - c.top) } : undefined;

export function useMapColouring({ source, feed, status, pairing, tiles, layerStore, attribution, mapTab, mapDay,
                                  epoch, settled = true, gearSettled = settled, salmonOnDemand = false,
                                  runTiming = null, stocking: stockingSource = null, depthCharts: chartSource = null, runSpeciesStore = null, initialHorizon = 0, infoAsked = false, frontMap = "browse", searching = false, startsAt = HOME, cover = BARE }: {
  /** (T1852) Where the browse map starts (the address's place, a kept camera): read once, until the map first comes to rest. */
  startsAt?: Camera;
  /** (T1934) what stands over the browse map (`useViewBasin`) */
  cover?: ViewCover;
  /** (T369 D10) the Conditions horizon it opens on (the address's, a recreated activity's); Now when absent. */
  initialHorizon?: Horizon;
  source: WaterSource; feed?: GaugeFeed; status: StatusSource | null; pairing: PairingInput | null;
  tiles: TileEndpoints; layerStore?: LayerStore; attribution?: readonly string[];
  /** Which browse map's questions are asked (a water's map view asks the Map tab's). */
  mapTab: BrowseTab;
  /** The day the map's status colours answer for; null is today. */
  mapDay: Date | null;
  /** The sync state's epoch: a feed refresh re-asks the Conditions colouring. */
  epoch: number;
  /** (T182) False until the web's idle prefetch has started: the Salmon / Bait & fly files wait for it (a phone: true). */
  settled?: boolean;
  /** (T254) The bait & fly marks' file waits for this too (low-bandwidth mode: a quiet line); default `settled`. */
  gearSettled?: boolean;
  /** (T182, owner 2026-10-28) The web: the salmon file is read on the first press of Salmon, not up front (a phone: false). */
  salmonOnDemand?: boolean;
  /** (T199) The run-timing feed (its own stream, not the release): read the first time the Runs tab is opened. */
  runTiming?: RunTimingSource | null;
  /** (T200) The stocking feed: read the first time a Facts page or the Facts map is in front. */
  stocking?: import("./props").ShellProps["stocking"];
  /** (T1910) The depth charts' index: read the first time a Facts page is in front. */
  depthCharts?: DepthChartSource | null;
  /** (T1411) the map in front: a water's page over the browse map ("water"), else the browse map; each map's corridor
   *  scene is its own camera's (`useCorridors`) */
  frontMap?: CorridorMap;
  /** (T1733) Search is open: its rows wear the Map tab's status on every tab, so they ask for the salmon the Map tab asks for. */
  searching?: boolean;
  /** (T261) Where the Runs tab's species are kept between visits (`openRunSpeciesStore`). */
  runSpeciesStore?: RunSpeciesStore | null;
  /**
   * (T1189) a water card's Info view is in front: it asks the same run timing the Info map does (ONE hook, one load path), and
   * nothing reads it before either is asked.
   */
  infoAsked?: boolean;
}) {
  /**
   * The reaches the map currently has rendered — what the Conditions view asks the panel
   * about. Viewport-scoped because the whole table is far too big to hold for a question
   * about the few hundred reaches actually on screen.
   */
  const [visible, setVisible] = useState<readonly SectionId[]>([]);
  // Percentiles for what is on screen. Empty while the feed is unreachable, which paints
  // nothing rather than painting every reach as a drought.
  // STABLE IDENTITY MATTERS HERE. As an inline arrow this changed every render, so the
  // effect holding the map's `idle` listener tore itself down and re-registered constantly
  // — and `idle` fires once when movement settles, so the listener was frequently absent
  // at the only moment it had anything to hear. The map reported nothing, `visible` stayed
  // empty, and every reach painted as `missing`.
  const noteVisible = useCallback(
    // CONVERTED, NOT CAST. This was `ids as readonly SectionId[]`, which asserted a fact
    // rather than establishing one — and when the map began reporting stringified ids the
    // cast said nothing while every lookup missed. A section handle is an integer; make it
    // one here, at the single point where map ids become bundle keys.
    (ids: readonly SectionKey[]) =>
      setVisible(ids.map((i) => Number(i) as SectionId)), []);
  /*
   * HOW FAR AHEAD the Conditions map is painted and the panel answers — ONE state, two
   * controls (owner 2026-10-20): the map's corner chips and the panel header's both draw
   * `hz.chips` and call `hz.pick`. 0 is now, and is where it opens. NOT reset when the panel
   * closes (P16 did, because the map then had no control saying which horizon it painted;
   * it has one again, showing the same choice).
   */
  const hz = useHorizon(initialHorizon);
  // Which side of the handover zoom the camera is on — the one bit of the camera that is render state (see onMoved).
  const [zoomedOut, setZoomedOut] = useState(startsAt.zoom < HANDOVER_Z);
  // (T1825) and whether it is further out than private land is drawn from: the key says to zoom in
  const [landFar, setLandFar] = useState(startsAt.zoom < PRIVATE_LAND_Z);
  const [obstaclesFar, setObstaclesFar] = useState(startsAt.zoom < OBSTACLE_Z);   // (T2122)
  const [riverPlacesFar, setRiverPlacesFar] = useState(startsAt.zoom < RIVER_PLACE_Z);   // (T1796)
  // (T200) and whether the stocked lakes are drawn as numbers there: the key explains what is on the map
  const [stockedFar, setStockedFar] = useState(startsAt.zoom < STOCKED_NEAR_Z);
  // (T2125) and whether every stocked lake has its own badge, and whether the lakes with a chart are numbers
  const [stockedAll, setStockedAll] = useState(startsAt.zoom >= STOCKED_ALL_Z);
  const [chartsFar, setChartsFar] = useState(startsAt.zoom < CHARTS_NEAR_Z);
  /*
   * THE LAYERS CHOICE (owner 2026-10-21 late, layers menu B): one ground, ONE water colouring for every feature, the
   * Conditions map's ONE quantity (Show: Flow · Level · Temperature — owner 2026-10-22, never two on one ramp) and the
   * switches — the only layer state kept here. The quantity is held here, not in the map, because the panel a tap opens
   * has to be about the same thing the map is showing: its chart's own quantity control sets this same choice. What the map is handed is the registry's (`layersVM(...).effective`,
   * below): an unavailable choice falls back while the choice itself is kept.
   */
  const [layerChoice, setLayerChoice] = useLayerChoice(layerStore);
  /*
   * TILES AND DATA FROM ONE ATLAS, or nothing is coloured.
   *
   * A section is an integer handle into the atlas's table, and both artifacts carry it. A
   * mixed pair does not fail to match — it matches the WRONG SECTION, so every colour on
   * screen would be a real reading about a different river. That is the one outcome this
   * app may never produce, and it has happened once already: the tiles were rebuilt and
   * the data was left behind, and the map went quietly grey.
   *
   * COLOUR ONLY ON A PROVEN PAIR (P11, `usePairing`): `ok === true` colours. `false` is a mixed
   * pair, refused and SAID (the banner, `PairBanner`); `null` — not established yet, or no tile version
   * known — colours nothing and raises no alarm, which is not evidence of a mismatch.
   */
  const vintage = usePairing(pairing);
  const paired = vintage.ok === true;
  const mixedPair = vintage.ok === false;
  // checked, and no tile version to prove the pair with: nothing is coloured, and one quiet line says why
  const unproven = vintage.ok === null && vintage.unproven;
  /*
   * THE DAY'S STATUS, on the Map tab, from the release's paint (`useStatusRead`; checked against
   * the release's handles when decoded). Until it has loaded the water stays plain: "not asked" is
   * never drawn as "base".
   */
  const { index: statusIndex, waiting: statusWaiting } = useStatusRead(status);
  const statusOk = statusIndex !== null && paired;
  // THE LAKE MODES' VALUES (Stocked, Depth): the release's lake facts, labelled per tile by the same engine
  const today = useBcToday();   // (T551) B.C.'s today, rolling over at midnight: every "no day picked" below keeps up
  // (T1269, T1401) READ ONLY WHEN ASKED: a kept Stocked choice, or the Info map below. The Layers sheet lists no lake colouring now (Stocked moved off it), so opening the sheet asks for nothing.
  // (T1189 lane ii, T1288) AND THE INFO MAP OPEN: its picker has to know whether a Depth segment exists, and the release says so only by
  // carrying the file, so opening Info (the map, or a card's Info view: its depth block reads the same file) is the ask (the picker says "Checking" until the answer; nothing is read at start-up).
  // Depth is no kept choice any more, so a kept colouring never asks for the file on Depth's account.
  const lakeColour = useLakeColour({ source, paired, today, wanted: wantsLakeFacts(layerChoice, mapTab === "runs" || infoAsked) });
  const lakeFeed = lakeColour.feed;
  // PREPARED, NOT FED (owner 2026-10-21): a lake mode with no values in the release is greyed in Layers and drawn plain
  const lakeReady = useMemo(() => lakeModesReady(lakeFeed), [lakeFeed]);
  const lakeFile = lakeFileState(lakeColour.file);
  /** (T1189 lane ii) the Info picker's Depth segment: drawn from the release carrying depth tint data; else its file's state, said */
  const hasDepth = releaseHasDepthTint(lakeColour);
  /** (T1296) whether the map DRAWS a very shallow lake's bands on screen (`MapProps.onDepthFine`, asked only while the Info map
   *  is on Depth): the one source of the Depth key's shallow line, so it never says what the map does not show (tiles without
   *  `fine` draw no `depth_band_fine`, so no line) */
  const [depthFineDrawn, noteDepthFine] = useState(false);
  /*
   * (T1288, owner 2026-11-28: "Depth will only be on the info map") THE INFO MAP'S OWN PICK (Runs | Depth): memory for the session,
   * never the saved layer choice (`saveLayers`) and never read by the Rules or Conditions map. It starts on Runs at every launch.
   * Depth is drawn only while the release carries the tint (`hasDepth`): a pick that has no data to draw is Runs in the picker too.
   */
  const [infoPick, setInfoPick] = useState<InfoSegment>("runs");
  const infoDepth = hasDepth && infoPick === "depth";
  // (T200) the stocked fish: one read for the Facts tab and the Facts map; the Stocked segment is drawn only from a feed that lists lakes
  const stocking = useStocking({ source: stockingSource, wanted: mapTab === "runs" || infoAsked, epoch });
  const hasStocked = stocking.feed !== null && Object.keys(stocking.feed.lakes).length > 0;
  const infoStocked = hasStocked && infoPick === "stocked";
  const stocked = useStockedMap({ source, feed: stocking.feed, paired, today, on: infoStocked, lakes: lakeFeed });
  const stockedMarks = infoStocked && mapTab === "runs" ? stocked.marks : null;
  // (T2144) no stocked lake on the screen: the foot says so, and its button sends the map to the nearest
  const inView = useStockedInView(stockedMarks, startsAt, cover);
  const [stockedGo, setStockedGo] = useState<{ key: string; bbox: readonly [number, number, number, number]; cover?: MapCover } | null>(null), goes = useRef(0);
  const showNearest = () => { const bbox = inView.nearest(); if (bbox) setStockedGo({ key: `stocked:${++goes.current}`, bbox, cover: overMap(cover) }); };
  /*
   * WHAT EACH LAYER IS COLOURED BY (P12): the quantity, the percentile asked of the panel, the field and every layer's
   * mode, decided in `@app/ui` (`useMapModes`) and only drawn here.
   */
  /*
   * SATELLITE IS ONLINE-ONLY (owner 2026-10-21): can Esri's imagery be reached — the device's word (web), a failed
   * imagery tile (web map), and one probed tile (both; a phone's only signal). `mapModes` turns it and the reader's
   * choice into the ground every map is handed (`mm.basemap`) and the Layers sheet's reason line; the choice is kept.
   */
  const probe = useMemo(() => imageryProbe(tiles.imagery ?? imageryTiles(IMAGERY, null)), [tiles.imagery]);
  // (T1386) the owner's Mapbox switch, step 1 up: the satellite is not asked for at all (no probe, never "up"), the choice kept
  const satelliteOn = useMapGuard().view.satellite;
  const reach = useImageryReach({ wanted: layerChoice.ground === "ground.satellite" && satelliteOn, connectivity, probe });
  const imagery = useMemo(() => satelliteOn ? reach : { ...reach, up: false, refused: false }, [satelliteOn, reach]);
  /*
   * THE LAYERS SHEET'S VIEW MODEL, and what every map is handed (`effective`): from the layer registry over what the
   * release carries (Stocked, Depth: prepared, not fed) and whether streamed imagery can be reached. The sheet opens on
   * both browse maps, each with ITS entries (owner 2026-10-22): the Conditions map's is Show, the ground and its gauges
   * and arrows; the Map tab's (and a water's map view's) the ground, the water colouring and its switches.
   */
  const carried = lakeValuesCarried(lakeReady);
  // (T1411) a phone's Corridors row says how many it keeps; the web lists none
  const saved = useCorridorsSaved();
  const corridorsKept = HAS_CORRIDORS ? saved : false;
  const layersView = mapTab === "conditions" ? "conditions" : "map";
  const layers = useMemo(() => layersVM(layersView, layerChoice, { carries: carried, lakeFile, online: imagery.up, refused: imagery.refused, corridors: corridorsKept, ...SURFACE }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `carried` is rebuilt each render; its two facts are the deps
    [layersView, layerChoice, carried.stocked, lakeFile, imagery.up, imagery.refused, corridorsKept]);
  /** What the Conditions view shows — ONE quantity, the registry's Show (`effective.show`): map, gauges and chart. */
  // (T1372 item 10) the Info map's Layers sheet: the ground alone (Runs and Depth draw their own colours); the draw above stays the Map's
  const infoLayers = useMemo(() => layersVM("info", layerChoice, { carries: carried, lakeFile, online: imagery.up, refused: imagery.refused, corridors: corridorsKept, ...SURFACE }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `carried` is rebuilt each render; its facts are the deps
    [layerChoice, carried.stocked, lakeFile, imagery.up, imagery.refused, corridorsKept]);
  const sheetLayers = mapTab === "runs" ? infoLayers : layers;
  // (T1378) the ground alone, no Corridors row and no switches: the sheet of the spot location picker (it draws no overlays, and has no
  // menu to open)
  const groundLayers = useMemo(() => groundOnly(layersVM("info", layerChoice, { carries: carried, lakeFile, online: imagery.up, refused: imagery.refused, corridors: false, ...SURFACE })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `carried` is rebuilt each render; its facts are the deps
    [layerChoice, carried.stocked, lakeFile, imagery.up, imagery.refused]);
  // (T1825) a water's own maps (Facts' small one and its Map): the ground alone, with a phone's Corridors row; they draw no overlay
  const waterLayers = useMemo(() => groundOnly(infoLayers), [infoLayers]);
  const flowParam: FlowParam = layers.effective.show;
  // THE HORIZON THIS QUANTITY CAN ANSWER (T1189): Level and Temperature have no forecast, so they answer as Now while the held day is
  // kept; going back to Flow returns to it
  const horizon = flowHorizon(hz.horizon, flowParam);
  // the panel's chart quantity control sets the same choice (a Level chart is the Level map)
  const setFlowParam = useCallback((q: FlowParam) => setLayerChoice((c) => chooseShow(c, q)), []);
  // (T1189, DELIBERATE; T1284) a start / link / notification that names a day past the row (+8..+10) opens on Now: the one state never holds a day with no control; Change is the row's last cell
  const setHorizonInRow = useCallback((h: Horizon) => hz.pick(mapHorizon(h)), [hz.pick]);
  // EVERY horizon control picks through this: the foot's tiles and the panel header's chips, ONE state
  const pickDay = hz.pick;
  const onChooseLayer = useCallback((id: string) =>
    setLayerChoice((c) => chooseLayer(c, id, { carries: carried, lakeFile, online: imagery.up, refused: imagery.refused, corridors: corridorsKept, ...SURFACE })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [carried.stocked, lakeFile, imagery.up, imagery.refused, corridorsKept]);
  /*
   * (T211) STANDARD / SALMON: the Map tab's regulations, painted from the province's day or from DFO's salmon. The
   * release's salmon is read and handed to the map whatever the toggle says (`useSalmonColour`), so the toggle is a mode
   * change and nothing else — no fetch, no relabel. Offered only under the Regulations colouring, once the file is in.
   */
  const [regsLayer, setRegsLayer] = useRegsLayer();
  /*
   * (T796 A6) A DFO "FINFISH CLOSURE" CLOSES THE STANDARD MAP TOO (all fishing, trout included): the map paints those
   * stretches closed by their salmon chains, so the web — which reads the salmon file on the first Salmon press — reads it
   * for Standard as well, but ONLY on a day the salmon head closes some chain so (`useFinfishCue`; T1091: the head as
   * composed with the live feed, the answer the map paints). A phone hands the salmon over whatever the toggle says.
   */
  // (T1029 Q6, T1091) the salmon head, read once for both: the book's halves and this cue
  const salmonTab = mapTab === "map" || searching;
  const { head: salmonHead, spoken: salmonSpoken, missing: headMissing } = useSalmonHead({ source, paired, statusOk, mapTab: salmonTab, settled });
  const finfishCue = useFinfishCue({ head: salmonHead, day: mapDay,
                                     enabled: salmonOnDemand && (searching || (mapTab === "map" && layers.effective.water === "regulations")) });
  const salmon = useSalmonColour({ source, paired, statusOk, mapTab: salmonTab, day: mapDay, settled,
                                   onDemand: salmonOnDemand, wanted: regsLayer === "salmon" || finfishCue });
  const salmonOffered = salmon.offered && layers.effective.water === "regulations";
  // (T182) on the web the first Salmon press reads the file: the map stays Standard (the toggle says Loading) until it is in
  /*
   * (T199, T261) RUN TIMING — ITS OWN TAB, Runs (owner 2026-10-29; it was a third choice beside Standard / Salmon). The
   * feed is read the first time the tab is opened and painted only on the atlas it was bound to; the species chosen and
   * the date slider's pentad are what it paints (`useRunTiming`).
   */
  const runsOffered = !!runTiming;
  const runs = useRunTiming({ source: runTiming, wanted: mapTab === "runs" || infoAsked, paired, tiles: vintage.tiles,
                              handles: vintage.tiles ? tilesHandles(pairing?.manifest, vintage.tiles) : null,
                              store: runSpeciesStore, epoch });
  // (T1013) a phone reads the Runs feed ahead, idle after the map is paired: the tab's first open finds it read
  usePrewarmRuns(runTiming, paired);
  usePrewarmRuns(stockingSource, paired);   // (T200) so a phone at a lake with no line has the stocked fish
  const depthCharts = useDepthCharts({ source: chartSource, wanted: infoAsked || (mapTab === "runs" && infoDepth), epoch });
  const chartMarks = useChartMap({ source, index: depthCharts.index, paired, on: mapTab === "runs" && infoDepth, lakes: lakeFeed });
  const runsShown = mapTab === "runs" && runs.feed !== null;
  const regsShown: RegsLayer = regsLayer === "salmon" && salmonOffered && salmon.feed !== null ? "salmon" : "standard";
  const salmonLoading = regsLayer === "salmon" && salmonOffered && salmon.loading;
  // (T213) BAIT BAN / FLY ONLY: marks on the Standard map — the release's `method` file handed over the same way; the
  // legend lists the marks while the Standard regulations are drawn
  const method = useMethodColour({ source, paired, statusOk, mapTab: mapTab === "map", day: mapDay, settled: gearSettled });
  // (owner 2026-10-28) the marks ride the Salmon map too: bait and fly rules also apply to salmon
  const gearMarked = method.feed !== null && layers.effective.water === "regulations";
  // (T1411) a phone's saved satellite corridors (none on the web): what the maps outline, whether
  // their pictures are drawn on screen with no connection (the ground in use then), and the key's rows
  // (T1501) only the Corridors layer draws them
  const corridors = useCorridors({ layer: layers.effective.corridors, front: frontMap });
  const mm = useMapModes({ tab: mapTab, flowParam, horizon, zoomedOut, paired, statusOk,
                           waiting: !mixedPair && !unproven && (!paired || statusWaiting),
                           water: layers.effective.water, groups: layers.effective.groups, infoDepth, infoStocked, stockedFar,
                           basemap: layers.effective.basemap, imageryUp: imagery.up, heldHere: corridors.heldHere, corridorsDrawn: corridors.draw !== null, satelliteOff: !satelliteOn,
                           salmon: regsShown === "salmon", runs: runsShown, runsField: runs.facts?.hasField === true, runsWaiting: runs.loading });
  /** (T1296) whether the map is asked what it draws: BrowseHost's own condition for wiring `onDepthFine` (the Info tab, its
   *  lake mode on Depth), so the answer is held exactly while it is asked */
  const depthAsked = mapTab === "runs" && mm.modes.lake === "surveyed";
  /** (T1296) `fine`: the Depth key adds the shallow lakes' line and steps (only on the Depth map, only while the map draws them) */
  const depthSegment = { has: hasDepth, file: lakeColour.file, again: lakeColour.again, sheets: lakeFeed?.facts.sheets ?? 0, fine: depthAsked && depthFineDrawn };
  // (T1296) every start or stop of the asking drops the answer (Depth picked or left, the tab changed, the pairing lost): the
  // next ask starts afresh, and a late answer that landed while not asked never lights the line on the way back
  useEffect(() => { noteDepthFine(false); }, [depthAsked]);
  // Esri's credit is listed exactly while its imagery is drawn (the map's own control does the same from the style)
  const credits = useMemo(() => attribution && withImageryCredit(attribution, mm.basemap, IMAGERY), [attribution, mm.basemap]);
  /*
   * THE CONDITIONS COLOURING (`useConditionsColour`): the release's classes and the feed's values at the horizon
   * (`standing` — one engine call per feed refresh or horizon change), labelled per tile by both renderers.
   */
  // (T2151) UNDER TEMP THE STANDINGS STAY those of the map before it, which no layer draws there: asked for another quantity, every section was
  // labelled anew just as the look was written, and a phone's rivers then kept the flow's colour until the map was moved (Mac, 2026-12-29)
  const askedOf = useRef({ quantity: mm.standingParam, horizon: mm.standingHorizon });
  if (flowParam !== "temperature") askedOf.current = { quantity: mm.standingParam, horizon: mm.standingHorizon };
  const cond = useConditionsColour({ source, feed, paired, onConditions: mm.onConditions, ...askedOf.current, visible, epoch });
  // (T2151) and the rivers' own water temperature: read once the standings are in, so its labels are on the map before Temp is pressed and the colours of Flow come no later
  const temps = useTemperatureColour({ source, feed, paired, on: mm.onConditions && (flowParam === "temperature" || cond.standing?.values != null), epoch });
  // the dots: the Conditions map's, while its Gauges switch is on (off, the roster is not even asked), at the horizon
  // the rivers are coloured for (T126: a dot under +5 says +5, not now)
  // TRIAL: the rivers that change a lot in the days ahead (the signs on the map, the line in its card)
  const bigChanges = useBigChanges(source, feed, mm.onConditions && flowParam !== "temperature");
  const { temps: tempsOn } = useConditionsLookState();
  const gaugeTemps = useGaugeTemps(source, feed, tempsOn && mm.onConditions);
  const gauges = useGaugeGeoJSON(source, feed, mm.onConditions && layers.effective.layers.gauges === true, mm.quantity,
                                 mm.standingHorizon);
  /*
   * (T376, T417) THE WATERSHED GROUP MOST ON THE CONDITIONS MAP (`viewBasin`: `{ id, name }`, null when none is on
   * screen; the id is `basinStandings`' key), asked when the map comes to rest (`noteView`, from `onMoved`: its visible
   * bounds, so a pan, a search and a tap all ask the same way) and only on Conditions. A
   * water's Conditions view asks its OWN group (`useWaterBasin`), never this one. Asked on a proven pair only, as the
   * standings are: the conditions file it reads is then already being opened for them, so it adds no fetch of its own.
   */
  const view = useViewBasin(source, mm.onConditions && paired, startsAt, cover);
  /*
   * (T1189) THE MAP GROUP'S FORECAST ROW, for the Conditions foot (the sentence, a tile per day, the key): its standing on Now and
   * each forecast day, from the gauge feed the map already holds (no second fetch). A tap on a tile is `pickDay`, the day
   * pick. The MAP's group only: a water's view asks its own (`WaterConditions`, `useBasinDays`). Asked where a day can be
   * picked (Conditions, Flow or Level) on a proven pair.
   */
  const viewAsk = useMemo(() => viewBasinAsk(view.viewBasin, view.viewBasinError),
                          [view.viewBasin, view.viewBasinError]);
  const days = useForecastRow({ source, feed, basin: viewAsk, quantity: mm.standingParam, horizon,
                                       enabled: mm.horizonsShown && paired, epoch });
  // (T2005) one lost file takes the days, the group they are of and the map's colours: the foot's one Try again asks for all three
  const { again: viewAgain } = view, { again: colourAgain } = cond;
  const forecastRow = useMemo((): ForecastRowState => (days.state === "failed"
    ? { ...days, again: () => { days.again?.(); viewAgain(); colourAgain(); } } : days), [days, viewAgain, colourAgain]);
  /*
   * THE DAY'S STATUS, ONLY on a proven pair with an index that matched (`statusOk`) (`statusFeed`): the map is handed
   * the index and the day and labels each tile as it arrives (colour-latency AP — no `idle`, no round trip through
   * here per pan).
   */
  /*
   * (T377) THE KEY'S TAP: one regulations class shown alone (the rest drawn the neutral grey, @app/core `isolateDay`).
   * Held with the colouring it was picked in (Standard or Salmon), so it lapses — nothing to undo — the moment the map
   * shows another colouring, another tab, or water coloured by something else.
   */
  const [picked, setPicked] = useState<{ layer: RegsLayer; cls: string } | null>(null);
  const regsDrawn = mapTab === "map" && statusOk && layers.effective.water === "regulations";
  // (T1681) the colouring the KEY speaks for: Salmon from its press on, while the map still draws Standard. No class is alone
  // until the map draws it too, so the class handed out is always one of `regsLayer`'s own
  const keyLayer: RegsLayer = salmonLoading ? "salmon" : regsShown;
  const isolated = regsDrawn && !salmonLoading && picked && picked.layer === regsShown ? picked.cls : null;
  const isolate = useCallback((cls: string) =>
    setPicked((p) => (p && p.layer === keyLayer && p.cls === cls ? null : { layer: keyLayer, cls })), [keyLayer]);
  const statusOnly = regsShown === "standard" ? isolated as WaterStatus | null : null;
  const mapStatus = useMemo(() => {
    const f = statusFeed({ statusOk, index: statusIndex, day: mapDay ?? today });
    return f && { ...f, only: statusOnly };
  }, [statusOk, statusIndex, mapDay, today, statusOnly]);
  // the map labels each tile with the salmon chains on the Map tab whatever the toggle says (instant toggle)
  const salmonOnly = regsShown === "salmon" ? isolated as SalmonMapStatus | null : null;
  const salmonFeed = useMemo(() => (mapTab === "map" && salmon.feed ? { ...salmon.feed, only: salmonOnly } : null),
                                [mapTab, salmon.feed, salmonOnly]);
  const methodFeed = mapTab === "map" ? method.feed : null;
  // (T759) the stripe's labels ride the salmon facts already held; the map draws them in the Salmon view only
  const issueFeed = useIssueColour({ source, facts: salmon.facts, mapTab: mapTab === "map", wanted: !salmonOnDemand || regsLayer === "salmon" });
  // (T1029 Q6) the rule book's one-half closures: the salmon head alone, so a cold Standard map draws them (no slice read)
  // (T1820) each fault the map stands with now: its line, null once it is fixed (on any tab), undefined where this tab does not draw it or it is still loading
  const gap = dfoGapOfMap(salmonSpoken, headMissing || salmon.missing, clockNow());
  // (T367) on the Runs tab, why nothing is painted; (T1401) only while Runs is the picked segment: the Depth segment draws no run timing
  const runsProblem = runsBannerProblem(mapTab, infoDepth || infoStocked, runs.problem);
  const standing = useStandingNotices([
    { id: "dfo", text: gap ? (regsDrawn ? dfoGapMap(gap) : undefined) : salmonSpoken ? null : undefined },
    { id: "gear", text: method.missing ? (regsDrawn ? DFO_GAP_WORDS.map.gear : undefined) : method.feed ? null : undefined },
    { id: "runs", text: runsProblem ? RUN_WORDS[runsProblem] : !runs.problem && runs.feed ? null : undefined },
  ]);
  const halvesFeed = useBookHalves({ head: salmonHead, paired, mapTab: mapTab === "map" });
  const closedPartsFeed = useClosedParts({ head: salmonHead, paired, mapTab: mapTab === "map" });
  // (T1038) `setHorizon`: the horizon set as a start sets it (`initialHorizon`), not a chip's pick (which may move the quantity)
  return { pickedHorizon: hz.horizon, setHorizon: setHorizonInRow, noteVisible, noteDepthFine, setZoomedOut, zoomedOut, fieldOn: mm.fieldOn, landFar, setLandFar, obstaclesFar, setObstaclesFar, riverPlacesFar, setRiverPlacesFar, stockedFar, setStockedFar, stockedAll, setStockedAll, chartsFar, setChartsFar, chartMarks, vintage, mixedPair, unproven, statusIndex, statusOk, lakeFeed: stocked.lakes, depthSegment, infoDepth, infoStocked, hasStocked, stockedState: stocked.state, stockedMarks, noStocked: inView.none, noteStocked: inView.note, showNearest, stockedGo, dropStockedGo: useCallback(() => setStockedGo(null), []), chooseInfo: setInfoPick, imagery, layers, sheetLayers, waterLayers, groundLayers,
           flowParam, horizon, setFlowParam, pickDay, onChooseLayer, mm, credits, cond, temps, gauges, bigChanges, gaugeTemps,
           mapStatus, salmonFeed, salmonOffered, salmonLoading, methodFeed, issueFeed, halvesFeed, closedPartsFeed, parked: paired ? PARKED[mapTab] : NONE_PARKED, gearMarked,
           // (T1748, T1820) what the map draws without: DFO's closures, the gear marks, the run timing
           standing,
           regsLayer: keyLayer,
           setRegsLayer, salmonFacts: salmon.facts,
           // (T377) the regulations class the key shows alone (null: all), and the key's tap
           isolated, isolate,
           // (T1652) the map draws the regulations now (the Map tab, a matched index, no other water colouring)
           regsDrawn,
           // (T199, T261) the run timing: offered (the Runs tab), its state, and what the map paints (on Runs only)
           stocking, depthCharts, runsOffered, runs, runsFeed: runsShown ? runs.feed : null,
           viewBasin: view.viewBasin, viewBasinError: view.viewBasinError, noteView: view.noteView, corridors,
           // (T1189) the map group's forecast row, while a day can be picked (else null: nothing drawn)
           forecastRow: mm.horizonsShown && paired ? forecastRow : null };
}

/** (T1401) the run-timing fault the bar over the map says: on the Info tab while Runs is the picked segment, never under Depth (no run timing is drawn there) */
export function runsBannerProblem<P>(mapTab: string, lakesOnly: boolean, problem: P): P | null {
  return mapTab === "runs" && !lakesOnly ? problem : null;
}

export type MapColouring = ReturnType<typeof useMapColouring>;
