/**
 * THE LAYER REGISTRY (owner 2026-10-21 late: layers menu, direction B — "map · colour the water · on the map").
 *
 * Every row of the Layers sheet is one entry here, so adding a layer is ONE ENTRY: its kind (a ground tile, a way to
 * colour the water, an overlay switch, or a layer that is always drawn), the views it belongs to, what it needs before
 * it can be offered, and its words. The sheet (`@app/ui-native` LayersSheet) draws `layersVM` and decides nothing; the
 * map is handed `effective`, through `mapModes` (`@app/ui`) and the one colouring engine — an entry only ever sets
 * `mapModes` inputs (a basemap, a water colouring, a style group), never a colour of its own.
 *
 * ONE WATER COLOURING FOR ALL FEATURES (owner 2026-10-21 late: "it is dangerous to have the divergent layers for
 * features"): there is no separate lake choice. "Colour the water by" colours streams, lakes and wetlands together; a
 * feature the chosen measure does not cover draws neutral and the legend says so.
 *
 * ONE QUANTITY ON THE CONDITIONS MAP (owner 2026-10-22: "we care about flow. so we dont want to mix flow and level for
 * now. we could have a way to separately view level. (a toggle in layer maybe?)"): its "Show" choice — Flow (the
 * default), Level, Temperature — is ONE choice here, and it drives the one colouring engine's standing channel, the gauge
 * roster and the panel's chart together. Flow is answered from flow gauges only and Level from level gauges only; the
 * legend strip carries no second switch.
 *
 * WHAT A VIEW LISTS IS WHAT IT DRAWS: each entry names the views it belongs to, the sheet on a view lists only those,
 * and a switch from another view is never drawn on it (private land does not follow a reader onto the Conditions map
 * with no way to turn it off there). The rail's Layers button carries no badge (T1290: it read "1" for Satellite alone).
 *
 * AVAILABILITY IS DERIVED, never set by hand (`availability`): an entry not built yet is "coming-soon"; one whose
 * values the loaded release does not carry is "no-data" (Stocked: prepared, not fed — owner 2026-10-21); one
 * that streams and cannot be reached is "online-only" (Satellite). Each says why in the reader's words.
 */
import { IMAGERY, type Basemap } from "./imagery";
import { STOCK_RECENCY, type StockRecency } from "./lakeFacts";
import { waterKeyWords } from "./mapKey";
import { STOCKING_WORDS } from "./stocking";
import { WATER_STATUS, WATER_STATUSES, type WaterStatus } from "./status";

/** The map views a layer can belong to: the sheet opens from the Map tab ("map"), the Conditions map ("conditions") and the Info map
 *  ("info": Runs and Depth, which has the ground alone beyond what it draws itself, T1372 item 10); "water" (a water's own map view)
 *  is declared, not opened yet. */
export type LayerView = "map" | "water" | "conditions" | "info";

/** How the water is coloured: ONE choice, for every water feature at once. */
export type WaterColour = "regulations" | "stocked";

/**
 * What the Conditions map shows: ONE quantity at a time (owner 2026-10-22, NEVER MIX QUANTITIES). The names are the
 * data layer's (`Parameter` "discharge" | "level", plus "temperature"), so the choice goes to the panel unchanged.
 */
export type ConditionsShow = "discharge" | "level" | "temperature";

/**
 *   show      one tile of "Show" (the Conditions map's quantity): a radio
 *   ground    one tile of the "Map" set (what is under the water): a radio
 *   water     one tile of "Colour the water by": a radio, for streams, lakes and wetlands together
 *   overlay   an "On the map" switch: a style group drawn over the water
 *   always    drawn on every map and never switched off (safety and orientation); listed, not offered
 */
export type LayerKind = "show" | "ground" | "water" | "overlay" | "always";

/** The marker sets an entry can switch: the reader's saved spots, drawn as pins on every map (owner 2026-10-22). */
export type PinSet = "spots";

/** What the release must carry for an entry to be offered (`LakeFacts.stocked` > 0). */
export type ReleaseValues = "stocked";

