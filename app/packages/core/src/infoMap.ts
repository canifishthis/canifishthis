/**
 * (T1332 stage C, owner's pick M2, 2026-11-30) THE INFO CARD'S MAPS, as data: which lake keeps the pinned map, what a
 * stream's map card holds, and the words its marks carry. The geometry (a section's line cut at a fraction, a number placed
 * on it) is the map package's (`@app/map` `info-geometry.ts`); the sentences are `infoReach.ts` / `infoAlong.ts` /
 * `infoAccess.ts`'s. Nothing here draws.
 *
 * M2's rule for a lake (owner): a CHARTED lake keeps the pinned map; an UNCHARTED lake gets it only when it has access
 * points (launch, dock, marina, campground) to mark. A STREAM gets a map card after its tiles: the R3 reach line, the
 * "Along the river" marks numbered on it with the same numbers in the list under it, the key, "Open on the Info map".
 */
import { ACCESS_CLUSTER_COUNT, ACCESS_CLUSTER_PRIVATE_COUNT, ACCESS_ICON, ACCESS_ICON_CODE, ACCESS_ICONS, ACCESS_IMAGE_PREFIX, ACCESS_KINDS, MAYBE_SUFFIX,
         type AccessIcon, type AccessKind, type AccessPoint } from "./infoAccess";
import { alongTheRiver, type AlongRiver } from "./infoAlong";
import { infoNoun } from "./infoCard";
import { reachDraw, reachWords, type ReachDraw, type ReachWords, type Stem, type StemPoint } from "./infoReach";
import { INFO_CARD_WORDS } from "./infoWords";
import { boxAspect, fitCamera, fitCameraIn } from "./ladder";
import { MAP_KEY } from "./mapKey";
import type { Units } from "./units";
import type { WaterFactsOf } from "./waterFacts";

const AW = INFO_CARD_WORDS.access;

/** The map cards' own words (NEW, for the owner's review; the looks named the link "Open on the Info map"). */
export const INFO_MAP_WORDS = {
  /** the stream map's screen-reader label */
  streamMap: (noun: string) => `Map of this ${noun}: how far sea-run fish swim up, and what is along it`,
  /** the lake map's access key heading, read before its kinds */
  accessKey: "On the map",
  /** the screen-reader label of an UNCHARTED lake's pinned map (M2: there for its access marks; it has no depth lines) */
  lakeAccessMap: "Map of this lake: its public launches, docks and campgrounds",
  /** NEW (T1354): the same with grey marks too (`lakeAccessMapLabel`) */
  lakeAccessMapAndPrivate: "Map of this lake: its public launches, docks and campgrounds, and some that may be private",
  /** NEW (T1354): an uncharted lake whose only marks are grey */
  lakeAccessMapPrivate: "Map of this lake: boat launches, docks or marinas that may be private",
  /** a stream map card whose release files could not be read (a fault, as the lake depth line says it) */
  streamFailed: "This map could not be read. That is a fault, not missing data.",
  /** the card's map reported a failure (its tiles, or the marks read onto it: reach line, numbers, access marks) */
  mapFailed: "Part of this map could not be drawn. That is a fault, not missing data.",
} as const;

/**
 * THE PINNED LAKE MAP, M2: a charted lake always; an uncharted one only with access points to mark. `access` null: the
 * release carries no access positions (an older one): an uncharted lake then has no map, as before.
 */
export function lakeGetsPinnedMap(o: { readonly charted: boolean; readonly access: readonly AccessPoint[] | null }): boolean {
  return o.charted || (o.access?.length ?? 0) > 0;
}

/** The screen-reader label of an UNCHARTED lake's pinned map: what its marks are (T1354: public, grey, or both). */
export function lakeAccessMapLabel(points: readonly AccessPoint[] | null): string {
  const pub = !!points?.some((p) => !p.possibly_private), grey = !!points?.some((p) => p.possibly_private);
  return grey ? (pub ? INFO_MAP_WORDS.lakeAccessMapAndPrivate : INFO_MAP_WORDS.lakeAccessMapPrivate) : INFO_MAP_WORDS.lakeAccessMap;
}

