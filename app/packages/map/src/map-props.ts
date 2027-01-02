/**
 * What an app may ask a map for. Identical on both platforms by construction — a prop that
 * only one renderer honours is how the two maps start diverging.
 */
// A feature id on our own layers IS a section handle — an integer. `SectionKey` keeps
// this honest without `map` having to know which artifact minted it.
import type { FishSize, MapCover, NotFishingKind, StockRecency, SectionKey, SpotPoint } from "@app/core";
import type { ComponentType, ReactNode } from "react";
import type { ViewStyle } from "react-native";
import type { TileEndpoints } from "./endpoints";
import type { TraceProp } from "./trace-overlay";
import type { InfoMapProp } from "./info-marks";
import type { MapScan } from "./scan";
import type { Channel, ClosedPartsFeed, HalvesFeed, IssueFeed, KnownFeed, LakeFeed, MethodFeed, ProfileStatus, RunsFeed, SalmonFeed, StandingFeed, TemperatureFeed } from "./colouring";
import type { SelectionCue } from "./paint";
import type { CorridorDraw } from "@app/core/corridors";
import type { StretchDraw } from "@app/core/corridor-save";

/** A boundary mark on a water (`MapProps.marks`). `a11y`: what it is, in words. (T2125) No button says it: the list of parts under
 *  the map has the same places, and 24 unseen buttons stood in the way of the keyboard and the screen reader. */
export interface MapMark {
  lon: number;
  lat: number;
  label: string | null;
  a11y: string;
  on: boolean;
}

/** (T200) One stocked lake's badge (`MapProps.stocked`): a point on it, the section there, and what the badge wears. */
export interface StockedMapMark {
  readonly lon: number; readonly lat: number; readonly sid: number;
  readonly band: StockRecency; readonly size: FishSize;
  /** most likely this lake, not confirmed: the badge says "?" */
  readonly likely: boolean;
  /** in the numbers far out, and the big mark closer (T2125) */
  readonly counted: boolean;
  /** a counted lake's colour (core `StockedLake.bigBand`) */
  readonly bigBand: StockRecency | null;
  readonly name?: string;
}
/** (T2125, ui-water-5v2) One lake with a scanned depth chart (`MapProps.charts`): `lines`, the map has its depth lines too. */
export interface ChartMapMark {
  readonly lon: number; readonly lat: number; readonly sid: number;
  readonly lines: boolean;
  readonly name?: string;
}

/** (T2198) One round arrow of the Conditions map: a gauge whose river changes a lot, and the day it does. */
export interface MapSign {
  readonly lon: number; readonly lat: number; readonly station: string;
  readonly dir: "up" | "down";
  /** the flow it will reach, 0 (very low) to 4 (very high): the arrow wears that colour */
  readonly band: number;
  /** "Chilliwack", "Wed" */
  readonly river: string; readonly day: string;
  /** the one of its river's arrows that stands for the river far out */
  readonly first: boolean;
}
/** `only`: the reader asked for those rivers alone, so each arrow says its river's name and its day */
export interface MapSigns { readonly at: readonly MapSign[]; readonly only: boolean }
/** (T2198) A gauge's water temperature as its label says it; `warm`: 0 no warning, 1 from 18 °C, 2 from 20 °C */
export interface MapTemperature { readonly lon: number; readonly lat: number; readonly c: number; readonly minz: number; readonly text: string; readonly warm: 0 | 1 | 2 }
/** (T2198) Points along the rivers and how clear the water is at each on the day shown (`ClarityPlaces`, `clarityAlong`). */
export interface MapDrops {
  readonly lon: ArrayLike<number>; readonly lat: ArrayLike<number>; readonly stretch: ArrayLike<number>;
  readonly z: readonly number[] | null;
  readonly steps: Uint8Array;
}
/** (T2198) What stands over the rivers on the Conditions map (`conditions-marks.ts`). Each part kept as one object while it does not change. */
export interface MapConditions {
  readonly signs: MapSigns | null;
  readonly temps: readonly MapTemperature[] | null;
  readonly drops: MapDrops | null;
}

/** (T131) The reader's saved spots on a map (`MapProps.spots`). */
export interface MapSpots {
  points: readonly SpotPoint[];
  /** The spot drawn selected (last opened or shown), or null. */
  selected: string | null;
  /** A spot's mark was tapped. */
  onOpen(id: string): void;
  /** A group no zoom parts (spots on one point) was tapped: its spots. */
  onList(ids: readonly string[]): void;
  /**
   * (T316) The colours the map draws the marks in: the app's spot tokens (`palette.spot`). The marks are map layers
   * (`spot-marks.ts`), drawn as the old `SpotPin` view drew them; a tap is the map's (`spotUnder` → `pressSpot`).
   */
  colours: { mark: string; ground: string };
  /** (T1424) This is a water's own map (the water page's Map): its spots show at any zoom, not only from zoom 9. */
  ownMap?: true;
}