export interface LayerEntry {
  readonly id: string;
  readonly kind: LayerKind;
  readonly views: readonly LayerView[];
  /** The default choice of its set (ground, water), or a switch's default state. */
  readonly default: boolean;
  /**
   * (T1302, T1401) One map tab's OWN switch (Conditions' gauges and flow arrows): the sheet lists it under "This tab", apart from
   * the rows every tab shares. An entry with no views is not listed anywhere (a choice the sheet no longer offers).
   */
  readonly tab?: true;
  /**
   * What it sets — ONLY `mapModes` inputs. A style group must be a toggleable one; a layer must be one a view alone
   * draws (`views[].show`) or a runtime layer (`$runtimeLayers`) — tests hold both.
   */
  readonly sets?: {
    readonly show?: ConditionsShow;
    readonly basemap?: Basemap;
    readonly water?: WaterColour;
    readonly groups?: readonly string[];
    readonly layers?: readonly string[];
    /** Markers the app places itself (not style layers): "spots", the reader's saved spots. */
    readonly pins?: readonly PinSet[];
  };
  /** Style groups / layers an `always` entry names (tests hold that they exist and are not toggleable). */
  readonly draws?: { readonly groups?: readonly string[]; readonly layers?: readonly string[] };
  /** (T1501) The satellite corridors' own layer: drawn only while it is the ground chosen (`LayerEffective.corridors`). */
  readonly corridors?: true;
  /** What it needs before it is offered (availability is derived from these, in this order). */
  readonly needs?: { readonly built?: false; readonly release?: ReleaseValues; readonly network?: true };
  /** Its words. */
  readonly label: string;
  readonly note?: string;
}

export const LAYER_WORDS = {
  title: "Layers",
  sections: { ground: "Map", overlay: "On the map", tab: "This tab" },
  tags: {
    showing: "Showing",
    "no-data": "Coming soon",
    "online-only": "Needs a connection",
    // (T1415, owner 2026-12-18 "A: Not available (Rec.)") satellite refused by its provider (token refused or rate-limited) while online
    refused: "Not available",
    "coming-soon": "Coming soon",
    // (T1269, PROPOSAL for the owner's look) the lake file is being read / could not be read: said, never "Coming soon"
    loading: "Checking",
    "load-failed": "Could not load",
  },
  /** (T1411, NEW: a proposal for the owner) the Corridors row's tag: how many satellite corridors this phone keeps */
  corridorsSaved: (n: number) => (n === 0 ? "None saved" : `${n} saved`),
  reasons: {
    "no-data": "No data yet. This layer turns on by itself when data arrives.",
    "online-only": IMAGERY.words.offline,
    // (T1415, owner 2026-12-18 "A: Not available (Rec.)") not "needs a connection": the reader is online and the provider refused the app
    refused: "Satellite is not available right now. Showing the map.",
    "coming-soon": "Coming soon.",
    // (T1269, PROPOSAL for the owner's look) not "No data yet": the lake file is read only when the Layers sheet opens
    loading: "Checking the lake data…",
    "load-failed": "This layer is off. The app could not load the lake data. This is an error in the app. The data is not missing.",
  },
  /** The legend under the chosen water colouring: what a feature it does not cover looks like, said once. */
  legend: {
    regulations: "Coloured by the day's regulations.",
    stockedNeutral: "Not stocked, or no record. Streams and wetlands have no colour here. Stocking is recorded for lakes only.",
    // (T1269, an honest default the owner judges) a plain lake may have a paper chart nobody has placed yet, so it is
    // "No depth lines", never "Not surveyed"; "Chart only" is a lake with an accepted chart and no lines (none today)
    depthNeutral: "No depth lines. Streams and wetlands have no colour here. Depth lines are for lakes only.",
    surveyDigitised: "Depth lines drawn",
    surveySheet: "Depth chart only. No depth lines.",
    /** (T200) the Facts map's own words for the same colours */
    stocked: STOCKING_WORDS.band,
  },
} as const;

export type LayerReason = keyof typeof LAYER_WORDS.reasons;
export type Availability = { readonly state: "ok" } | { readonly state: LayerReason; readonly reason: string };

