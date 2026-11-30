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
import { ACCESS_CLUSTER_COUNT, ACCESS_KINDS, type AccessKind, type AccessPoint } from "./infoAccess";
import { alongTheRiver, type AlongRiver } from "./infoAlong";
import { infoNoun } from "./infoCard";
import { reachDraw, reachWords, type ReachDraw, type ReachWords, type Stem, type StemPoint } from "./infoReach";
import { INFO_CARD_WORDS } from "./infoWords";
import type { WaterFactsOf } from "./waterFacts";

const AW = INFO_CARD_WORDS.access;

/** The map cards' own words (NEW, for the owner's review; the looks named the link "Open on the Info map"). */
export const INFO_MAP_WORDS = {
  open: "Open on the Info map",
  /** the link's second line, the water's noun ("river", "creek") */
  openHint: (noun: string) => `The whole ${noun} on the big map, with its fish runs`,
  /** the stream map's screen-reader label */
  streamMap: (noun: string) => `Map of this ${noun}: how far sea-run fish get up, and what is along it`,
  /** the lake map's access key heading, read before its kinds */
  accessKey: "On the map",
  /** the screen-reader label of an UNCHARTED lake's pinned map (M2: there for its access marks; it has no depth lines) */
  lakeAccessMap: "Map of this lake: its public launches, docks and campgrounds",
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

/** NEW (the looks' key: "B boat launch", "C campground"): the letter a single access mark wears on the map. */
export const ACCESS_LETTER: Readonly<Record<AccessKind, string>> = { launch: "B", dock: "D", marina: "M", camp: "C" };

/** The access key under a lake's map: each kind shown, its letter and its name ("B", "boat launch"). */
export function accessKey(points: readonly AccessPoint[] | null): { readonly kind: AccessKind; readonly letter: string; readonly words: string }[] {
  if (!points?.length) return [];
  return ACCESS_KINDS.filter((k) => points.some((p) => p.kind === k)).map((k) => ({ kind: k, letter: ACCESS_LETTER[k], words: AW.kind[k] }));
}

/** An access point's credit: one from OpenStreetMap shows the map's OSM credit beside the key. */
export const accessNeedsOsmCredit = (points: readonly AccessPoint[] | null): boolean => !!points?.some((p) => p.source === "osm");

// ---- the cluster badge, as the map composes it -------------------------------------------------------------------------

/** A cluster's letters (the icons its badge draws: "BC"), as a map expression over the same sums. */
export function accessClusterLetters(): unknown[] {
  return ["concat", ...ACCESS_KINDS.map((k) => ["case", [">", ["coalesce", ["get", ACCESS_CLUSTER_COUNT[k]], 0], 0], ACCESS_LETTER[k], ""])];
}

/** A single mark's letter, as a map expression over its `kind`. */
export function accessMarkLetter(): unknown[] {
  return ["match", ["get", "kind"], ...ACCESS_KINDS.flatMap((k) => [k, ACCESS_LETTER[k]]), ""];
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
export function streamMapView(facts: WaterFactsOf | null, o: { readonly stem: Stem | null; readonly lakeName: (ord: number) => string | null }):
    StreamMapView | null {
  if (!facts) return null;
  const noun = infoNoun("stream", facts.stream);
  const words = reachWords(facts.reach, noun);
  const along = alongTheRiver(facts, { lakeName: o.lakeName, stem: o.stem });
  if (!words && !along) return null;
  const reach = o.stem ? reachDraw(facts.reach, o.stem) : null;
  const marks = (along?.rows ?? []).flatMap((r) => (r.at ? [{ n: r.n, at: r.at }] : []));
  return { noun, reach, words, along, marks, map: reach !== null || marks.length > 0, modelled: INFO_CARD_WORDS.modelled };
}

/**
 * (T1332, owner 2026-11-30: "lock the bbox of the map around the waterbody") THE BOX AN INFO CARD'S MAP IS HELD TO: the
 * water's box [w, s, e, n] first widened (or heightened) to the SHAPE of the card's map at its widest (`INFO_MAP_WIDEST`
 * by `heightPx`, in the map's own Mercator measure), then given half its span again on every side (at least
 * `MIN_LOCK_PAD` degrees). A long, narrow lake in a wide, short card would otherwise be held to a box narrower than the
 * view that fits it, and the map would zoom in to obey (seen on Chehalis Lake). A pan or a zoom out stops around the water.
 */
export const MIN_LOCK_PAD = 0.01;
/** The widest an Info card's map is drawn, px (a tablet's column): the lock is shaped for it, so a narrower card fits too. */
export const INFO_MAP_WIDEST = 800;
const mercY = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;
const mercLat = (y: number) => (360 / Math.PI) * Math.atan(Math.exp((y * Math.PI) / 180)) - 90;
export function infoMapLock(box: readonly [number, number, number, number], heightPx: number):
    readonly [number, number, number, number] {
  const [w, s, e, n] = box;
  const aspect = INFO_MAP_WIDEST / heightPx;
  const cx = (w + e) / 2, cy = (mercY(s) + mercY(n)) / 2;
  let dx = e - w, dy = mercY(n) - mercY(s);
  if (dx < dy * aspect) dx = dy * aspect; else dy = dx / aspect;
  const px = Math.max(dx, 2 * MIN_LOCK_PAD), py = Math.max(dy, 2 * MIN_LOCK_PAD);   // the span, then half of it each side
  return [cx - px, Math.max(mercLat(cy - py), -85), cx + px, Math.min(mercLat(cy + py), 85)];
}