/** The access key under a lake's map: each kind a PUBLIC mark shows, its icon and its name ("sail", "boat launch"); a
 *  possibly private mark is the key's brown line (`accessPrivateKey`), never an ink entry (T1354 review). */
export function accessKey(points: readonly AccessPoint[] | null): { readonly kind: AccessKind; readonly icon: AccessIcon; readonly words: string }[] {
  const pub = (points ?? []).filter((p) => !p.possibly_private);
  return ACCESS_KINDS.filter((k) => pub.some((p) => p.kind === k)).map((k) => ({ kind: k, icon: ACCESS_ICON[k], words: AW.kind[k] }));
}

/** (T1401) The icons the key's "may be private" line draws: those of the possibly private marks on the map, in the key's order. */
export function accessPrivateIcons(points: readonly AccessPoint[] | null): AccessIcon[] {
  const flagged = (points ?? []).filter((p) => p.possibly_private);
  return ACCESS_ICONS.filter((i) => flagged.some((p) => ACCESS_ICON[p.kind] === i));
}

/** (T1354, owner 2026-12-01, T1401 2026-12-04) The key's line for the brown mark, when the map holds one: "may be private". */
export function accessPrivateKey(points: readonly AccessPoint[] | null): string | null {
  return points?.some((p) => p.possibly_private) ? AW.possiblyPrivate.privateKey : null;
}

/** The key's screen-reader line: "On the map: boat launch, campground" (T1354: ", may be private" with a grey mark). */
export function accessKeyLabel(points: readonly AccessPoint[] | null): string {
  const words = [...accessKey(points).map((k) => k.words), accessPrivateKey(points)].filter((w): w is string => !!w);
  return `${INFO_MAP_WORDS.accessKey}: ${words.join(", ")}`;
}

/** An access point's credit: one from OpenStreetMap shows the map's OSM credit beside the key. */
export const accessNeedsOsmCredit = (points: readonly AccessPoint[] | null): boolean => !!points?.some((p) => p.source === "osm");

// ---- the cluster badge, as the map composes it -------------------------------------------------------------------------

/** (T1354) A single mark that may be private (drawn brown, with a "?"), as a map expression. */
export const ACCESS_PRIVATE_MARK = ["to-boolean", ["get", "private"]] as const;
/** (T1354) A cluster of possibly private marks only (drawn brown, wearing their icons), as a map expression. */
export const ACCESS_PRIVATE_CLUSTER = ["==", ["coalesce", ["get", "private"], 0], ["get", "point_count"]] as const;

const MAYBE = ["case", ACCESS_PRIVATE_MARK, MAYBE_SUFFIX, ""];

/** A single mark's image name, as a map expression over its `kind` and `private` (`suffix`: a phone's per-theme name ending). */
export function accessMarkImage(suffix = ""): unknown[] {
  const code = ["match", ["get", "kind"], ...ACCESS_KINDS.flatMap((k) => [k, ACCESS_ICON_CODE[ACCESS_ICON[k]]]), ""];
  return ["concat", ACCESS_IMAGE_PREFIX, code, MAYBE, suffix];
}

/** A cluster's image name, as a map expression over the same sums: the icons of the kinds in it side by side (its PUBLIC
 *  kinds'; a cluster of possibly private marks only wears theirs, brown). Same names as `accessImageName`. */