/**
 * THE REGISTRY, in the order the sheet lists it. Coming-soon entries are listed (greyed, "Coming soon") in every
 * build — owner 2026-10-21 late.
 */
export const LAYERS: readonly LayerEntry[] = [
  // ── Show (the Conditions map's one quantity: never two on one ramp). T1401: the foot's picker (Flow | Level | Temp) holds it, so no
  // sheet lists it (`views: []`); the choice is still the one state the picker, the roster and the chart share. ──
  { id: "show.flow", kind: "show", views: [], default: true,
    sets: { show: "discharge" }, label: "Flow", note: "How much water, compared with past years on this date" },
  { id: "show.level", kind: "show", views: [], default: false,
    sets: { show: "level" }, label: "Level", note: "How high the water is. Level gauges only." },
  { id: "show.temperature", kind: "show", views: [], default: false,
    sets: { show: "temperature" }, label: "Temperature", note: "For rivers with a gauge that measures it. All other water is grey." },
  // ── Map (the ground) ──
  { id: "ground.map", kind: "ground", views: ["map", "water", "conditions", "info"], default: true,
    sets: { basemap: "map" }, label: "Map", note: "Works offline" },
  { id: "ground.satellite", kind: "ground", views: ["map", "water", "conditions", "info"], default: false,
    sets: { basemap: "satellite" }, needs: { network: true }, label: "Satellite", note: IMAGERY.words.note },
  // (T1501, owner 2026-12-09 and 12-11: "having it show the right layer then having a button below ... to also go to
  // download satellite") a ground choice like Map and Satellite: the default map's ground with the saved corridors on it
  // (dots, outlines, their satellite by zoom), the only layer that draws them; its tag says how many are saved. The way to
  // save more is the Layers sheet's row under the choices (ui-native `SatelliteLayersRow`), never this card.
  { id: "ground.corridors", kind: "ground", views: ["map", "water", "conditions", "info"], default: false,
    sets: { basemap: "map" }, corridors: true, label: "Corridors", note: "Close-up photos of rivers. Download them to use offline." },
  // ── Colour the water by (streams, lakes and wetlands together). T1302 / T1401: no sheet offers a colouring any more (colour choices
  // and key rows left the sheet; the key is the one Key card). Stocked is a Facts-map choice, not drawn until a release carries it, and an
  // old saved Stocked choice is read as the default (`RETIRED_LAYER_IDS`). ──
  { id: "water.regulations", kind: "water", views: [], default: true,
    sets: { water: "regulations" }, label: "Regulations", note: "Open, closed or its own rules, on the day" },
  { id: "water.stocked", kind: "water", views: [], default: false,
    sets: { water: "stocked" }, needs: { release: "stocked" }, label: "Stocked", note: "When a lake was last stocked" },
  // (T1288) Depth is not a Layers-sheet choice any more: it lives on the Info map only (`RETIRED_LAYER_IDS` reads an old saved one)
  // ── On the map (switches) ──
  // YOUR SPOTS, on every map (owner 2026-10-22: "toggle our spots on and off in the layer menu"): on by default
  { id: "overlay.spots", kind: "overlay", views: ["map", "water", "conditions", "info"], default: true,
    sets: { pins: ["spots"] }, label: "Spots", note: "Your saved spots" },
  { id: "overlay.private", kind: "overlay", views: ["map", "water", "conditions", "info"], default: false,
    sets: { groups: ["ownership"] }, label: "Private land", note: "Who owns the land, not who may enter. Off at first. Zoom in to see it." },
  // (T173) FISH OBSTACLES: falls, cascades, canyons, velocity barriers, culverts and dams (FISS + WRIS), off by default;
  // a tap on a mark names it (`obstacleSheet`)
  { id: "overlay.obstacles", kind: "overlay", views: ["map", "water", "conditions", "info"], default: false,
    sets: { groups: ["obstacles"] }, label: "Fish obstacles", note: "Waterfalls, cascades, culverts and dams. Zoom in to see them." },
  // (T1796) THE RIVER PLACES ANGLERS KNOW BY NAME, on by default (the owner's pick A of `ui-next-names`, 2026-12-29)
  { id: "overlay.riverPlaces", kind: "overlay", views: ["map", "water", "conditions", "info"], default: true,
    sets: { groups: ["river_places"] }, label: "River place names", note: "Pools, bars and runs that anglers know by name. Zoom in to see them." },
  { id: "overlay.gauges", kind: "overlay", views: ["conditions"], tab: true, default: true,
    sets: { layers: ["gauges"] }, label: "Gauges", note: "Gauges, coloured by their reading" },
  // (T2192, jasij 2027-01-02 "A. Labels at the gauges") how warm the water is, a small label at each gauge that measures it, over the flow's colours
  { id: "overlay.temperature", kind: "overlay", views: ["conditions"], tab: true, default: false,
    sets: { layers: ["temperature"] }, label: "Water temperature", note: "At gauges that measure it" },
  { id: "overlay.arrows", kind: "overlay", views: ["conditions"], tab: true, default: true,
    sets: { layers: ["stream__arrows"] }, label: "Flow arrows", note: "Which way the water runs" },
  // ── Always shown (never switched off): the safety layers, and the lines that say whose regulations apply ──
  { id: "always.protected", kind: "always", views: ["map", "water", "conditions"], default: true,
    draws: { groups: ["protected"], layers: ["park", "park_closed", "eco_reserve"] },
    label: "parks and ecological reserves" },
  { id: "always.indigenous", kind: "always", views: ["map", "water", "conditions"], default: true,
    draws: { groups: ["access"], layers: ["indigenous_land"] }, label: "Indigenous land (reserves)" },
  { id: "always.noaccess", kind: "always", views: ["map", "water", "conditions"], default: true,
    draws: { groups: ["access"], layers: ["no_access", "no_access_permit"] }, label: "no-access and permit-only land" },
  // (T1802) the area the book warns about: a warning, so it is never switched off
  { id: "always.hazard", kind: "always", views: ["map", "water", "conditions"], default: true,
    draws: { groups: ["access"], layers: ["hazard_area"] }, label: "slide danger area" },
  { id: "always.admin", kind: "always", views: ["map", "water"], default: true,
    draws: { groups: ["admin"], layers: ["region", "mu"] }, label: "region and management-unit lines" },
];

