/**
 * MAP MODES (P12 c): which layer the map colours by what, decided here and drawn by the Shell.
 *
 * About seventy-five lines of `Shell.tsx` chose these inline — the quantity, the percentile asked of the panel, the
 * field, every layer's colour mode, the active layer groups. A component draws a view model (AGENTS 25), so the
 * decision is `mapModes`, pure and tested whole, and `useMapModes` memoises it for the Shell.
 *
 * The reasons each rule reads as it does are kept beside the rule below; they were the Shell's comments.
 */
import { useMemo, useRef } from "react";
import { basemapInUse, IMAGERY, MAP_GUARD_WORDS, type Basemap, type StatusIndex, type WaterColour } from "@app/core";
import type { Horizon, Parameter } from "@app/data";
import type { GaugeQuantity } from "./gaugePoints";
import type { BrowseTab } from "./route";

/**
 * What the Conditions map is coloured by. ONE quantity plus the temperature field — see `Quantity` in @app/data for
 * why "both" is gone: it put stage and discharge percentiles on the same ramp, and they disagree by more than 25
 * points at 84 stations.
 */
export type FlowParam = Parameter | "temperature";

/** A layer's colouring, as the map's `modes` prop takes it. */
export type MapModes = {
  stream: string; lake: string; lake_flowing: string; wetland_flowing: string; under_lake: string; gauges: string; basin: string;
};

export interface MapModeInput {
  tab: BrowseTab;
  flowParam: FlowParam;
  horizon: Horizon;
  /** Below the handover zoom (the field draws, nothing is tappable). */
  zoomedOut: boolean;
  /** The data and the tiles are a PROVEN pair (`usePairing` ok === true). Anything less — a mixed pair, or one not
   *  yet established — colours nothing (P11). */
  paired: boolean;
  /** The day's status index is in and matches this atlas. */
  statusOk: boolean;
  /** (T1688) The colours are still on their way (the pairing or the day's status is being read, neither refused nor failed): the water
   *  is drawn grey, never the blue that says "Region rules only" (`mode waiting`). Absent: nothing is waited for. */
  waiting?: boolean;
  /**
   * How the Map tab colours the water — ONE choice for streams, lakes and wetlands together (owner 2026-10-21 late:
   * "it is dangerous to have the divergent layers for features"). The layer registry's `effective.water`
   * (`@app/core` layersVM): an unavailable choice has already fallen back to "regulations".
   */
  water: WaterColour;
  /** The style groups the layer registry sets (`effective.groups`): switches, and what a water colouring turns on. */
  groups: Readonly<Record<string, boolean>>;
  /**
   * (T1288, owner 2026-11-28: "Depth will only be on the info map") The Info map's Depth segment is chosen: the lakes wear the depth
   * tint and the depth lines draw, on the Info map ONLY (a `tab` other than "runs" ignores it). It is the Info tab's own state, not
   * the Layers choice (`water` / `groups`), so the Rules and Conditions maps never carry it and nothing of it is kept.
   */
  infoDepth?: boolean;
  /** (T200) the Info map's Stocked segment, its own choice in the same way: the lakes wear how long ago they were stocked, the rest is plain */
  infoStocked?: boolean;
  /** (T200) and the map stands so far out that it draws numbers of lakes (`STOCKED_NEAR_Z`): the few lakes big enough to see stay plain, as the key says */
  stockedFar?: boolean;
  /** The Layers sheet's ground: the READER'S CHOICE, kept whatever the connection does. */
  basemap: Basemap;
  /**
   * Can the satellite imagery be reached (`useImageryReach`)? Satellite is ONLINE-ONLY (owner 2026-10-21): while it
   * cannot be, the map draws its own ground and the sheet says why. REQUIRED, so no map is handed the choice raw.
   */
  imageryUp: boolean;
  /** (T1386) the owner's Mapbox switch holds the satellite off (`imageryUp` is false then): the sheet's reason says so, not "no connection" */
  satelliteOff?: boolean;
  /** (T1411) saved satellite is drawn on screen (a phone's corridors, `corridorScene().plain`): the satellite ground with
   *  no connection. Absent: none (the web, and a build without corridors). */
  heldHere?: boolean;
  /** (T1548) the Corridors layer draws on this map (a phone's `corridors.draw`): its water is painted as on the Satellite layer, so the keys say so */
  corridorsDrawn?: boolean;
  /**
   * (T211) The Map tab's regulations are painted from DFO's salmon (the Standard / Salmon toggle on Salmon, and the
   * release's salmon handed to the map). Only under the Regulations water colouring; absent = Standard.
   */
  salmon?: boolean;
  /**
   * (T199, T261) The Runs tab's feed is in and handed to the map: every water by the chosen species' runs for the pentad
   * — no regulation is drawn. `runsField`: the feed carries the zoomed-out field (each watershed group's runs).
   */
  runs?: boolean;
  runsField?: boolean;
  /** (T2125) the runs are on their way: the waters wait in grey, as under the regulations, never in a blue the key does not have */
  runsWaiting?: boolean;
}