export interface Camera {
  lon: number;
  lat: number;
  zoom: number;
  /**
   * (T417) What the map shows, west, south, east, north — reported by `onMoved` with the rest of the camera (both maps
   * read it off the same settle). Absent on a camera handed IN (`initial`): the map has not drawn it yet.
   */
  bounds?: readonly [number, number, number, number];
}

/**
 * The few colours MapLibre's own controls need, from the app's palette.
 *
 * `controls.css` styles the zoom stack, compass and scale bar through CSS variables, and
 * NOTHING HAD EVER SET THEM — every rule fell through to a light-theme literal, so the dark
 * map wore a white control stack. A `var()` fallback is indistinguishable from a value that
 * was supplied, which is why it went unnoticed.
 *
 * Derived from the theme's `color.ui.*` tokens (`mapChrome` in ./chrome.ts) — the same tokens
 * `palette` in @app/ui-native is built from, so the controls and the app around them are one
 * palette. The prop remains only as an override.
 */
export interface MapChrome {
  /** Frame, dividers and glyphs. */
  ink: string;
  /** The control's own ground. */
  card: string;
  /** Pressed state. */
  tint: string;
  /** (zoom stack) the hairline between two buttons: the map rail's (`palette.line`) */
  line: string;
  /** (zoom stack) the stack's frame: the map rail's (`palette.line2`), so the + / − and the rail are one set */
  line2: string;
  /** The scale bar's bracket and label. */
  sub: string;
  /**
   * The "you are here" pin, and the default for a panel's pins.
   *
   * WAS A LITERAL. `Map.web.tsx` (now `web/WebMap.tsx`) built both markers with `"#5F26E0"` typed in, which is the
   * LIGHT theme's accent — so the marker for the spot you tapped stayed light-purple on the
   * dark theme, where the accent is #A97CFF, and ignored the colour-blind theme entirely.
   * A colour that only one theme agrees with is not a theme's colour.
   */
  accent: string;
  /** The hard offset slab under the stack. Not a blur — see controls.css. */
  shadow: string;
  /** (T729) the dim behind an open credits card */
  scrim: string;
  /**
   * A CSS `filter` for MapLibre's own glyphs.
   *
   * Its control icons are background-image SVGs with near-black strokes baked in, so on a
   * dark control they are black on near-black and the zoom buttons cannot be read. There is
   * no colour to set — the image has to be inverted. `"none"` on light.
   */
  iconFilter: string;
}

/** (T1411) The stretch being chosen (`MapProps.stretch`): what is drawn, and what a ring's drag or step asks for. */
export interface MapStretch {
  readonly draw: StretchDraw;
  /** the two rings' names for a screen reader ("Start of the part") */
  readonly labels: readonly [string, string];
  /** the two rings' values for a screen reader, said again after each step ("8 km from the mouth") */
  readonly values: readonly [string, string];
  /** ring `ring` dragged to [lon, lat] (the caller snaps it to the river and hands the new `draw` back) */
  drag(ring: 0 | 1, at: readonly [number, number]): void;
  /** ring `ring` moved a step down (-1) or up (1) the river (a screen reader's adjust) */
  step(ring: 0 | 1, dir: 1 | -1): void;
  /** (T1579) a finger took a ring (true) or let it go (false): the caller works out what is slow (the size, the pictures) only
   *  once no ring is held, so the ring follows the finger */
  hold?(on: boolean): void;
}