/** What availability is derived from. */
export interface LayerFacts {
  /** Does the loaded release carry values of this kind (`lakeModesReady`)? */
  readonly carries: Readonly<Record<ReleaseValues, boolean>>;
  /**
   * (T1269) The lake file is being read (`loading`) or could not be (`failed`): a mode that needs release values says so,
   * instead of the "No data yet" a release with no such file earns. Absent: the file was read, or there is none.
   */
  readonly lakeFile?: "loading" | "failed";
  /** Can streamed imagery be reached (`useImageryReach().up`)? */
  readonly online: boolean;
  /** (T1415) it cannot because its provider refused the app (`useImageryReach().refused`), not for want of a connection */
  readonly refused?: boolean;
  /** (T1411) the satellite corridors this build keeps: false (the web, owner 2026-12-05 "remove corridors from web",
   *  ui-native `HAS_CORRIDORS` by file) lists no Corridors row; a number: a phone's row, and how many it keeps (absent: 0) */
  readonly corridors?: false | number;
  /** (T1607 item 3, owner 2026-12-05 "spots never on the shipped web") false (the web, `SPOTS_HERE` by file): no Spots switch on any sheet; absent: listed */
  readonly spots?: false;
  /** (T1707) false (the web, which keeps no map on the device): no choice says it works offline; absent: a phone, whose map does */
  readonly offline?: false;
}

/** Built → release → network: the first that fails says why. */
export function availability(e: LayerEntry, f: LayerFacts): Availability {
  const n = e.needs;
  const no = (state: LayerReason): Availability => ({ state, reason: LAYER_WORDS.reasons[state] });
  if (n?.built === false) return no("coming-soon");
  if (n?.release && !f.carries[n.release])
    return no(f.lakeFile === "failed" ? "load-failed" : f.lakeFile === "loading" ? "loading" : "no-data");
  if (n?.network && !f.online) return no(f.refused === true ? "refused" : "online-only");
  return { state: "ok" };
}