export interface MapModesVM {
  onConditions: boolean;
  /** Which gauge roster the dots show. */
  quantity: GaugeQuantity;
  /** The percentile the panel is asked for — a real one even under temperature, which the map reads elsewhere. */
  standingParam: Parameter;
  /** Temperature has no forecast (the models publish flow and stage), so it stays on today. */
  standingHorizon: Horizon;
  /** The zoomed-out field: on Runs, below the handover. */
  fieldOn: boolean;
  /**
   * The map's own horizon control is offered: on Conditions, not under temperature (which
   * has no forecast). Restored by the owner (2026-10-20) after P16 removed it; it shares the
   * panel header's state (`useHorizon`), so the two never disagree.
   */
  horizonsShown: boolean;
  /**
   * Whether the map is asked what is on screen (`MapProps.onVisible`: the `idle` -> query -> React round trip). Only
   * where something reads the answer: the Conditions legend's marks. NOT the Map tab, where the colouring engine labels
   * each tile itself and a per-pan re-render of the Shell would be work for nothing (the one-pathway audit, 2026-10-21).
   */
  asksVisible: boolean;
  modes: MapModes;
  /**
   * (T1745) `modes` for a WATER'S OWN MAP: always the Game fish colours. Salmon is a way to look at the browse map; the water's map has
   * no Salmon switch and no key, and it must read as the water's page does (it wore the "no answer" blue in the salmon mode).
   */
  waterModes: MapModes;
  activeGroups: Record<string, boolean>;
  /** The ground ACTUALLY drawn — what every map is handed. Not the choice: satellite offline draws the map. */
  basemap: Basemap;
  /** (T1548) the water is painted as on the Satellite layer (Satellite chosen, or the Corridors layer drawing): the keys' colours follow this */
  waterOnImagery: boolean;
  /** Why the ground drawn is not the one chosen (the Layers sheet's line), else null. */
  basemapNote: string | null;
}

/**
 * IS THE CATCHMENT FIELD THE ANSWER IN THIS VIEW (below the handover)? (T261) On Runs alone, where each watershed group wears its runs. (T2198)
 * Not on Conditions any more: its rivers are drawn from far out, so a reader sees where the water is high before zooming in. The ONE predicate
 * the field's drawing (`fieldOn`) and the map's taps (`tapOpensWater`) both read.
 */
export const fieldAnswers = (tab: BrowseTab): boolean => tab === "runs";

/**
 * DOES A TAP AT THIS ZOOM OPEN A WATER? Not where the field is drawn: below the handover (`FIELD_HANDOVER_Z`, @app/map) the runs are by
 * watershed group, and a sheet for a shape the size of a valley answers a question nobody asked. At and above it the rivers are back and they
 * are what you tap (T130: the handover is a zoom, `zoom < handover` is the field, exactly as the style's exclusive maxzoom draws it).
 */
export function tapOpensWater(i: { tab: BrowseTab; zoom: number; handover: number;
                                   /** (T1189 lane ii) the Info map is on its Depth segment: no field is drawn, so a tap opens a water at any zoom, as on the Rules map */
                                   infoDepth?: boolean }): boolean {
  return !(fieldAnswers(i.tab) && !i.infoDepth && i.zoom < i.handover);
}