export interface MapProps {
  /** Colours for MapLibre's own controls. Omitted -> `mapChrome(theme)`, from the tokens. */
  chrome?: MapChrome;
  /**
   * Drop the renderer's own furniture: zoom stack, compass, scale bar, attribution.
   *
   * For a small map that ILLUSTRATES rather than one you navigate. The route map under an
   * estimate is 210 px tall and fixed on one camera; a zoom stack and a compass over it are
   * controls for a map nobody is driving, and they cover the pins that are the point of it.
   *
   * ATTRIBUTION DOES NOT DISAPPEAR WITH THEM — it moves. A page carrying a bare map has to
   * credit the data somewhere on that page, and doing it once at the foot of the screen is
   * both better reading and the only sensible place for the hydrometric and forecast
   * credits, which are not the basemap's and were never in that control anyway.
   */
  bare?: boolean;
  /**
   * (T1297) The (c) credits button, even on a `bare` map: a bare map that draws the Province's depth lines and the basemap
   * (the Info card's pinned lake map) credits them behind the same button as every other map, never in a written line.
   */
  creditsChip?: boolean;
  /** (T1506) the browse map seen through the Facts window: its credits row stands as a small map's does (`creditsBottom` lifts it to the window's foot); the phone map only */
  creditsWindow?: boolean;
  /** (T1464) the screen puts its own 44 px button at the map's right foot: the credit words end before it. (T1532) A `creditsChip` map has no such button
   *  since T1507 dropped the ⤢: its words stand `MAP_EDGE` from the corner like every map's. */
  cornerButton?: boolean;
  /**
   * The zoom buttons, even on a `bare` map. For a small map a reader is invited to EXPLORE
   * — the Conditions route map (owner 2026-10-21: "the gauge map should have the ability to
   * zoom and look at data better") — where pinch and wheel alone are undiscoverable on a
   * desktop and a sheet's scroll competes with them on a phone. No compass: north is up.
   */
  zoomControls?: boolean;
  /**
   * THE ROUTE OVERLAY: how the gauges reach the place being read — routes copied out of the
   * tiles so they draw at every zoom, upstream and downstream drawn apart, a pin for the spot
   * and a labelled dot per gauge. See `trace-overlay.ts`. Refetched when `key` changes.
   */
  trace?: TraceProp | null;
  /**
   * (T1332, the owner's M2 + R3) THE INFO CARD'S MARKS on a water's small map: a stream's sea-run reach line (dark where
   * salmon and steelhead both get, light and dashed where only the farther fish goes on) and its "Along the river"
   * numbers, cut out of the tiles' own lines and read again only on a new `key`; a lake's public access marks, CLUSTERED
   * by the map so they never overlap, a cluster saying what is in it. See `info-marks.ts`. Absent or null: none drawn.
   */
  info?: InfoMapProp | null;
  /**
   * (T1910) A SCANNED DEPTH CHART at its place on a lake's own map, with its white paper or its ink alone; the map's words and own depth
   * lines step back for it (`scan.ts`). Null or absent: none.
   */
  scan?: MapScan | null;
  at: TileEndpoints;
  /**
   * Any theme the style defines, not just light/dark. It used to be the pair, so the app
   * had to launder `cvd` into `light` before calling — which meant choosing the
   * colour-blind palette changed the chrome and left the MAP red/green, for the one person
   * who chose it because they cannot tell those apart. A control that silently does half
   * of what it says is worse than one that is greyed out.
   */
  theme: string;
  /** A preset that colours every layer at once. Applied first. */
  view: string;
  /**
   * Per-layer colouring, applied over the view.
   *
   * The design colours streams and lakes independently — Rules on the rivers while the
   * lakes show Stocked — because they answer different questions. A view is the preset;
   * this is what the Layers panel actually sets.
   */
  modes?: Record<string, string>;
  /**
   * Layers this screen does not draw at all — from `hiddenLayers(viewId)`.
   *
   * SEPARATE FROM `groups`, which is a user's choice among what a view offers. This is the
   * view's own decision and it is not the user's to make. Passing it through `groups`
   * instead is what produced "layer group admin is not toggleable" seven times a render,
   * with the boundaries still drawing: `admin` is deliberately fixed, so the adapter
   * refused the call and the screen quietly kept the layers it meant to hide.
   */
  hide?: readonly string[];
  /**
   * Layers only this screen's view draws — from `shownLayers(viewId)` (the Conditions flow
   * arrows). The mirror of `hide`: absent, every view-only layer stays hidden, so a map that
   * asks for nothing (the mini map, the spot picker) draws none of them.
   */
  show?: readonly string[];
  /**
   * (T1332, owner 2026-11-30) HOLD THE CAMERA AROUND A WATER (an Info card's, core `infoMapLock`): `box` [w, s, e, n] bounds
   * the camera (the web keeps the whole view in it; a phone's binding, the camera's centre) and `minZoom` stops a zoom out
   * on both. Absent: the province's bounds and the app's least zoom, as every map.
   */
  lockTo?: { readonly box: readonly [number, number, number, number]; readonly minZoom: number } | null;
  /** Which toggleable layer groups are on. Absent means "leave the style's default". */
  groups?: Record<string, boolean>;
  initial: Camera;
  /**
   * Per-feature values the active colour mode reads, by layer then feature id. The key `"sections"` (`SECTION_DATA`,
   * sections.ts) means EVERY per-section source-layer (`perSectionLayers()`): the map fans it out (`spreadSections`),
   * so a caller hands a section's values once and never names the layers (T124).
   */
  data?: Record<string, Record<string, Record<string, unknown>>>;
  /**
   * THE DAY'S STATUS, for every layer in the `profile` colour mode (colour-latency study, AP).
   *
   * Not through `data`: that waited for the map's `idle` and a React round trip, so every newly loaded tile drew grey
   * for about half a second after a pan (owner 2026-10-20: "when we pan it takes a second to color from default").
   * The renderer is handed the index itself and labels each section with its profile as its tile arrives, and carries
   * the day in the style — a day change sets no per-section state.
   *
   * GIVE IT ONLY ON A PROVEN PAIR (P11, `usePairing` ok === true) with an index that passed `decodeStatusIndex`'s
   * digest checks; null or absent otherwise. Colouring now happens outside React, so this prop IS the pairing as far
   * as the map knows: with it absent every profile layer paints plain, and taking it away (or handing a different
   * index) clears every label the map set, so another release's profile numbers can never colour this one's water.
   */
  status?: ProfileStatus | null;
  /**
   * THE CONDITIONS MAP'S STANDINGS, for every layer in the `standing` colour mode — the same engine as `status`
   * (`colouring.ts`, the `standing` channel). `labels` is the release's static half: each section's standing CLASS (a
   * donor panel at one target area, or a lake's own station). `values` is the changing half: each class's (and basin's)
   * standing for the live feed at the chosen horizon. The engine writes a section's value into feature-state `standing`
   * as its tile arrives (no `idle`, no React); new `values` — a feed refresh, a horizon or quantity change — are ONE
   * engine call that relabels the sections of the tiles already loaded (feature-state only: no paint change, no tile
   * reload; the style-table alternative re-lays out every loaded tile and measured slower, colour-latency README).
   * Null `values` while the feed has not answered: nothing is labelled, the water draws as unmeasured.
   *
   * ONLY ON A PROVEN PAIR (P11), like `status`: absent or null otherwise, and taking it away (or handing other labels —
   * a release swap) clears every label the map set.
   */
  standing?: StandingFeed | null;
  /**
   * (T2151) THE RIVERS' OWN WATER TEMPERATURE, for every layer in the `temperature` colour mode, the same engine again (the `temp`
   * channel): each section's step as its tile arrives; a feed refresh relabels the loaded tiles. ONLY ON A PROVEN PAIR.
   */
  temps?: TemperatureFeed | null;
  /**
   * THE LAKE MODES' VALUES, for the lakes in the `stocked` and `surveyed` colour modes (Stocked, Depth) — the same engine
   * again (`colouring.ts`, the `stocked` and `survey` channels): the release's lake facts and today. Each lake section is
   * labelled with its survey state and its stocked band as its tile arrives; a new release (new facts) or a new day
   * relabels the loaded lakes (feature-state only). Nothing about a lake's survey or stocking is in the tiles, so a new
   * release alone recolours them. Handed over in every lake mode, so a mode switch is one paint change.
   *
   * ONLY ON A PROVEN PAIR (P11), like `status`: absent or null otherwise, and taking it away clears every label set.
   */
  lakes?: LakeFeed | null;
  /** (T200) The stocked lakes' badges, on the Facts map's Stocked segment (`stocked-marks.ts`); a tap on one is a tap on its lake. Absent or null: none. */
  stocked?: readonly StockedMapMark[] | null;
  /** (T2125) The lakes with a scanned depth chart, on the Facts map's Depth segment (`chart-marks.ts`), never beside `stocked`; a tap on one is a tap on its lake. */
  charts?: readonly ChartMapMark[] | null;
  /**
   * (T211) THE SALMON COLOURING, for every layer in the `salmon` mode — the same engine again (`colouring.ts`, the
   * `salmon` channel): each section's DFO chain label as its tile arrives, the day in the style. Handed over on the Map
   * tab whichever colouring is chosen, so the Standard / Salmon toggle is one paint change. ONLY ON A PROVEN PAIR.
   */
  salmon?: SalmonFeed | null;
  /**
   * (T213) BAIT BAN / FLY ONLY, marked on the Standard map — the same engine (`colouring.ts`, the `method` channel):
   * each section's method profile label as its tile arrives, the day in the gear layers' paint (`gearPaint`: an ink edge,
   * solid fly only, dashed bait ban), none where `status` closes the section. ONLY ON A PROVEN PAIR.
   */
  method?: MethodFeed | null;
  /** (T759) the issue stripe: the sections of waters with a shown DFO issue, labelled per tile (`gi`); drawn in the Salmon view only. */
  issue?: IssueFeed | null;
  /** (T2198) What is known of a river, for the Conditions map's line: a gauge of its own (wider), and that nobody knows how clear it is (dashed). */
  known?: KnownFeed | null;
  /** (T2198) The Conditions map's arrows, temperature labels and drops. Absent or null: none. */
  conditions?: MapConditions | null;
  /** (T1029 Q6) the rule book's one-half closures: the side of the drawn line each closed half is on, labelled per tile
   *  (`bb`) from the salmon head alone; drawn on the Standard map only. */
  halves?: HalvesFeed | null;
  /**
   * (T2149) the colourings the look on screen does not draw, because another tab does. One of them handed as null keeps its
   * labels on the map for the way back, instead of clearing and relabelling every section on each tab switch. Never name one
   * the look draws, nor any while the pair is not proven: a label left there would be a wrong colour.
   */
  parked?: readonly Channel[];
  /** (T1801) the closed parts of lakes, from the salmon head alone: drawn over the lake on the Standard map, on their closed days. */
  closedParts?: ClosedPartsFeed | null;
  /**
   * (T199) THE RUN TIMING, for every layer in the `runs` mode — the same engine (`colouring.ts`, the `runs` channel):
   * each section's state for the chosen species and month as its tile arrives (a passing run dashed: `stream-runs-pass`).
   * Handed over only while the Run timing mode is chosen. ONLY ON A PROVEN PAIR of the paint index's atlas.
   */
  runs?: RunsFeed | null;
  /**
   * A tapped feature, and WHERE on it the tap landed.
   *
   * The coordinate is the second half of the answer on a long river: "the Fraser" is 1,375
   * km and "how does this spot reach the gauge" is a question about a point on it.
   */
  onPressFeature?: (layerId: string, featureId: SectionKey,
                    lat?: number, lon?: number) => void;
  /**
   * (T716) THE TAP'S FIRST WORD: the water section under a finger as it lifts — before `onPressFeature`, which on a phone
   * waits out a possible double tap (MapLibre Android's click comes 300 ms after the finger went down). Said only where
   * `onPressFeature` would be asked (not on a spot, a boundary mark or a fish obstacle mark), so the host can mark what
   * was tapped at once. A double tap (a zoom) says it and then no `onPressFeature` follows. The web's click is not
   * delayed: there it is said in the same turn, just before `onPressFeature`.
   */
  onPressStart?: (layerId: string, featureId: SectionKey, lat?: number, lon?: number) => void;
  /**
   * (T173) A tapped FISH OBSTACLE mark (the `obstacle` layer, drawn only while its switch is on): its tile properties,
   * which `@app/core` `obstacleSheet` turns into words. Asked before the water: a tap on a mark is the mark's, and opens
   * no water under it. Absent, a mark is not tappable and the water under it answers as before.
   */
  onPressObstacle?: (props: Readonly<Record<string, unknown>>) => void;
  /**
   * (T1194) A tapped GAUGE DOT (or its label pill; the `gauge-dot` / `gauge-label` layers, drawn only with `gauges`): its
   * station. Asked FIRST of every tap, before the spot's neighbours, the obstacle and the water: a dot sits on its river and
   * the finger means the dot. The hit is a 44 px box, the nearest dot taken (`gauge-hit.ts`, the one rule both engines read).
   * Absent (the Map tab, pick mode, search open): a dot is not tappable and the tap goes to the water as before.
   */
  onPressGauge?: (station: string) => void;
  /**
   * (T292) A tap that hit no water section but landed on NOT FISHING WATER (the `not_fishing_water` layer: a sewage
   * lagoon, tailings pond or dump): its `kind` (null on an older atlas), which `@app/core` `notFishingSheet` turns into
   * words. Asked after the water and before tidal water. Absent, the tap falls through to tidal water as before.
   */
  onPressNotFishing?: (kind: NotFishingKind | null) => void;
  /**
   * Renderer failures. Not optional in spirit: an empty map and a map whose tiles failed
   * to load look identical, and this app's whole argument is that "we do not know" must
   * never be drawn as anything else.
   */
  onError?: (e: Error, asksAgain?: boolean) => void;
  /**
   * (T1825) What failed has come: every source and tile that `onError` told of with `asksAgain` is in, and the map is drawn. A
   * caller that says "Part of this map could not be drawn" for them takes it down here. The web's map only: the phone's engine
   * does not say which failure it asks for again, so its `onError` never passes `asksAgain`.
   */
  onWhole?: () => void;
  /**
   * (T508) THE MAP IS DRAWN WHOLE: its style loaded, the sections it was handed to light (`highlight`, `water`, `near`)
   * written, the camera at rest where `fit` sent it, and a full render after all three (every tile on screen in) — what
   * a pane held hidden waits for before it is shown (`@app/ui-native` `paneReveal`). Called again after a later draw of
   * new props (a caller treats a repeat as nothing new). The phone's map; the web's calls it on each `idle` once loaded,
   * but builds no map while it is unseen (`firstSeen`).
   */
  onDrawn?: () => void;
  /**
   * (T566) THE CALLER'S NAME FOR THE LOOK it hands the map (its colouring: the Map tab's Trout / Salmon, the Runs tab), and
   * `onLookDrawn(lookKey)` once the map has DRAWN that look whole. A colouring change re-lays out every tile on screen
   * (a data-driven paint change: GL JS reloads the atlas; the phone is handed a new style), and until each tile's new
   * layout lands the renderer draws it from its OLD bucket, in the previous colouring (the phone holds its old picture over
   * the swap, T451). So a key that names the new colouring before then names colours the map is not showing: the owner's
   * "layers stay wrong for half a second" under the new legend. The caller holds its key on the colouring the map last
   * said it drew (`@app/ui` `useHeldUntilDrawn`). Web: the first frame after the look was applied with every atlas tile
   * laid out; phone: the first full frame after the new style loaded (when the held picture lifts).
   */
  lookKey?: string;
  onLookDrawn?: (lookKey: string) => void;
  /**
   * A raw tapped coordinate, whether or not it hit a feature.
   *
   * Separate from `onPressFeature` because they answer different questions: picking a
   * WATER needs the feature under the finger, picking a POINT needs the place on the
   * ground. Step two of adding a spot is the latter — a gravel bar is not a feature.
   */
  onMapPoint?: (lat: number, lon: number) => void;
  /**
   * A LONG PRESS on the map, and where (owner 2026-10-21: press and hold the browse map to drop a spot). One finger held
   * still (`@app/core` `LONG_PRESS`): the SDK's own long press on a phone; on the web a held touch timed by the
   * same policy, or the browser's own long press / a right click (`contextmenu`). It never fights a pan or a pinch, and
   * the tap that may follow it is not also a tap.
   */
  onLongPress?: (lat: number, lon: number) => void;
  /** (T420) a lab build's long press on the credits chip: the screen opens the map lab (ui-native `MapLabModal`) */
  onOpenLab?: () => void;
  /** Feature ids to draw as selected. Applied by feature-state, never by mutating paint. */
  highlight?: readonly SectionKey[];
  /**
   * (T518) THE SECTIONS A PROVINCIAL IN-SEASON CHANGE COVERS on a water's map (`@app/ui` `useInSeasonCovers`, the
   * banner's own coverage): feature-state `inseason`, outlined in the attention ink. Set and cleared with `highlight`.
   */
  inSeason?: readonly SectionKey[];
  /**
   * THE REST OF THE WATER whose part is `highlight` (P15, the water's Map view): feature-state `water`, drawn in its own
   * colour at a width floor so the river reads as one water around the selected part. Set and cleared with
   * `highlight`, by the adapter's one `highlight` call.
   */
  water?: readonly SectionKey[];
  /**
   * (T175) THE WATER'S OWN LINE, AT EVERY ZOOM. Every map keeps a copy of what it lights (`highlight`, `water`) the
   * first time a zoom's tiles carry it, and draws it below that zoom (`water-copy.ts`). Given, this map also keeps the
   * water's own `sections` (the water a Conditions map is of, lit or not), and — where no zoom has shown any of them
   * yet — steps in about `at` (a point on the water; the centre without one) until its tiles do: it opens no further
   * out than the water's own first zoom. Geometry from the tiles only.
   * (T1742) `box`, where the water is ([w, s, e, n], from the release): the copy is then read from the atlas file at once,
   * whatever the map has loaded, and the map keeps the frame it was given (it never steps in).
   */
  waterLine?: { sections: readonly SectionKey[]; at?: { lat: number; lon: number } | null;
                box?: readonly [number, number, number, number] | null } | null;
  /**
   * (T1411 step 2) THE SATELLITE CORRIDORS, a phone's only (owner 2026-12-05: none on the web): the saved corridors'
   * outlines and, while saved satellite is drawn, the plain ground outside them (`@app/core/corridors` `corridorView`'s
   * `draw`: the same object while only the key changes, so no new style; the layers are `native/corridorStyle.ts`).
   * Absent or null: none.
   */
  corridors?: CorridorDraw | null;
  /**
   * (T1411, owner's pick A 2026-12-06) THE STRETCH OF A RIVER BEING CHOSEN TO SAVE, a phone's only: the river grey, the
   * stretch bold, two rings on it the reader drags along it (`native/corridorStretch.ts`, `native/StretchRings.tsx`).
   * Absent or null: none.
   */
  stretch?: MapStretch | null;
  /**
   * (T1545) AN UNNAMED REACH'S OWN LINE, a phone's only: the tiles carry no line the style lights for an unnamed stream, so
   * the screen hands the map the geometry it read (the save window's `growingRead`) and the map draws it as the highlight
   * (`native/litLine.ts`: `color.highlight`, `width.stream.highlight`). The web draws none. Absent or null: none.
   */
  litLine?: readonly (readonly (readonly [number, number])[])[] | null;
  /**
   * (T151) How `highlight` is marked (`SelectionCue`): "outline" (default — the browse map's tapped or searched water,
   * cased and floored wider) or "dim" (a water's Map view: the part at the same width as the rest, the rest dimmed).
   */
  selection?: SelectionCue;
  /**
   * (T459) A WATER'S MAP VIEW, FOCUSED: every stream, lake and wetland that is not this water (`highlight`, `water`) nor
   * `near` is drawn in one grey (`color.water.context`); labels and the ground stay. Part of the look: on from the map's
   * first style, never a swap per step.
   */
  focus?: boolean;
  /**
   * (T1362) A LAKE'S FACTS MAP, VEILED: the ground under a white sheet (`color.veil` at `opacity.veil`) and every water but
   * the lit one (`highlight`, feature-state `selected`) faded to the rest; the lit water, its depth colours, its ring and
   * the marks over it stay as they are. One look for both engines (`look.ts` `veil`, `MapAdapter.setVeil`).
   */
  veil?: boolean;
  /** (T459) The water this one flows into, kept in its colours (muted) on a focused map: feature-state `near`. */
  near?: readonly SectionKey[];
  /**
   * BOUNDARY MARKS (P15): the release's `part_mark` places between a water's parts — a finger-sized ring, labelled
   * where `label` is given (T997 round 2: the lit part's own two ends only; at most two, hung one above its ring and one
   * below, `labelAnchors`, so they never cover each other). `on`: the mark that is open.
   */
  marks?: readonly MapMark[];
  /** A mark was tapped: its index in `marks`. */
  onPressMark?: (index: number) => void;
  /**
   * Take the camera to a subject — a searched water, a town.
   *
   * `initial` is where a map STARTS; this is where it is SENT, after it exists. Keyed:
   * the camera moves when `key` changes and at no other time, so a re-render with the same
   * subject never drags back a map the reader has panned since.
   *
   * `refine` says the box is evidence rather than an outline (the bundle holds no
   * geometry — see `fixOf` in @app/core). The map then measures the `highlight` features it
   * has actually loaded and re-fits to them, a few rounds at most (`refineFit`), so a
   * searched river ends up framed by its own shape and not by where its gauges happen to be.
   */
  fit?: {
    key: string;
    bbox: readonly [number, number, number, number] | null;
    refine?: boolean;
    /**
     * (T48) Instead of a box, an exact CAMERA to go back to: search's cancel restores the camera the reader had before
     * search moved it. Wins over `bbox`; never refined.
     */
    camera?: Camera | null;
    /** (T1506) with `camera`: sent at once, no glide (the Facts window's frame and Back's restore; the phone map only) */
    instant?: boolean;
    /** (T443) Framed no closer than this zoom (below `FIT_MAX_ZOOM`): a water's part (`PART_FIT_MAX_ZOOM`). */
    maxZoom?: number;
    /** (T1735) What stands over the map while this subject is shown (search's field and list, or its panel at the left): framed in the part left clear. */
    cover?: MapCover | null;
  } | null;
  /**
   * (T48) How much of the map's top is covered by the app's own bar (the search field over the browse maps), in px: the
   * web map's own controls (zoom, compass — top-right) start under it. 0 when absent. A phone's map draws none there.
   */
  insetTop?: number;
  /**
   * (T1464) How tall the top-left corner's stack is under the bar (the Map tab's day chip; 0 on Conditions, Runs and while
   * searching), measured by the screen that draws it: the scale stands under it, or in its place when it is 0. Absent (not yet
   * measured): one day chip.
   */
  cornerHeight?: number;
  /** (T2120) Where the screen's own buttons stand over the map (px from its top left), measured by the screen that draws them: a mark's label keeps clear. */
  rail?: { left: number; top: number; right: number; bottom: number } | null;
  /**
   * (T275) How much of the map's bottom a block drawn over it covers (the legend), in px: the web's scale is lifted above it.
   * (T1497) The credits row is NOT lifted by it: it stands under the foot line, at the map's own foot. The map's size and camera never move. 0 when absent.
   */
  insetBottom?: number;
  /**
   * (T1532) How much of the map's bottom is covered UNDER the foot line (the Facts runs card, the Conditions day tiles), in px: the
   * credits row (the logo, Esri's badge, the words or their "i") stands that far up, so a card at the map's foot never covers it.
   * 0 when absent (nothing under the line, or no line: the row stands at the map's own foot).
   */
  creditsBottom?: number;
  /**
   * (T1212, owner 2026-11-26: "definitely drop +/-") The browse map's + / − (MapLibre's NavigationControl, top-right): false
   * on a phone-wide window, which zooms by pinch and double tap; wide windows keep them. Web only (the phone app's map
   * draws none). Absent: drawn. A `bare` map's `zoomControls` are its own and unaffected.
   */
  zoomButtons?: boolean;
  /**
   * (T856) How much of the map's left edge the desktop's floating nav rail covers, px: the web map's camera padding takes it
   * off (centre, fit and fly-to frame the visible area) and its scale bar sits right of it. Web only; 0 on a phone.
   */
  insetLeft?: number;
  /**
   * (T424) How a credit's link leaves the app (the app's one `openLink`, which reports a refused open). Absent: the credits card names
   * the licences without linking them — the map package cannot open a link itself (every link goes through that one way).
   */
  onOpenLink?: (url: string) => void;
  /**
   * (T729) The app's one back (`useBackLayer`, @app/ui): the open credits card is a Modal, and its back goes through it so
   * the browser's and the system's back close it before leaving the screen. Absent (the map alone): the card's own close.
   */
  useBackLayer?: (open: boolean, close: () => void) => () => void;
  /**
   * (T723, T729 follow-up) What wraps the open credits card inside its Modal for the platform's own way back: the app's
   * `ModalBack` (@app/ui-native: on iOS a drag in from the left edge calls `onBack`, the card's one back; elsewhere it
   * draws its children untouched). A Modal is a window of its own, so the Shell's edge-back does not reach it. Absent
   * (the map alone): no wrapper.
   */
  modalBack?: ComponentType<{ onBack: () => void; children: ReactNode }>;
  /**
   * The ground under the water: the drawn basemap, or satellite imagery.
   *
   * A property of the MAP, not a layer group a screen may address: the imagery is an
   * external raster declared in `layers.source.json` (group `imagery`) and this is the one
   * switch for it, so a screen cannot turn it on while the drawn ground stays underneath.
   */
  basemap?: "map" | "satellite";
  /**
   * AN IMAGERY TILE FAILED, with its HTTP status (undefined: no response — the network). Satellite is online-only
   * (owner 2026-10-21): the caller decides whether that is an outage (the provider's `outage`; GL JS never reports a 404)
   * and hands the map the drawn ground instead. Routed here INSTEAD of `onError` when given, because an offline
   * device fails every imagery tile and that is handled, not a renderer fault.
   *
   * THE WEB MAP ONLY reports it: the phone's binding has no per-tile error event, so on a phone the same answer
   * comes from `useImageryReach`'s probe. Accepted on both, so the two maps take the same props.
   */
  onImageryError?: (status: number | undefined) => void;
  /** Gauge points as GeoJSON, drawn as a dot plus its reading. Replaced per feed tick. */
  gauges?: string;
  /**
   * The section ids currently rendered, so a caller can fetch exactly what is on screen.
   *
   * Debounced by the map — it fires after movement settles, not on every frame of a pan.
   */
  onVisible?: (sections: readonly SectionKey[]) => void;
  /**
   * (T1296) Whether the map DRAWS a very shallow lake's depth bands (`depth_band_fine`, the tiles' `fine` bands) anywhere on
   * screen, asked as `onVisible` is, after movement settles, and said again when it changes: `false` for a screen with none
   * (an empty screen included, so a pan away clears it), never the last screen's answer. A failed query goes to `onError`.
   * The Info map's Depth key says the shallow lakes' steps only while this is true (rule 32: the key asks the map).
   */
  onDepthFine?: (drawn: boolean) => void;
  /**
   * (T2211) Whether the map draws land of "No entry or no fishing" (`CLOSED_LAND_LAYERS`) on screen, asked and said as `onDepthFine` is: a
   * river's own map names the red hatching only then. `closedLandBand`: only that part of the map's height counts, px from its top (a card's
   * window onto the browse map, which is drawn behind the whole card).
   */
  onClosedLand?: (drawn: boolean) => void;
  closedLandBand?: { readonly top: number; readonly height: number };
  /**
   * A point to mark, e.g. the spot a person just tapped.
   *
   * They are choosing a place they intend to find again, so they have to be able to SEE
   * where the tap landed before it becomes a permanent record — a coordinate printed in a
   * banner is not the same as a dot on the water.
   */
  marker?: { lat: number; lon: number } | null;
  /**
   * (T303) The reader's own location, shown after they asked for it (the rail's My location button; this map never asks).
   * `fix`: the last reading (the web draws the blue dot and its accuracy circle from it; a phone's map draws its own
   * with MapLibre's user location and uses `fix` to centre). `centre` counts up each time the camera should go to it;
   * `following` keeps it in view; `onRelease` says the reader moved the map by hand, so following should stop.
   */
  me?: { on: boolean; fix: { lat: number; lon: number; accuracy?: number; /** (T2020) not sure now: grey */ old?: boolean } | null; following: boolean; centre: number;
         /** (T384) the zoom a centre goes to (the app's open, a town's scale); absent or null: street scale, or nearer */
         zoom?: number | null;
         /** (T1681) the last `centre` carried out, held by the caller so it outlives this map; absent: this map's own */
         centred?: { current: number };
         onRelease?: () => void } | null;
  /**
   * Several marked points at once, each with its own colour and label.
   *
   * `marker` answers "where did I tap"; this answers "where are the ENDS of the thing I am
   * looking at". The route panel needs both ends on screen — the reach you are standing on
   * and the station that speaks for it — and one marker cannot say which of two dots is
   * which. Separate from `marker` because they have different lifetimes: a tap marker is
   * cleared when you pan away, these belong to whatever the panel is describing.
   */
  pins?: readonly { lat: number; lon: number; tone?: string; title?: string }[];
  /**
   * (T131) THE READER'S SAVED SPOTS — not `pins`: each is a mark of its own the map places at its zoom (`@app/core`
   * `spotMarkers`: alone and named closer in, grouped further out, the selected one marked), a 44 px target that wins
   * over the water under it. Both renderers place them and carry out a tap the same way (`./spots` `pressSpot`).
   */
  spots?: MapSpots;
  /**
   * Where the camera ended up, whenever the user stops moving it.
   *
   * The caller keeps this and hands it back as `initial` on the next mount, so opening a
   * water's sheet and coming back does not throw you across the province. Reported rather
   * than controlled: a controlled camera fights every pan, because each frame of a drag
   * would round-trip through React.
   */
  onMoved?: (at: Camera) => void;
  /**
   * (T186) THE REGION UNDER THE MAP'S CENTRE, each time the map settles (`idle`): the `region` layer's `region_id` at
   * the centre ("1" … "7A" … "8"), or null over no region (the sea, outside B.C., a view that does not draw the
   * layer). The first report is the first painted map. The web prefetch reads it (`@app/ui` `useReleasePrefetch`).
   *
   * THE WEB MAP ONLY reports it: a phone holds the whole release, there is nothing to fetch ahead. Accepted on both,
   * so the two maps take the same props.
   */
  onRegion?: (regionId: string | null, from?: "tap") => void;
  style?: ViewStyle;
}