/**
 * (T1269, T1401) WHEN THE LAKE FILE IS READ — only when someone could look at it: the Info map is open (`infoOpen`: its Depth segment), or the
 * reader's own choice (kept from last time) is a colouring that needs it. The Layers sheet no longer lists a lake colouring, so opening it asks for nothing.
 */
export function wantsLakeFacts(choice: LayerChoice, infoOpen: boolean): boolean {
  if (infoOpen) return true;
  const e = byId(choice.water);
  return e?.kind === "water" && e.needs?.release !== undefined;
}

/** The reader's choice: one ground, one water colouring, and the switches. The only layer state the Shell keeps. */
export interface LayerChoice {
  /** The Conditions map's quantity (a `show` entry). */
  readonly show: string;
  readonly ground: string;
  readonly water: string;
  readonly on: Readonly<Record<string, boolean>>;
}

const of = (kind: LayerKind) => LAYERS.filter((e) => e.kind === kind);
const byId = (id: string) => LAYERS.find((e) => e.id === id);
const defaultOf = (kind: LayerKind) => of(kind).find((e) => e.default)!.id;

export const LAYER_DEFAULTS: LayerChoice = Object.freeze({
  show: defaultOf("show"),
  ground: defaultOf("ground"),
  water: defaultOf("water"),
  on: Object.freeze(Object.fromEntries(of("overlay").map((e) => [e.id, e.default]))),
});

/** What the maps are handed: an unavailable choice falls back to its set's default; the CHOICE is kept. */
export interface LayerEffective {
  /** The ground the reader chose (`mapModes` turns it into the ground drawn, with `imageryUp`). */
  readonly basemap: Basemap;
  /** (T1501) the satellite corridors' layer is chosen: the only one that draws the saved corridors */
  readonly corridors: boolean;
  readonly water: WaterColour;
  /** The Conditions map's one quantity: the standing channel, the gauge roster and the panel's chart all ask it. */
  readonly show: ConditionsShow;
  /** Every style group an entry sets, on or off — on only where the view lists the switch. */
  readonly groups: Readonly<Record<string, boolean>>;
  /** Every view-drawn or runtime layer an entry sets (the gauges, the flow arrows), on or off, the same way. */
  readonly layers: Readonly<Record<string, boolean>>;
  /** Every marker set an entry switches (the saved spots), on or off, the same way. */
  readonly pins: Readonly<Record<PinSet, boolean>>;
}

export interface LayerTileVM {
  readonly id: string;
  readonly label: string;
  readonly note: string | null;
  /** Chosen by the reader (kept even while unavailable). */
  readonly chosen: boolean;
  /** Can be pressed: available (a chosen online-only tile stays chosen, greyed, until it is reachable again). */
  readonly enabled: boolean;
  /** The upper-case tag in the tile, if any: "Showing" on the ground drawn in place of an unreachable choice. */
  readonly tag: string | null;
  readonly availability: Availability["state"];
}

export interface LayersVM {
  readonly title: string;
  readonly ground: { readonly title: string; readonly tiles: readonly LayerTileVM[]; readonly note: string | null };
  /** (T1302, T1401) No colouring is on the sheet: what the map draws, and the key to it, for the one Key card (`RulesFoot`). */
  readonly water: {
    /** The colouring the map draws (a kept choice no sheet lists falls back to Regulations). */
    readonly drawn: WaterColour;
    /** The key under the colouring (`waterLegend`), and the strip's fewer words for the same rows. */
    readonly legend: readonly LegendRowVM[]; readonly keyWords: readonly string[];
  };
  /** The switches every map tab shares (spots, private land, fish obstacles). */
  readonly overlays: { readonly title: string; readonly rows: readonly LayerTileVM[] };
  /** (T1302, T1401) "This tab": the switches only this map has (Conditions: gauges, flow arrows); empty elsewhere. */
  readonly tab: { readonly title: string; readonly rows: readonly LayerTileVM[] };
  readonly effective: LayerEffective;
}