export function accessClusterImage(suffix = ""): unknown[] {
  const has = (sums: Readonly<Record<AccessKind, string>>, icon: AccessIcon): unknown[] =>
    [">", ["+", ...ACCESS_KINDS.filter((k) => ACCESS_ICON[k] === icon).map((k) => ["coalesce", ["get", sums[k]], 0])], 0];
  const flag = (icon: AccessIcon): unknown[] => ["case", ACCESS_PRIVATE_CLUSTER,
    ["case", has(ACCESS_CLUSTER_PRIVATE_COUNT, icon), ACCESS_ICON_CODE[icon], ""],
    ["case", has(ACCESS_CLUSTER_COUNT, icon), ACCESS_ICON_CODE[icon], ""]];
  return ["concat", ACCESS_IMAGE_PREFIX, ...ACCESS_ICONS.map(flag), ["case", ACCESS_PRIVATE_CLUSTER, MAYBE_SUFFIX, ""], suffix];
}

// ---- the stream's numbers, as the map composes them ------------------------------------------------------------------

/**
 * NUMBERS THAT WOULD TOUCH ARE ONE BADGE (owner: marks never overlap): MapLibre clusters "Along the river"'s numbers as it
 * does the access marks, and a cluster keeps its lowest and highest number (plain JSON, MapLibre's [operator, map
 * expression]); its badge says the run, "4–5", the same numbers the list under the map holds (rows are numbered from the
 * mouth, so marks that close are neighbours on the list).
 */
export const STREAM_MARK_CLUSTER_PROPERTIES = { lo: ["min", ["get", "n"]], hi: ["max", ["get", "n"]] } as const;

/** NEW: a cluster's numbers, "4–5" (one number: itself). */
export const streamMarkRange = (lo: number, hi: number): string => (lo === hi ? String(lo) : `${lo}\u2013${hi}`);

/** `streamMarkRange` as a map expression over a cluster's `lo` / `hi`. */
export function streamMarkClusterText(): unknown[] {
  const lo = ["to-string", ["get", "lo"]], hi = ["to-string", ["get", "hi"]];
  return ["case", ["==", ["get", "lo"], ["get", "hi"]], lo, ["concat", lo, "\u2013", hi]];
}

// ---- the stream's map card ---------------------------------------------------------------------------------------------

/** A numbered mark on the stream's map: its row's number, where it stands. */
export interface StreamMark { readonly n: number; readonly at: StemPoint }

export interface StreamMapView {
  /** the water's noun ("river", "creek"; core `infoNoun`) */
  readonly noun: string;
  /** what the map draws of the reach (null: nothing: no answer, both "none", a limit the model put off the main stem) */
  readonly reach: ReachDraw | null;
  /** the R3 sentences, MODELLED said in `note`, the dam below (null: the model answered neither fish) */
  readonly words: ReachWords | null;
  /** "Along the river", numbered (null: nothing listed) */
  readonly along: AlongRiver | null;
  /** the rows placed on the stem: their numbers stand on the map */
  readonly marks: readonly StreamMark[];
  /**
   * Whether the card draws its map: only when there is something ON it (a reach shade or a placed number). A stream
   * with words or a list and nothing to draw shows the words and the list alone (AGENTS 32: the map would claim nothing).
   */
  readonly map: boolean;
  /** the key's MODELLED tag (said beside the reach legend; the legend itself is `reach.legend`) */
  readonly modelled: string;
}

/**
 * THE STREAM'S MAP CARD, from the water's facts and its main stem (`mainStem`, null: not measured — nothing placed, the
 * list and words still said). Null: nothing at all to say (no reach answer, nothing along the river): no card.
 */
export function streamMapView(facts: WaterFactsOf | null, o: { readonly stem: Stem | null; readonly lakeName: (ord: number) => string | null; readonly units: Units;
    /** (T1869) the river's km below the B.C. border (`kmFromMouth`) */ readonly outsideKm?: number }):
    StreamMapView | null {
  if (!facts) return null;
  const noun = infoNoun("stream", facts.stream);
  const words = reachWords(facts.reach, noun, o.outsideKm);
  const along = alongTheRiver(facts, { lakeName: o.lakeName, stem: o.stem, units: o.units, ...(o.outsideKm !== undefined ? { outsideKm: o.outsideKm } : {}) });
  if (!words && !along) return null;
  const reach = o.stem ? reachDraw(facts.reach, o.stem) : null;
  const marks = (along?.rows ?? []).flatMap((r) => (r.at ? [{ n: r.n, at: r.at }] : []));
  return { noun, reach, words, along, marks, map: reach !== null || marks.length > 0, modelled: INFO_CARD_WORDS.modelled };
}