export function mapModes(i: MapModeInput): MapModesVM {
  const onConditions = i.tab === "conditions";
  const temperature = i.flowParam === "temperature";
  const quantity: GaugeQuantity = temperature ? "temperature" : i.flowParam === "level" ? "level" : "flow";
  const standingParam: Parameter = temperature ? "discharge" : (i.flowParam as Parameter);
  /*
   * A LAKE MEASURE (Stocked, Depth) COLOURS THE LAKES BY IT AND EVERY OTHER WATER NEUTRAL: stocking and surveys are
   * recorded for lakes only, and a river still wearing the day's regulations beside lakes wearing a stocking ramp is
   * two answers on one map (owner 2026-10-21 late). The legend says the neutral ones are not covered.
   */
  const lakeMeasure = i.water === "stocked" ? "stocked" : null;
  /*
   * COLOURED FOR FLOW, FOR LEVEL AND (T2151) FOR TEMPERATURE. A level question is answered from level donors or
   * not at all (see `Quantity` in @app/data), so a reach with nothing to say arrives with no standing and draws as
   * unmeasured. Nothing carries a temperature between waters: a river wears its OWN gauge's, and every other
   * water, lakes too, the ungauged grey (`temperatureClasses`). On the Map tab: the day's status once the index has loaded and matched —
   * through the `profile` mode (colour-latency AP): the map labels each section with its profile as its tile arrives
   * and carries the day in the style, so a new tile is coloured on its first frame instead of after `idle`.
   * A STREAM'S POLYGON IS A STREAM — `lake_flowing` / `wetland_flowing` wear the rivers' colouring in every view.
   */
  const statusMode = "profile";
  /*
   * (T211) SALMON: DFO's salmon for the day, through its own channel (`salmon`, labelled per tile like the status).
   * Only on the Map tab under the Regulations colouring: a toggle is ONLY a mode change here, everything it paints
   * from is already handed over.
   */
  const salmonOn = !!i.salmon && i.paired && !onConditions && !lakeMeasure;
  const salmonMode = "salmon";
  // (T213) bait ban / fly only are no mode: marks on the Standard map's status mode (@app/map `gearPaint`)
  // (T199, T261) RUN TIMING: the Runs tab's own channel (`runs`, labelled per tile with the section's state for the
  // species and pentad); every water by it, whatever the Map tab's water colouring — plain until the feed is in
  const onRuns = i.tab === "runs";
  /*
   * (T1189 lane ii, T1288) THE INFO MAP'S DEPTH SEGMENT is the Info tab's own choice (`infoDepth`), never the Layers sheet's: the lakes
   * wear the depth tint, every other water draws plain (a measure covers lakes only), the depth lines draw and the run colours are
   * not. A Stocked choice kept from the Rules map is no Info segment, and Info stays on the runs.
   */
  const infoDepth = onRuns && i.infoDepth === true;
  const infoStocked = onRuns && !infoDepth && i.infoStocked === true;
  const runsOn = onRuns && !infoDepth && !infoStocked && !!i.runs && i.paired;
  const unread = i.waiting ? "waiting" : "plain";
  const regsMode = salmonOn ? salmonMode : i.statusOk ? statusMode : unread;
  const river = !i.paired ? unread
    // (T2144, owner 2026-12-29, ui-late-grey A) Stocked and Depth are about lakes: every river, and a lake with nothing to say, is grey
    : infoDepth || infoStocked ? "quiet"
    : onRuns ? (runsOn ? "runs" : i.runsWaiting ? "waiting" : "plain")
    : onConditions ? (temperature ? "temperature" : "standing")
    : lakeMeasure ? "quiet"
    : regsMode;
  const modes: MapModes = {
    stream: river,
    // Lakes answer the same question as the rivers, on both tabs (`lake_gauge` on Conditions, a station IN the lake);
    // under a lake measure the lakes wear it and the rivers go neutral
    lake: !i.paired ? unread
      : infoDepth ? "surveyed"
      : infoStocked ? (i.stockedFar ? "quiet" : "stocked")
      : onRuns ? river
      : onConditions ? (temperature ? "temperature" : "standing")
      : lakeMeasure ?? regsMode,
    under_lake: river === "quiet" || river === "temperature" ? "quiet" : "plain",   // the river's line through a lake; (T2151) grey under Temp, where its own blue would read as a temperature
    lake_flowing: river,
    wetland_flowing: river,
    gauges: temperature ? "temperature" : "standing",
    // THE FIELD must be named or it is never painted: (T261) on Runs the watershed groups by their runs, where the feed carries them
    basin: i.paired && runsOn && i.runsField ? "runs" : "plain",
  };
  // (T1743) the depth group is named on EVERY tab, off as well as on: no layer entry names it, and the map changes only the groups it is
  // handed (`applyLook`), so left out after Depth it stayed drawn over the closed red of the lakes
  const activeGroups = { ...i.groups, depth: infoDepth };
  // THE GROUND DRAWN, of the provider in use (`IMAGERY`): satellite while it is reached, or (T1411) while a saved corridor's
  // pictures are drawn on screen with no connection (`heldHere`)
  const basemap = basemapInUse(i.basemap, i.imageryUp, IMAGERY, i.heldHere === true);
  const waterModes = i.tab === "map" && !i.salmon ? modes : mapModes({ ...i, tab: "map", salmon: false }).modes;
  return {
    onConditions, quantity, standingParam,
    standingHorizon: temperature ? 0 : i.horizon,
    fieldOn: fieldAnswers(i.tab) && i.zoomedOut && (!onRuns || (runsOn && !!i.runsField)),
    horizonsShown: onConditions && !temperature,
    asksVisible: onConditions,
    modes, waterModes, activeGroups,
    // THE GROUND IS NOT A COLOURING: it moves no mode and no group (one colouring pathway), only what is under them
    basemap,
    // (T1548) what the WATER is painted for: the satellite set's colours on the Satellite layer and on the Corridors layer (the map's ground stays
    // the map's there); the keys read this, never `basemap`, for the colours of the water's rows
    waterOnImagery: basemap === "satellite" || i.corridorsDrawn === true,
    basemapNote: i.basemap === "satellite" && basemap !== "satellite" ? (i.satelliteOff ? MAP_GUARD_WORDS.satelliteOff : IMAGERY.words.offline) : null,
  };
}