const DEFAULT_WATER: WaterColour = "regulations";
const DEFAULT_SHOW: ConditionsShow = "discharge";

/** (T1411) the Corridors row: a phone's only (`LayerFacts.corridors`) */
const CORRIDORS = "ground.corridors";
/** (T1607) the Spots switch: a phone's only (`LayerFacts.spots`) */
const SPOTS = "overlay.spots";

/** The sheet's view model, pure: the sections for `view`, each tile's state and words, and what the map is handed. */
export function layersVM(view: LayerView, choice: LayerChoice, f: LayerFacts): LayersVM {
  const here = (k: LayerKind) => of(k).filter((e) => e.views.includes(view) && (e.id !== CORRIDORS || f.corridors !== false) && (e.id !== SPOTS || f.spots !== false));
  const avail = (e: LayerEntry) => availability(e, f);
  const tile = (e: LayerEntry, chosen: boolean, tag: string | null = null): LayerTileVM => {
    const a = avail(e);
    return { id: e.id, label: e.label, note: f.offline === false && e.id === LAYER_DEFAULTS.ground ? null : e.note ?? null, chosen, enabled: a.state === "ok", tag,
             availability: a.state };
  };
  // the ground: the choice, and the one drawn in its place while it cannot be reached
  // (T1501) a kept Corridors choice where this build has none (the web) is the default ground
  const groundChosen = byId(choice.ground)?.kind === "ground" && (!byId(choice.ground)!.corridors || f.corridors !== false)
    ? byId(choice.ground)! : byId(LAYER_DEFAULTS.ground)!;
  const groundOk = avail(groundChosen).state === "ok";
  const groundDrawn = groundOk ? groundChosen.id : LAYER_DEFAULTS.ground;
  const groundTiles = here("ground").map((e) => {
    const a = avail(e);
    const tag = !groundOk && e.id === groundDrawn ? LAYER_WORDS.tags.showing
      : a.state !== "ok" ? LAYER_WORDS.tags[a.state]
      : e.id === CORRIDORS ? LAYER_WORDS.corridorsSaved(f.corridors || 0) : null;
    return tile(e, e.id === groundChosen.id, tag);
  });
  const groundA = avail(groundChosen);
  // the water: one colouring for every feature
  const waterChosen = byId(choice.water)?.kind === "water" ? byId(choice.water)! : byId(LAYER_DEFAULTS.water)!;
  // (T1302, T1401) no sheet lists a colouring any more: a kept choice that no view lists draws as the default
  const waterOk = waterChosen.views.length > 0 && avail(waterChosen).state === "ok";
  const drawn: WaterColour = waterOk ? waterChosen.sets?.water ?? DEFAULT_WATER : DEFAULT_WATER;
  // the Conditions map's quantity: no sheet lists it (the foot's picker holds it); every quantity is answered, or refused, by the panel
  const showChosen = byId(choice.show)?.kind === "show" ? byId(choice.show)! : byId(LAYER_DEFAULTS.show)!;
  const overlayRows = here("overlay").map((e) => {
    const a = avail(e);
    return tile(e, a.state === "ok" && (choice.on[e.id] ?? e.default), a.state === "ok" ? null : LAYER_WORDS.tags[a.state]);
  });
  // the groups and layers the map is handed: every one an entry names, on when an available choice IN THIS VIEW sets it
  const groups: Record<string, boolean> = {};
  const layers: Record<string, boolean> = {};
  const pins = { spots: false } as Record<PinSet, boolean>;
  for (const e of LAYERS) {
    for (const g of e.sets?.groups ?? []) groups[g] = false;
    for (const l of e.sets?.layers ?? []) layers[l] = false;
  }
  for (const r of overlayRows) if (r.chosen) {
    for (const g of byId(r.id)!.sets?.groups ?? []) groups[g] = true;
    for (const l of byId(r.id)!.sets?.layers ?? []) layers[l] = true;
    for (const p of byId(r.id)!.sets?.pins ?? []) pins[p] = true;
  }
  if (waterOk && waterChosen.views.includes(view)) for (const g of waterChosen.sets?.groups ?? []) groups[g] = true;
  return {
    title: LAYER_WORDS.title,
    ground: { title: LAYER_WORDS.sections.ground, tiles: groundTiles,
              note: groundA.state === "ok" ? null : groundA.reason },
    water: { drawn, legend: waterLegend(drawn), keyWords: waterKeyWords(drawn) },
    overlays: { title: LAYER_WORDS.sections.overlay, rows: overlayRows.filter((r) => !byId(r.id)!.tab) },
    tab: { title: LAYER_WORDS.sections.tab, rows: overlayRows.filter((r) => byId(r.id)!.tab) },
    effective: { basemap: groundChosen.sets?.basemap ?? "map", corridors: groundChosen.corridors === true, water: drawn,
                 show: showChosen.sets?.show ?? DEFAULT_SHOW, groups, layers, pins },
  };
}