/**
 * (T1332, owner 2026-11-30: "lock the bbox of the map around the waterbody") WHAT AN INFO CARD'S MAP IS HELD TO. The card
 * frames its water with `fitCamera(box, maxZoom, width, height, pad)`; the lock is THAT VIEW drawn at the card's widest
 * (`INFO_MAP_WIDEST` px by its height, same centre, same zoom), then doubled (half its span again on every side), with a
 * zoom-out floor one level under the fit. So the fitted view lies inside the box on any card up to the widest, whatever
 * the water's shape (a box shaped from the water alone cut the ends off a long east-west lake), and the map stops around
 * the water: on the web the whole view stays in the box; a phone's binding holds the camera's centre in it, and both stop
 * zooming out at `minZoom`.
 */
export const INFO_MAP_WIDEST = 800;
export interface InfoMapLock { readonly box: readonly [number, number, number, number]; readonly minZoom: number }
const worldY = (lat: number) => (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2;
const worldLat = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
export function infoMapLock(box: readonly [number, number, number, number],
                            fit: { readonly maxZoom: number; readonly width: number; readonly height: number; readonly pad: number }): InfoMapLock {
  return infoMapLockAt(fitCamera(box, fit.maxZoom, fit.width, fit.height, fit.pad), fit.height, fit.width);
}
/** The lock for a camera already worked out (`infoMapLock`'s second half): `height` is the map's height, px; `width` its own where that is wider
 *  than any card (T2105: the Facts map beside the card fills a large monitor, and a box narrower than it cuts the lake's ends off). */
export function infoMapLockAt(cam: { readonly lon: number; readonly lat: number; readonly zoom: number }, height: number, width = 0): InfoMapLock {
  const perPx = 1 / (512 * 2 ** cam.zoom);                              // world (0..1) per px at the fitted zoom
  const cx = (cam.lon + 180) / 360, cy = worldY(cam.lat);
  const hw = Math.max(INFO_MAP_WIDEST, width) * perPx, hh = height * perPx;          // the widest view's half-span, doubled
  return {
    box: [(cx - hw) * 360 - 180, Math.max(worldLat(Math.min(cy + hh, 1)), -85), (cx + hw) * 360 - 180, Math.min(worldLat(Math.max(cy - hh, 0)), 85)],
    minZoom: cam.zoom - 1,
  };
}

// ---- the lake's Facts map: its words, its height and its frame (T1362) ---------------------------------------------------

/** The Facts map's least and greatest height on a phone, px (T2197, jasij 2027-01-02: "facts map is too small"), and its one height in a low window. */
export const FACTS_MAP_HEIGHT = { min: 250, max: 330, low: 160 } as const;
/** (T2214, jasij 2027-01-02 "Yes, put it in") A screen lower than this, px, is a small phone's: there the map and the key under it take no more than this part of its height, and stay on top. */
const SMALL_SCREEN = 700, SMALL_SHARE = 0.4;
/** The map itself is never lower, or it shows no lake: with the largest text and a key of many rows the two then take more than their part. */
const LEAST = 120;
/** What the map and its key may take together on a screen this high, px; null: a screen with room or not known yet, or a low window, whose map scrolls. */
export const factsMapMost = (screen: number, low: boolean): number | null => (low || !screen || screen >= SMALL_SCREEN ? null : Math.floor(screen * SMALL_SHARE));
/** What is left of it for the map over a key this high. */
export const factsMapOver = (most: number | null, key: number): number | null => (most === null ? null : Math.max(LEAST, most - key));
/** One entry of the key under the map: its words, and its mark's own size, px. */
export interface FactsKeyMark { readonly words: string; readonly mark: number; readonly high: number }
const ICON = 24, MAYBE_PAD = 11;   // an access icon; the room round brown ones for their "?" (`map` `accessGroupSize`)
/** The entries under a river's map: how far fish swim, and always the one that names closed land (T2211): it comes and goes with the map, whose height never moves for it. */
export const streamKeyMarks = (legend: readonly string[]): FactsKeyMark[] =>
  [...legend.map((words) => ({ words, mark: ICON, high: ICON })), { words: MAP_KEY.land.closed, mark: 48, high: 28 }];
/** The entries under a lake's map: its depth colours with the longest depth they can say, its access marks, and the brown ones. */
export function lakeKeyMarks(points: readonly AccessPoint[] | null, depths: boolean): FactsKeyMark[] {
  const own = accessPrivateKey(points);
  return [...(depths ? [{ words: "000+ ft", mark: 84, high: 12 }] : []), ...accessKey(points).map((k) => ({ words: k.words, mark: ICON, high: ICON })),
          ...(own ? [{ words: own, mark: ICON * accessPrivateIcons(points).length + MAYBE_PAD, high: ICON + MAYBE_PAD }] : [])];
}
/** The height of the key under the map, px: its entries in rows across `width`, as `ui-native` `MapKeys` lays them. Told from the words, so the map never changes its height once drawn. */
export function factsKeyHeight(marks: readonly FactsKeyMark[], o: { readonly width: number; readonly edge: number; readonly scale: number }): number {
  if (!marks.length) return 0;
  const room = o.width - 2 * o.edge, GAP = 16, BESIDE = 4, LETTER = 7.5 * o.scale, LINE = 18 * o.scale;
  const rows: number[] = [];
  let x = 0;
  for (const m of marks) {
    const words = m.words.length * LETTER, w = Math.min(room, m.mark + BESIDE + words);
    const high = Math.max(m.high, LINE * Math.ceil(words / (room - m.mark - BESIDE)));   // words wider than the row go on a next line
    if (x > 0 && x + GAP + w <= room) { rows[rows.length - 1] = Math.max(rows[rows.length - 1]!, high); x += GAP + w; } else { rows.push(high); x = w; }
  }
  return Math.ceil(rows.reduce((a, b) => a + b, 0) + (rows.length - 1) * 4 + 18);
}
/** What the two corner pieces take: the name chip's own height (44 px), and half of it for the credits row. */
export const FACTS_MAP_PIECE = 44;
/** The rest of the top row: the map's own switch (Map | Satellite | Chart) is this much lower than a name chip's row. */
const SWITCH = 30;
/** What the name chip takes at the left of a low window's map, px: "Okanagan Lake" is 148 wide. A longer name lies over the map, as it does upright. */
export const FACTS_MAP_NAME = 148;

type Box = readonly [number, number, number, number];
/**
 * (T1829) THE LAKE AND ITS MARKS IN ONE BOX: a launch or a campground can stand outside the lake's own box, and the key then named a mark the
 * opened map did not show (45 of 870 lakes). The map opens on, and is held to, this box; the whole lake is always in it.
 */
export function boxWithMarks(box: Box, points: readonly Pick<AccessPoint, "lon" | "lat">[] | null): Box {
  return (points ?? []).reduce<Box>((b, p) => [Math.min(b[0], p.lon), Math.min(b[1], p.lat), Math.max(b[2], p.lon), Math.max(b[3], p.lat)], box);
}

export interface FactsMapFrame {
  /** the map's height, px */
  readonly height: number;
  /** where it looks and how close (`fitCameraIn`) */
  readonly camera: { readonly lon: number; readonly lat: number; readonly zoom: number };
  /** the room kept clear of the lake: the chip above, the credits below, `edge` at the sides */
  readonly room: { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number };
}

/**
 * (T1362, owner 2026-12-04 "A: all four ideas") THE FACTS MAP'S HEIGHT AND FRAME FROM THE LAKE'S SHAPE. The map is `width`
 * wide; the lake is fitted across the width left inside `edge` at both sides (`inner`), so on screen it is `inner` wide and
 * `inner x (its height over its width)` tall (that ratio is the box's, Mercator, the same at every zoom). The map is that
 * tall plus the room the chip (top) and the credits row (bottom) take, held between `FACTS_MAP_HEIGHT.min` and `.max`: a tall
 * lake gets a tall map, a long one a short map. The camera frames the lake in what the room leaves, never closer than
 * `maxZoom` (a pond is not blown up to fill the map). In a `low` window (T1817: a phone browser held sideways) it is always
 * `low`, so the first facts show under it. Room at the top and bottom would leave 40 px of those 160 for the water, and half of
 * B.C. round it (r52-others-3): the room is then at the sides, where such a window has it to spare, unless that shows the water smaller.
 */
export function factsMapFrame(box: readonly [number, number, number, number],
                              o: { readonly width: number; readonly edge: number; readonly maxZoom: number; readonly low?: boolean; /** the most the map may take, px (`factsMapOver`) */ readonly most?: number | null }): FactsMapFrame {
  const H = FACTS_MAP_HEIGHT, room = { top: o.edge + FACTS_MAP_PIECE + (o.low ? 0 : SWITCH), right: o.edge, bottom: o.edge + FACTS_MAP_PIECE / 2, left: o.edge };
  const framed = (r: FactsMapFrame["room"]): FactsMapFrame => {
    const wanted = Math.max(1, o.width - r.left - r.right) * boxAspect(box) + r.top + r.bottom;
    const height = o.low ? H.low : Math.round(Math.min(o.most ?? H.max, H.max, Math.max(H.min, wanted)));
    return { height, camera: fitCameraIn(box, o.maxZoom, o.width, height, r), room: r };
  };
  const upright = framed(room);
  if (!o.low && upright.height >= H.min) return upright;
  const half = FACTS_MAP_PIECE / 2;                 // a mark at the water's very end is drawn whole
  const sides = { top: half, right: o.edge + FACTS_MAP_PIECE + half, bottom: half, left: o.edge + FACTS_MAP_NAME + half };
  if (o.width - sides.left - sides.right < 1) return upright;
  const beside = framed(sides);
  return beside.camera.zoom > upright.camera.zoom ? beside : upright;
}

/**
 * (T1506) THE FACTS MAP SEEN THROUGH A WINDOW: the browse map is shown through the card's map slot, so it is the whole screen's
 * size and the lake is framed in the slot's part of it. Same frame as the card's own map (`factsMapFrame`: the same room
 * kept clear, the same zoom), centred in the slot; `slot.top` and `slot.height` are the slot's place in the map, px. The lock is
 * the card's, drawn round that camera at the map's whole height.
 */
export function factsWindowFit(box: readonly [number, number, number, number],
                               o: { readonly maxZoom: number; readonly mapWidth: number; readonly mapHeight: number;
                                    readonly slot: { readonly top: number; readonly height: number };
                                    readonly room: FactsMapFrame["room"];
                                    /** (T1506) the browse map's zoom now: kept when the lake fits the slot at it (a pan only), else the closest zoom that fits */
                                    readonly keepZoom?: number }):
    { camera: { lon: number; lat: number; zoom: number }; lock: InfoMapLock } {
  const room = { top: o.slot.top + o.room.top, left: o.room.left, right: o.room.right,
                 bottom: Math.max(0, o.mapHeight - o.slot.top - o.slot.height) + o.room.bottom };
  const camera = fitCameraIn(box, o.maxZoom, o.mapWidth, o.mapHeight, room, o.keepZoom);
  return { camera, lock: infoMapLockAt(camera, o.mapHeight, o.mapWidth) };
}