/** (T2196) the Conditions map's look, flow now, for a map that stands beside a river's Conditions tab: one object per answer, so the map keeps its look */
const LOOKS = new Map<boolean, MapModesVM>();
export function flowLook(paired: boolean): MapModesVM {
  if (!LOOKS.has(paired)) LOOKS.set(paired, mapModes({ tab: "conditions", flowParam: "discharge", horizon: 0, zoomedOut: false, paired, statusOk: false, water: "regulations", groups: {}, basemap: "map", imageryUp: false }));
  return LOOKS.get(paired)!;
}

/**
 * `mapModes`, memoised on its inputs — and its LOOK (`modes`, `activeGroups`) kept as the same objects while their
 * content is the same. A horizon change moves the standings, never a layer's mode; handed a new `modes` the map re-ran
 * its whole look pass (139 `setPaintProperty` per horizon click, measured 2026-10-21). Content-compared rather than
 * memoised on a hand-picked subset of inputs, so a later rule that makes a mode depend on anything stays correct.
 */
export function useMapModes(i: MapModeInput): MapModesVM {
  const { tab, flowParam, horizon, zoomedOut, paired, statusOk, waiting, water, groups, basemap, imageryUp, salmon, runs,
          runsField, runsWaiting, infoDepth, infoStocked, stockedFar, heldHere, corridorsDrawn, satelliteOff } = i;
  const vm = useMemo(
    () => mapModes({ tab, flowParam, horizon, zoomedOut, paired, statusOk, waiting, water, groups, basemap, imageryUp,
                     salmon, runs, runsField, runsWaiting, infoDepth, infoStocked, stockedFar, heldHere, corridorsDrawn, satelliteOff }),
    [tab, flowParam, horizon, zoomedOut, paired, statusOk, waiting, water, groups, basemap, imageryUp, salmon, runs, runsField, runsWaiting, infoDepth, infoStocked, stockedFar, heldHere, corridorsDrawn, satelliteOff]);
  const modes = useSameContent(vm.modes);
  const waterModes = useSameContent(vm.waterModes);
  const activeGroups = useSameContent(vm.activeGroups);
  return useMemo(() => ({ ...vm, modes, waterModes, activeGroups }), [vm, modes, waterModes, activeGroups]);
}

/** The value last returned while its content (a flat record of strings or booleans) is unchanged; else the new one. */
function useSameContent<T extends Readonly<Record<string, unknown>>>(v: T): T {
  const kept = useRef<{ key: string; v: T } | null>(null);
  const key = JSON.stringify(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  if (kept.current?.key !== key) kept.current = { key, v };
  return kept.current.v;
}

/**
 * HOW THE DAY'S STATUS REACHES THE MAP: the index and the day, on BOTH tabs (a tab switch is not a withdrawal, which
 * would clear every label); the map labels each tile itself — both renderers (T74). Only on a proven pair with an
 * index that matched (`statusOk`); otherwise nothing.
 */
export function statusFeed(i: { statusOk: boolean; index: StatusIndex | null; day: Date }):
    { index: StatusIndex; day: Date } | null {
  return i.statusOk && i.index ? { index: i.index, day: i.day } : null;
}