/** (T1378) The sheet's view model with only the ground rows: no switches (overlays, this tab's). The spot location picker's and (T1825) a water's own maps'
 *  sheet: those maps draw no overlays, so a switch there would do nothing. */
export const groundOnly = (vm: LayersVM): LayersVM =>
  ({ ...vm, overlays: { ...vm.overlays, rows: [] }, tab: { ...vm.tab, rows: [] } });

/** (T1825) The groups a water's own map is handed: none that a switch turns on (private land, fish obstacles), since that map's
 *  Layers sheet has no switches (`groundOnly`). What is on for the big map stays on there. */
export function groundGroups(groups: Readonly<Record<string, boolean>>): Record<string, boolean> {
  const out = { ...groups };
  for (const e of LAYERS) if (e.kind === "overlay") for (const g of e.sets?.groups ?? []) out[g] = false;
  return out;
}

/** (T1825) The map draws private land from this zoom in (the style's `parcel_private` minzoom); further out the key says so. */
export const PRIVATE_LAND_Z = 11;
/** (T2122) and the first fish obstacles (the style's `obstacle` minzoom) */
export const OBSTACLE_Z = 10;
/** (T1796) and the named river places' marks (their names from the next zoom) */
export const RIVER_PLACE_Z = 11;


/** A tap on a tile or a switch: the new choice (an unavailable entry is never chosen). */
export function chooseLayer(choice: LayerChoice, id: string, f: LayerFacts): LayerChoice {
  const e = byId(id);
  // an entry no sheet lists (a retired or foot-held choice) is never set from the sheet
  if (!e || e.views.length === 0 || (e.corridors && f.corridors === false) || availability(e, f).state !== "ok") return choice;
  if (e.kind === "show") return { ...choice, show: id };
  if (e.kind === "ground") return { ...choice, ground: id };
  if (e.kind === "water") return { ...choice, water: id };
  if (e.kind === "overlay") return { ...choice, on: { ...choice.on, [id]: !(choice.on[id] ?? e.default) } };
  return choice;
}

/**
 * THE CHOICE, KEPT (owner 2026-10-22: the Spots switch "persists like the other layer toggles"): the reader's whole
 * layer choice as text for the app's own store, and back. Restoring trusts nothing it reads: an id the registry no
 * longer has, or one of the wrong kind, falls back to its set's default, and a switch keeps only a boolean for an
 * overlay that still exists — so a stored choice from an older app can never name a layer this one does not draw.
 */
export function saveLayers(c: LayerChoice): string {
  return JSON.stringify({ show: c.show, ground: c.ground, water: c.water, on: c.on });
}

/**
 * (T1288, owner 2026-11-28: "Depth will only be on the info map"; T1302, owner 2026-12-04: Stocked moves to Facts) THE CHOICES THE
 * SHEET NO LONGER OFFERS: the Depth colouring, the Depth contours switch and the Stocked colouring. A choice saved by 0.9.x / 0.10.0-rc (`water: "water.depth"`, `on["overlay.contours"]`)
 * is read as the default — Regulations, no depth lines — BY NAME below, never by the catch-all that drops an unknown id.
 */
export const RETIRED_LAYER_IDS: readonly string[] = ["water.depth", "overlay.contours", "water.stocked"];

export function restoreLayers(text: string | null): LayerChoice {
  let v: unknown = null;
  try { v = text === null ? null : JSON.parse(text); } catch { v = null; }
  if (typeof v !== "object" || v === null || Array.isArray(v)) return LAYER_DEFAULTS;
  const o = v as Record<string, unknown>;
  const pick = (k: "show" | "ground" | "water"): string => {
    const id = o[k];
    // a retired choice (Depth, T1288): the default, named here so the next reader sees it is on purpose
    if (typeof id === "string" && RETIRED_LAYER_IDS.includes(id)) return LAYER_DEFAULTS[k];
    return typeof id === "string" && byId(id)?.kind === k ? id : LAYER_DEFAULTS[k];
  };
  const on: Record<string, boolean> = { ...LAYER_DEFAULTS.on };
  const stored = typeof o.on === "object" && o.on !== null ? o.on as Record<string, unknown> : {};
  // (T1288) a stored switch for a retired id (Depth contours) is not in `on`'s keys, so it is never read: it cannot switch the depth group on
  for (const id of Object.keys(on)) if (typeof stored[id] === "boolean") on[id] = stored[id] as boolean;
  return { show: pick("show"), ground: pick("ground"), water: pick("water"), on };
}

/**
 * The Conditions panel's own chart quantity sets the SAME one choice (it is the map's "Show", seen from the panel): a
 * pick there recolours the map, and the map's pick is the chart's.
 */
export function chooseShow(choice: LayerChoice, q: ConditionsShow): LayerChoice {
  const e = LAYERS.find((x) => x.kind === "show" && x.sets?.show === q);
  return e ? { ...choice, show: e.id } : choice;
}

/** A legend swatch, named by what it colours — the component reads the colour from the theme's map tokens. */
export type LegendSwatch =
  | { readonly kind: "status"; readonly status: WaterStatus }
  | { readonly kind: "stock"; readonly band: StockRecency }
  | { readonly kind: "survey"; readonly state: "digitised" | "sheet" }
  /** A water the chosen measure does not cover (the lake fill and the plain stream). */
  | { readonly kind: "neutral" };

export interface LegendRowVM { readonly swatch: LegendSwatch; readonly label: string }

/**
 * THE KEY TO THE WATER COLOURING DRAWN — under the chosen tile in the sheet and in the Map tab's strip. A lake measure
 * ends with the neutral row, which says what draws plain and why: one colouring for all water, so the key must say
 * which waters it does not reach.
 */
export function waterLegend(drawn: WaterColour): readonly LegendRowVM[] {
  const L = LAYER_WORDS.legend;
  if (drawn === "stocked")
    return [...STOCK_RECENCY.map((b) => ({ swatch: { kind: "stock", band: b.band } as const, label: L.stocked[b.band] })),
            { swatch: { kind: "neutral" }, label: L.stockedNeutral }];
  return WATER_STATUSES.map((st) => ({ swatch: { kind: "status", status: st } as const, label: WATER_STATUS[st].label }));
}

/**
 * (T1288) THE KEY TO THE INFO MAP'S DEPTH SEGMENT: lines drawn, a chart with no lines only where the loaded release HAS such a lake
 * (`LakeFacts.sheets`; none today: "Chart only" is drawn from THIS number, never from a flag), and what draws plain. Depth is no
 * Layers-sheet colouring, so it is no `WaterColour`: the Info foot asks for it by name.
 */
export function depthLegend(sheets: number): readonly LegendRowVM[] {
  const L = LAYER_WORDS.legend;
  return [{ swatch: { kind: "survey", state: "digitised" }, label: L.surveyDigitised },
          ...(sheets > 0 ? [{ swatch: { kind: "survey", state: "sheet" } as const, label: L.surveySheet }] : []),
          { swatch: { kind: "neutral" }, label: L.depthNeutral }];
}
