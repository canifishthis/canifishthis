/**
 * (T1411 step 2, PR 2) SAVING A SATELLITE CORRIDOR: the owner's pick B (2026-12-05), its save flow as the proposal drew it
 * (`tickets/T1411-files/corridors-proposal.md`, "Save (shared with B and C)"):
 *
 *   WINDOW   "Save satellite for offline" on the water's Map tab opens the window under the map (the owner's pick A,
 *            2026-12-06, "drag the rings"): the river drawn on the map with two rings dragged along it, "From 8 km to 21
 *            km", "14 km of 39 km" (`./corridorStretch.ts`); Standard / Close-up, each with the same spot's picture;
 *            "About N MB on this device. Parts you already saved are not downloaded again."; Download (`corridorSaveVM`).
 *   SIZE     the engine's own unit is the TILE PACK (Mapbox: "Tile packs", docs.mapbox.com/android/maps/guides/offline/
 *            concepts). MEASURED for Mapbox Satellite on the test phone: the z11-13 band is fetched by whole z11 tiles,
 *            the z14-15 band by whole z12 tiles. A corridor fetches every pack its outline touches; a pack another saved
 *            corridor holds is not fetched again. The Maps SDK gives no size before a download (@rnmapbox/maps 10.3.19
 *            has no estimate), so the size is the new packs times each band's measured bytes (`corridorEstimate`).
 *   LIMIT    the SDK refuses more than `PACK_LIMIT` unique packs over every region: the window says so before a download
 *            (`refused`), and an engine refusal is a failed row, reported.
 *   RECORD   what the phone keeps of a corridor is the engine's own region and, in its metadata, this record
 *            (`corridorRecord` / `corridorFromRecord`): ONE source of truth, so an app restart lists exactly what the
 *            engine holds (no second list to drift from it).
 *   ROWS     More > Offline maps, "Satellite by area": each corridor's row (`corridorRegions`).
 *
 * A phone's only, as `./corridors.ts` (reached through `@app/core/corridor-save`, from `native` files alone).
 */
import { megabytes } from "./install";
import { waterNoun } from "./regs/words";
import type { ImageryRegion } from "./offline";
import { stretchWords, type Stretch } from "./corridorStretch";
import { releaseBox } from "./partBox";
export * from "./corridorStretch";
import { CORRIDOR_HALF_WIDTH_M, CORRIDOR_ZOOMS, corridorHolds, corridorOnScreen, corridorShape, corridorShapeSlowly, segmentInBox, filledOutline, type Bbox, type Corridor, type CorridorDetail, type CorridorPart,
         type CorridorStretch, type LonLat, type MultiPolygonCoords } from "./corridors";

// ---- the words ------------------------------------------------------------------------------------------------------

/** The save window's and the rows' words (plain, short: an English-second-language reader, owner 2026-11-30). The window's
 *  were drawn in the proposal the owner picked from; the ones marked NEW are this build's, a proposal until he says yes. */
export const CORRIDOR_SAVE_WORDS = {
  /** the Map tab's button, and the window's title */
  open: "Save satellite for offline",
  /** (pick A, 2026-12-06) the window's head under the map: "Save satellite for offline · Mamquam River" */
  head: (name: string) => `Save satellite for offline · ${name}`,
  cancel: "Cancel",
  /** a lake has no rings: the whole of it is saved */
  whole: (noun: string) => `Whole ${noun}`,
  detail: "Detail",
  /** (owner's pick A, 2026-12-06 "Side by side") over the two pictures, each of which is the choice */
  pick: "The same spot, zoomed in. Tap one.",
  /** a detail's choice to a screen reader: "Standard, about 22.6 MB. Bends, roads and trails" */
  detailLabel: (name: string, size: string, note: string) => `${name}${size ? `, ${size}` : ""}. ${note}`,
  details: {
    standard: { name: "Standard", note: "Bends, roads and trails" },
    closeup: { name: "Close-up", note: "Gravel bars and fast water" },
  } satisfies Record<CorridorDetail, { name: string; note: string }>,
  about: (size: string) => `about ${size}`,
  size: (size: string) => `About ${size} on this device`,
  shared: "Parts you already saved are not downloaded again.",
  /** NEW: every pack it needs is already on the phone (Download is greyed: nothing to fetch) */
  held: "It is already on this device.",
  /** NEW: the size is being found (the river's lines are read from the map) */
  sizing: "Finding the size…",
  /** NEW (owner 2026-12-06 "A: the chosen river, live"): under a detail's picture when Mapbox's satellite cannot be reached */
  pictureFailed: "The picture did not load. Check your internet.",
  /** (T1531, NEW) in each picture's place while the river's lines are read from the map (the pictures look at a point of it) */
  finding: "Finding the river on the map…",
  /** NEW: its lines could not be read from the map (reported) */
  unread: "The app could not read this water from the map. This is an error in the app.",
  note: "Saved satellite works with no internet. Remove it any time in More, Offline maps.",
  /** (T1958, the owner's words, 2026-12-25) not saved, and every picture of it came with another water */
  shares: "0 MB, uses pictures you already have",
  download: "Download",
  /** the rows' names and notes: "Cowichan River · whole river", "Standard detail · 45 km" */
  partWords: {
    whole: (noun: string) => `whole ${noun}`,
    lowest: (km: number) => `lowest ${km} km`,
    highest: (km: number) => `highest ${km} km`,
    middle: (km: number) => `${km} km part`,
    /** NEW: a part of a lake (a shore has no length a reader asks for) */
    lake: (noun: string) => `part of the ${noun}`,
  },
  detailNote: (detail: string) => `${detail} detail`,
  km: (km: number) => `${km} km`,
  /** NEW: a saved area whose record the app cannot read (reported): its row's name, so it can be removed */
  unreadArea: "Unknown satellite area",
  /** NEW (owner 2026-12-06 "make sure users can get back to section picking map from download map in the map card"): the
   *  Map tab's card once a part of this water is saved */
  saved: {
    kept: (what: string) => `Satellite saved: ${what}`,
    coming: (what: string) => `Satellite still downloading: ${what}`,
    /** the button that opens the rings again on the part saved */
    again: "Choose another part",
    /** in the window opened by it: what happens to the part saved */
    replaces: "When the new part is saved, the old part is removed.",
  },
} as const;

// ---- a corridor's part and length -----------------------------------------------------------------------------------

/** Metres per degree of latitude, and of longitude at the equator (as `./corridors.ts`). */
const M_LAT = 110_540, M_LON = 111_320;

/** The lines' length, km (each segment flat at its own latitude: exact to well under 1% at a river's scale). */
export function linesKm(lines: readonly (readonly LonLat[])[]): number {
  let m = 0;
  for (const line of lines)
    for (let i = 1; i < line.length; i++) {
      const [x0, y0] = line[i - 1]!, [x1, y1] = line[i]!;
      const k = M_LON * Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
      m += Math.hypot((x1 - x0) * k, (y1 - y0) * M_LAT);
    }
  return m / 1000;
}

/** Whole km for a row, never 0 (a short part is "1 km"). */
export const wholeKm = (km: number): number => Math.max(1, Math.round(km));

/** A corridor's part in words: "whole river", "lowest 12 km", "part of the lake". */
export function corridorPartWords(c: Pick<Corridor, "noun" | "part" | "km" | "area" | "stretch">): string {
  const W = CORRIDOR_SAVE_WORDS.partWords;
  // (T1958) a part of a river by its name: "4 km part" did not say which
  if (c.area?.name) return c.stretch && c.km !== null ? `${c.area.name}, ${W.middle(c.km)}` : c.area.name;
  if (c.part === "whole") return W.whole(c.noun);
  if (c.km === null) return W.lake(c.noun);
  return W[c.part](c.km);
}

/** What was saved of a water: the stretch between the rings, else its part or the whole of it. */
const savedWords = (c: Corridor): string =>
  c.stretch ? stretchWords([c.stretch.from, c.stretch.to], c.stretch.total, c.noun).range : corridorPartWords(c);

/** (T1958) A saved water by name, and which part of it: "Stamp River (Robertson Creek Hatchery to Great Central Lake)". */
export const corridorTitle = (c: Pick<Corridor, "name" | "area">): string => (c.area?.name ? `${c.name} (${c.area.name})` : c.name);

/** (T1411, owner 2026-12-06) The Map tab's card once satellite of this water is saved: what is saved, and the button that
 *  opens the rings again on it. Of the water's corridors the newest one not failed (a new part downloading is said over
 *  the one it replaces). Null: none saved. */
export interface CorridorSavedVM {
  /** "Satellite saved: From 10 km to 28 km", "Satellite still downloading: whole river" */
  readonly line: string;
  /** "Choose another part"; null: a lake (no part to choose) */
  readonly again: string | null;
  /** the corridor the rings open on, and its detail: the new part replaces it */
  readonly id: string;
  readonly detail: CorridorDetail;
  /** where the rings open: the saved stretch, km; null: the whole river (saved whole, or before stretches were kept) */
  readonly start: CorridorStretch | null;
}

export function corridorSavedVM(corridors: readonly Corridor[], item: string, scope: CorridorHere | null = null): CorridorSavedVM | null {
  const c = [...corridors].reverse().find((x) => x.item === item && !x.unread && x.state !== "failed" && corridorIsHere(x, scope));
  if (!c) return null;
  const W = CORRIDOR_SAVE_WORDS.saved;
  const what = savedWords(c);
  return { line: (c.state === "kept" ? W.kept : W.coming)(what), again: c.km === null ? null : W.again, id: c.id,
           detail: c.detail, start: c.stretch ?? null };
}

/** What the water is called in a corridor's words ("river", "lake"): `waterNoun`'s page form. */
export const corridorNoun = (kind: string): string => waterNoun(kind, "page");

// ---- what the window works on ---------------------------------------------------------------------------------------

/**
 * (T2158, owner 2026-12-30: "can't it always just be the full river and you slide the ends") THE SAVE WINDOW WORKS ON THE WHOLE RIVER, of one part or of
 * many; one of many is read part by part, each in its own box (`useCorridorSave.native.tsx`: read in one, the Fraser's read never ended, T1531). A LAKE of
 * several parts (Kootenay, Williston: each arm a water of its own) is saved by the part open, as before: it has no ends to make it smaller by.
 * The part open on the Map tab: what is saved is told by it (`corridorIsHere`). `key` names it in what an app before T2158 saved.
 */
export interface CorridorScope {
  /** "whole", or "part:<its sections>" */
  readonly key: string;
  readonly sections: readonly number[];
  readonly box: Bbox;
  /** a part of a water of several parts: its km run from the part's lower end, not from the mouth */
  readonly part: boolean;
}

/** A part's key in what is saved of it: its sections. */
export const corridorPartKey = (sids: readonly number[]): string => `part:${[...sids].sort((a, b) => a - b).join(".")}`;

export function corridorScope(w: { readonly sections: readonly number[]; readonly box: Bbox;
                                   readonly partSids: readonly (readonly number[])[];
                                   readonly selected: readonly number[]; readonly partBox: Bbox | null }): CorridorScope {
  if (w.partSids.length <= 1 || !w.partBox || !w.selected.length)
    return { key: "whole", sections: w.sections, box: w.box, part: false };
  const sections = [...w.selected].sort((a, b) => a - b);
  return { key: corridorPartKey(sections), sections, box: w.partBox, part: true };
}

/** The part open on the page: its scope and the name the page gives it ("" where it has none). */
export interface CorridorHere extends Pick<CorridorScope, "key" | "box" | "part"> { readonly name: string }

/**
 * (T1958, Dawson 2026-12-25, isbug-r72-saved-3) IS THIS CORRIDOR OF THE PART OPEN? One part of the Stamp saved, every other part of it showed the tick.
 * By the part it was saved from: its name; without one (app 1.0.0) its key, and only where its outline lies in this part's box, since a release numbers the
 * sections anew and the old numbers can be another part's (T2129: 30 of 1,804 parts, Stamp, Somass, Campbell). One saved before that was kept: the whole water, or
 * (T2009) where the part's box is the one the release makes of its outline (`releaseBox`). Room: a tenth of the part's box, 30 to 600 m. Over the 1,338 parts
 * of the staging release that tells 1,331 as their own and none as another's.
 */
export function corridorIsHere(c: Corridor, here: CorridorHere | null): boolean {
  if (!here?.part) return true;
  const key = c.area?.key ?? c.stretch?.of;
  if (key !== undefined && key !== "whole" && c.area?.name && here.name) return c.area.name === here.name;
  if (key !== undefined && key !== "whole" && key !== here.key) return false;
  if (key === undefined || key === "whole") {
    if (c.part === "whole") return true;
    // (T2158) a stretch of the whole river is of the parts it was saved with, by name, as below; its outline must lie in the part's box too
    // (another part can bear the name). A box alone never tells: other parts of a bending river run through it
    if (c.stretch) return !!c.parts?.some((p) => (p.name && here.name ? p.name === here.name : p.key === here.key)) && corridorOnScreen(c, here.box);
  }
  const [w, s, e, n] = here.box, x = M_LON * Math.cos((s * Math.PI) / 180);
  const room = Math.max(30, Math.min(600, Math.hypot((e - w) * x, (n - s) * M_LAT) / 10));
  const over = releaseBox(c.shape.flatMap((poly) => poly[0]!), CORRIDOR_HALF_WIDTH_M).map((v, i) => (v - here.box[i]!) * (i % 2 ? M_LAT : x));
  // the part's own number: a stretch of it lies anywhere inside its box; else the box must be the part's own
  if (key === here.key) return over[0]! >= -room && over[1]! >= -room && over[2]! <= room && over[3]! <= room;
  return over.every((m) => Math.abs(m) <= room);
}

/** Where the ends open: the saved stretch where its km run along the whole water, else (cut from one part alone, before T2158) the whole of it (null). */
export const wholeStart = (saved: CorridorStretch | null): CorridorStretch | null => (saved && (saved.of ?? "whole") === "whole" ? saved : null);

/**
 * (T2158) DOES A NEW SAVE TAKE THE PLACE OF THE ONE IT WAS OPENED FROM? Asked of a river of several parts (elsewhere it always does): the old goes only
 * where the two have at least half of the shorter one in common (T1958: another part of a river never took the first one's place), of one an older app saved
 * half of the OLD one (known by its outline alone, it reaches into the next km: a stretch of 1 km beside it would be half in it), and never a Close-up for a Standard. `stem`: the new one's river without its side channels, which can lie beside the old one.
 */
export function corridorReplaces(old: Corridor, next: { readonly detail: CorridorDetail; readonly at: Stretch; readonly total: number; readonly stem: readonly (readonly LonLat[])[] }): boolean {
  if (old.detail === "closeup" && next.detail === "standard") return false;
  // the whole river holds any part of it
  if (old.part === "whole" || (next.at[0] === 0 && next.at[1] === next.total)) return true;
  // the km of both run along the same river: no need to look at the outline
  const was = wholeStart(old.stretch ?? null);
  if (was && Math.abs(was.total - next.total) < 1) return Math.min(was.to, next.at[1]) - Math.max(was.from, next.at[0]) >= Math.min(was.to - was.from, next.at[1] - next.at[0]) / 2;
  let km = 0;
  for (const l of next.stem) {
    let had = false;
    for (let i = 0; i < l.length; i++) {
      const has = corridorHolds(old, l[i]!);
      if (has && had) km += linesKm([[l[i - 1]!, l[i]!]]);
      had = has;
    }
  }
  return old.km !== null && km >= old.km / 2;
}

/** A corridor's outline and length, from its lines (`@app/map/corridors` `corridorLines`); null: no line to widen.
 *  The outline does not depend on the detail: one piece serves both of the window's estimates. (T1749) `lake`: the lines
 *  are a shore, and the water inside it is saved too. */
export interface CorridorPiece {
  readonly shape: MultiPolygonCoords;
  readonly box: Bbox;
  readonly km: number;
  /** a point ON the river (the middle of its longest line): where the window's two pictures look */
  readonly at: LonLat;
}

/** A point on the river: the middle vertex of the longest line (null: no line). */
export function riverPoint(lines: readonly (readonly LonLat[])[]): LonLat | null {
  let best: readonly LonLat[] | null = null, bestKm = -1;
  for (const l of lines) {
    const km = linesKm([l]);
    if (l.length && km > bestKm) { best = l; bestKm = km; }
  }
  return best && best[Math.floor(best.length / 2)]!;
}

export function corridorPiece(lines: readonly (readonly LonLat[])[], { lake = false } = {}): CorridorPiece | null {
  const got = corridorShape(lines, { filled: lake }), at = riverPoint(lines);
  return got && at && { ...got, km: linesKm(lines), at };
}

/** (T2158) `corridorPiece`, worked out with pauses in which the phone draws and takes a tap (`go`; false: no longer wanted, null back). */
export async function corridorPieceSlowly(lines: readonly (readonly LonLat[])[], { lake = false }: { readonly lake?: boolean }, go: () => Promise<boolean>):
    Promise<CorridorPiece | null> {
  const got = await corridorShapeSlowly(lines, { filled: lake }, go), at = riverPoint(lines);
  return got && at && { ...got, km: linesKm(lines), at };
}

/**
 * (owner's pick A, 2026-12-06 "Side by side") THE TWO PICTURES OF THE DETAILS look at the same spot at the same camera zoom,
 * each drawn only from the tiles its detail saves (`corridorPictureTiles`): past them the engine stretches the last tiles,
 * as the saved satellite looks offline. Zoom 16 is how close an angler looks at a river: past both details' last tiles (13,
 * 15), so each picture shows the sharpness to expect (T1505).
 */
export const CORRIDOR_PICTURE_ZOOM = 16;
/** (T1531) How long a detail's live picture may take to draw before it has failed, ms: a slow phone line, and the close-up's
 *  deeper tiles (review: on Android only the map's idle counts as drawn, `CorridorPicture`). */
export const PICTURE_WAIT_MS = 30_000;

/** (T1531, W46) The report of a live picture that failed: the engine's error, or not drawn within `PICTURE_WAIT_MS`. */
export function corridorPictureFailure(detail: CorridorDetail, at: LonLat, why: "error" | "slow"): Error {
  const what = why === "error" ? "the engine could not load it" : `not drawn in ${PICTURE_WAIT_MS / 1000} s`;
  return new Error(`corridor picture (${detail}) at ${at.join(",")}: ${what} (corridors/native/LivePicture.tsx)`);
}

/** The sharpest tile zoom a detail's picture is drawn from: the sharpest it saves (`CORRIDOR_ZOOMS` `maxZoom`). */
export const corridorPictureTiles = (d: CorridorDetail): number => CORRIDOR_ZOOMS[d].maxZoom;

/** The corridor a Download starts: the piece, the water and the reader's choices; its size the whole of its packs. `km`:
 *  the river's length the reader was shown for it (the stretch between the rings, `./corridorStretch.ts`); absent, the
 *  piece's own lines' length. A lake has none. */
export function corridorOf(p: CorridorPiece, i: { readonly id: string; readonly item: string; readonly name: string;
    readonly kind: string; readonly part: CorridorPart; readonly detail: CorridorDetail; readonly km?: number;
    readonly stretch?: CorridorStretch | null; readonly replaces?: string | null; readonly area?: Corridor["area"]; readonly parts?: Corridor["parts"] }): Corridor {
  const c: Corridor = { id: i.id, item: i.item, name: i.name, detail: i.detail, noun: corridorNoun(i.kind), part: i.part,
                        km: i.kind === "stream" ? wholeKm(i.km ?? p.km) : null, state: "downloading", bytes: 0, of: null, progress: 0,
                        shape: p.shape, box: p.box, stretch: i.stretch ?? null, replaces: i.replaces ?? null, area: i.area ?? null,
                        ...(i.parts?.length ? { parts: i.parts } : {}) };
  return { ...c, of: corridorEstimate(c, []).bytes };
}

// ---- tile packs and the size ----------------------------------------------------------------------------------------

/**
 * The engine's packs for Mapbox Satellite: the zoom a band is fetched by, and the bytes one pack of it takes on the phone.
 * MEASURED on the test phone (the AVD n1_pixel_mapbox, 2026-12-05, the test bed's `probe=zooms` on the Mamquam River): a
 * region of z11, z12 or z13 alone was the 4 z11 packs its outline touches, 22,573,474 bytes; of z14 or z15 alone the 7
 * z12 packs, 129,601,696 bytes; of z16 alone nothing. The whole river at z11-15 was those 11 packs, 152.2 MB. The
 * engine's own figure replaces the estimate on the row once a download has bytes.
 */
const PACK_BANDS = [
  { minZoom: 11, maxZoom: 13, at: 11, bytes: Math.round(22_573_474 / 4) },
  { minZoom: 14, maxZoom: 15, at: 12, bytes: Math.round(129_601_696 / 7) },
] as const;

/** "The cumulative number of unique tile packs used in the tile regions cannot be greater than 750" (Mapbox, the
 *  offline guide's limits). */
export const PACK_LIMIT = 750;


/** One pack: its band's index zoom and tile ("11/327/702"). */
export type PackId = string;

const tileX = (lon: number, z: number) => Math.floor(((lon + 180) / 360) * 2 ** z);
const tileY = (lat: number, z: number) => {
  const r = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
};
const tileLon = (x: number, z: number) => (x / 2 ** z) * 360 - 180;
const tileLat = (y: number, z: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) * 180) / Math.PI;

/** Two tile numbers of a zoom as one key. */
const TILE_KEY = 2 ** 20;

/**
 * The tiles at zoom `z` an outline touches or holds, by one walk along its edges: an edge gives the tiles it crosses; a tile no edge crosses is
 * inside when an odd number of edges lie west of its middle. (T2158) It used to ask every tile of the box about every edge: 11 s for the whole Fraser on
 * a computer.
 */
function tilesIn(shape: MultiPolygonCoords, [w, s, e, n]: Bbox, z: number): [number, number][] {
  const x0 = tileX(w, z), x1 = tileX(e, z), y0 = tileY(n, z), y1 = tileY(s, z);
  const touched = new Set<number>();
  const mids = Array.from({ length: y1 - y0 + 1 }, (_, i) => (tileLat(y0 + i, z) + tileLat(y0 + i + 1, z)) / 2);
  const west: number[][] = mids.map(() => []);
  for (const poly of shape) for (const ring of poly) for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1]!, b = ring[i]!;
    const top = tileY(Math.max(a[1], b[1]), z), low = tileY(Math.min(a[1], b[1]), z);
    for (let x = tileX(Math.min(a[0], b[0]), z), xe = tileX(Math.max(a[0], b[0]), z); x <= xe; x++)
      for (let y = top; y <= low; y++) {
        const k = x * TILE_KEY + y;
        if (!touched.has(k) && segmentInBox(a, b, [tileLon(x, z), tileLat(y + 1, z), tileLon(x + 1, z), tileLat(y, z)])) touched.add(k);
      }
    for (let r = Math.max(top, y0); r <= Math.min(low, y1); r++) {
      const m = mids[r - y0]!;
      if ((a[1] > m) !== (b[1] > m)) west[r - y0]!.push(a[0] + ((b[0] - a[0]) * (m - a[1])) / (b[1] - a[1]));
    }
  }
  const out: [number, number][] = [];
  for (let x = x0; x <= x1; x++) {
    const mid = (tileLon(x, z) + tileLon(x + 1, z)) / 2;
    for (let y = y0; y <= y1; y++)
      if (touched.has(x * TILE_KEY + y) || west[y - y0]!.filter((v) => v < mid).length % 2 === 1) out.push([x, y]);
  }
  return out;
}

/** (T2158) Each outline's packs, kept with it: every draw of the satellite card counts every saved area's. */
const packsOf = new WeakMap<MultiPolygonCoords, Map<CorridorDetail, ReadonlySet<PackId>>>();

/** The packs a corridor's outline touches at this detail (each band its zooms overlap). */
export function corridorPacks(c: Pick<Corridor, "shape" | "box" | "detail">): ReadonlySet<PackId> {
  const kept = packsOf.get(c.shape) ?? new Map<CorridorDetail, ReadonlySet<PackId>>();
  packsOf.set(c.shape, kept);
  const had = kept.get(c.detail);
  if (had) return had;
  const zooms = CORRIDOR_ZOOMS[c.detail];
  const out = new Set<PackId>();
  for (const b of PACK_BANDS)
    if (b.maxZoom >= zooms.minZoom && b.minZoom <= zooms.maxZoom) for (const [x, y] of tilesIn(c.shape, c.box, b.at)) out.add(`${b.at}/${x}/${y}`);
  kept.set(c.detail, out);
  return out;
}

/** The tiles at zoom `z` the outline touches: the test bed's measure of the engine's packs (`probe=zooms`). */
export function corridorCover(c: Pick<Corridor, "shape" | "box">, z: number): number {
  const [w, s, e, n] = c.box;
  let k = 0;
  for (let x = tileX(w, z); x <= tileX(e, z); x++)
    for (let y = tileY(n, z); y <= tileY(s, z); y++)
      if (corridorOnScreen(c, [tileLon(x, z), tileLat(y + 1, z), tileLon(x + 1, z), tileLat(y, z)])) k++;
  return k;
}

/** One pack's bytes on the phone (its band's, measured). */
export const packBytes = (p: PackId) => PACK_BANDS.find((b) => p.startsWith(`${b.at}/`))!.bytes;

/** What a new corridor would take: the packs not already held, their bytes, and whether every pack held then passes
 *  the engine's limit. */
export interface CorridorEstimate {
  readonly packs: number;
  readonly bytes: number;
  /** past `PACK_LIMIT` with this one: the engine would refuse it */
  readonly full: boolean;
  /** (T1958) some of its pictures belong to an area that waits for Wi-Fi, and are not on the phone yet */
  readonly coming?: true;
}

/** The estimate for `c` beside the corridors already on the phone (kept or still coming: a failed one holds only what
 *  came, and its packs are left out of what is held). (T1958) `coming`: some
 *  of its pictures are only those of an area that waits for Wi-Fi, so they are not "pictures you already have". */
export function corridorEstimate(c: Pick<Corridor, "shape" | "box" | "detail">, held: readonly Corridor[]): CorridorEstimate {
  const have = new Set<PackId>(), here = new Set<PackId>();
  for (const h of held) if (h.state !== "failed") for (const p of corridorPacks(h)) { have.add(p); if (h.state !== "waiting-wifi") here.add(p); }
  const mine = [...corridorPacks(c)], fresh = mine.filter((p) => !have.has(p));
  return { packs: fresh.length, bytes: fresh.reduce((n, p) => n + packBytes(p), 0), full: have.size + fresh.length > PACK_LIMIT,
           ...(mine.some((p) => have.has(p) && !here.has(p)) ? { coming: true as const } : {}) };
}

/**
 * (T1958, Dawson 2026-12-25, isbug-r72-saved-2) IS THIS WATER ITSELF SAVED AT THIS DETAIL ALREADY? Satellite is drawn only inside the outline of a saved
 * water, so a river beside a saved lake, whose pictures all came with the lake, still has to be saved. Asked of its own lines, by points along them.
 */
export function corridorCovered(c: { readonly item: string; readonly detail: CorridorDetail; readonly lines: readonly (readonly LonLat[])[] },
                                held: readonly Corridor[]): boolean {
  const all = c.lines.flat(), every = Math.max(1, Math.floor(all.length / COVER_POINTS));
  const points = [...all.filter((_, i) => i % every === 0), ...c.lines.flatMap((l) => l.slice(-1))];
  return points.length > 0 && held.some((h) => h.item === c.item && h.state !== "failed" && !h.unread && (h.detail === c.detail || h.detail === "closeup")
    && points.every((p) => corridorHolds(h, p)));
}
const COVER_POINTS = 200;

// ---- the window -----------------------------------------------------------------------------------------------------

/** The window's state (pick A: under the map while the rings are dragged on it), from the water and the reader's choices. */
export interface CorridorSaveInput {
  readonly name: string;
  readonly noun: string;
  /** a lake or wetland: no rings, the whole of it is saved */
  readonly lake: boolean;
  /** the stretch between the rings and the river's length, km; null: a lake (no rings: the whole of it), or a river whose
   *  line is not read yet */
  readonly stretch: { readonly at: Stretch; readonly total: number; readonly fromMouth: boolean } | null;
  /** opened from the Map tab's "Choose another part": the new part takes the saved one's place */
  readonly replacing: boolean;
  readonly detail: CorridorDetail;
  /** each detail's estimate for the stretch chosen; null: still being worked out; "unread": its lines could not be read */
  readonly estimate: Readonly<Record<CorridorDetail, CorridorEstimate>> | null | "unread";
  /** (T1958) this very stretch is saved at the detail chosen (`corridorCovered`) */
  readonly covered?: boolean;
}

export interface CorridorSaveVM {
  /** the Map tab's row that opens the window: "Save satellite for offline" */
  readonly open: string;
  /** "Save satellite for offline · Mamquam River" */
  readonly head: string;
  readonly cancel: string;
  /** "From 8 km to 21 km", "Whole river: 0 km to 39 km", "Whole lake"; null: the river is not read yet */
  readonly range: string | null;
  /** "14 km of 39 km"; null: a lake, or not read yet */
  readonly length: string | null;
  /** how to move the rings; null: none to move */
  readonly hint: string | null;
  /** the rings' names for a screen reader; null: no rings */
  readonly rings: readonly [string, string] | null;
  /** the rings' values for a screen reader ("8 km from the mouth"); null: no rings */
  readonly ringValues: readonly [string, string] | null;
  /** opened to replace a saved part: what happens to it; null: not */
  readonly replaces: string | null;
  readonly detailHead: string;
  /** over the two pictures: "The same spot, zoomed in. Tap one." */
  readonly pick: string;
  /** each detail: its name, its size ("about 22.6 MB"; "" while it is found) and its words to a screen reader */
  readonly details: readonly { readonly k: CorridorDetail; readonly t: string; readonly size: string; readonly label: string }[];
  /** the size box: its line and the line under it */
  readonly size: { readonly line: string; readonly sub: string | null };
  /** (T1531) the words in each picture's place before it can be drawn: the river being read, or why it could not be (W46:
   *  never a grey box that says nothing) */
  readonly pictureWait: string;
  readonly note: string;
  /** Download: its words, and whether it can be pressed (sized, something new to fetch, under the limit) */
  readonly download: { readonly label: string; readonly enabled: boolean };
  /** (T1856) Saved already: why Download is grey; (T1958) or not saved, and every picture of it came with another water: it takes no room. */
  readonly held: string | null;
}

export function corridorSaveVM(i: CorridorSaveInput): CorridorSaveVM {
  const lake = i.lake;
  const W = CORRIDOR_SAVE_WORDS;
  const all = i.estimate === "unread" ? null : i.estimate;
  const est = all?.[i.detail] ?? null;
  // (T1958) nothing to fetch is not saved: only its own save is
  const covered = i.covered === true, free = est?.packs === 0 && !est.full ? (covered ? W.held : est.coming ? null : W.shares) : null;
  const about = (d: CorridorDetail) => {
    const e = all?.[d];
    return e ? W.about(sizeWords(e.bytes)) : "";
  };
  const sw = !lake && i.stretch ? stretchWords(i.stretch.at, i.stretch.total, i.noun, i.stretch.fromMouth) : null;
  return {
    open: W.open,
    head: W.head(i.name),
    cancel: W.cancel,
    range: lake ? W.whole(i.noun) : sw?.range ?? null,
    length: sw?.length ?? null,
    hint: sw?.hint ?? null,
    rings: sw?.rings ?? null,
    ringValues: sw?.values ?? null,
    replaces: i.replacing ? W.saved.replaces : null,
    detailHead: W.detail,
    pick: W.pick,
    details: (["standard", "closeup"] as const).map((k) => ({ k, t: W.details[k].name, size: about(k),
                                                              label: W.detailLabel(W.details[k].name, about(k), W.details[k].note) })),
    size: i.estimate === "unread" ? { line: W.unread, sub: null }
      : est === null ? { line: W.sizing, sub: null }
      : free !== null ? { line: free, sub: null }
      : { line: W.size(sizeWords(est.bytes)), sub: W.shared },
    pictureWait: i.estimate === "unread" ? W.unread : W.finding,
    note: W.note,
    download: { label: W.download, enabled: est !== null && !(est.packs === 0 && covered) && !est.full },
    held: free,
  };
}

// ---- the record kept with the engine's region ------------------------------------------------------------------------

/** The record's version: a record of another version is refused by name, never guessed at. */
const RECORD_V = 1;

/** What a corridor's engine region carries in its metadata (`corridor`): everything but its state, size and progress,
 *  which the engine itself says. */
export function corridorRecord(c: Corridor): Record<string, unknown> {
  return { v: RECORD_V, item: c.item, name: c.name, detail: c.detail, noun: c.noun, part: c.part, km: c.km, of: c.of,
           box: c.box, shape: c.shape, stretch: c.stretch ?? null, replaces: c.replaces ?? null, area: c.area ?? null, ...(c.parts ? { parts: c.parts } : {}) };
}

const PARTS: readonly CorridorPart[] = ["whole", "lowest", "highest", "middle"];
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** A corridor from its engine region: its id, its record, and what the engine says of it. A record that does not read
 *  is refused by name (W46: the caller reports it and lists the region as failed). */
export function corridorFromRecord(id: string, rec: unknown,
    now: { readonly state: Corridor["state"]; readonly bytes: number | null; readonly progress: number | null }): Corridor {
  const bad = (why: string) => new Error(`corridor ${id}: its record ${why}`);
  if (typeof rec !== "object" || rec === null) throw bad("is missing");
  const r = rec as Record<string, unknown>;
  if (r.v !== RECORD_V) throw bad(`is version ${String(r.v)}, not ${RECORD_V}`);
  const { item, name, detail, noun, part, km, of, box, shape, stretch, replaces, area, parts } = r;
  if (typeof item !== "string" || typeof name !== "string" || typeof noun !== "string") throw bad("has no water");
  if (detail !== "standard" && detail !== "closeup") throw bad(`has detail ${String(detail)}`);
  if (!PARTS.includes(part as CorridorPart)) throw bad(`has part ${String(part)}`);
  if (km !== null && !isNum(km)) throw bad(`has km ${String(km)}`);
  if (of !== null && !isNum(of)) throw bad(`has size ${String(of)}`);
  if (!Array.isArray(box) || box.length !== 4 || !box.every(isNum)) throw bad("has no box");
  if (!Array.isArray(shape) || !shape.length) throw bad("has no outline");
  // (T1411, 2026-12-06) added to version 1: absent in a record written before, read as none
  const st = stretch as Partial<CorridorStretch> | null | undefined;
  // (T1531) `of`, added to version 1 too: absent in a record written before (the whole water)
  if (st != null && !(isNum(st.from) && isNum(st.to) && isNum(st.total) && (st.of === undefined || typeof st.of === "string")))
    throw bad(`has stretch ${JSON.stringify(stretch)}`);
  if (replaces != null && typeof replaces !== "string") throw bad(`replaces ${String(replaces)}`);
  // (T1958) added to version 1: absent in a record written before
  const ar = area as Partial<NonNullable<Corridor["area"]>> | null | undefined;
  if (ar != null && !(typeof ar.key === "string" && typeof ar.name === "string")) throw bad(`has area ${JSON.stringify(area)}`);
  // (T2158) added to version 1: absent in a record written before, and where it is of one part or of all
  if (parts != null && !(Array.isArray(parts) && parts.every((p: Partial<NonNullable<Corridor["area"]>> | null) => typeof p?.key === "string" && typeof p.name === "string")))
    throw bad(`has parts ${JSON.stringify(parts)}`);
  // (T1749) a lake (no length) saved by app 1.0.0 left its middle out, though its pictures are on the phone
  const outline = km === null ? filledOutline(shape as MultiPolygonCoords) : shape as MultiPolygonCoords;
  return { id, item, name, detail, noun, part: part as CorridorPart, km: km as number | null, of: of as number | null,
           box: box as unknown as Bbox, shape: outline, stretch: (st as CorridorStretch | null) ?? null,
           replaces: (replaces as string | null) ?? null, area: (ar as Corridor["area"]) ?? null, ...(parts ? { parts: parts as NonNullable<Corridor["parts"]> } : {}), ...now };
}

/** (W46) A region whose record does not read: listed as a failed row, named plainly, so the reader can remove it (it
 *  holds packs that count to `PACK_LIMIT`). It draws nothing and holds no packs the estimate counts (it is failed). */
export function corridorUnread(id: string, bytes: number | null): Corridor {
  return { id, item: "", name: CORRIDOR_SAVE_WORDS.unreadArea, detail: "standard", noun: "", part: "whole", km: null,
           of: null, box: [0, 0, 0, 0], shape: [], state: "failed", bytes, progress: null, unread: true };
}

/** The bytes every saved area holds together, a pack two areas share counted once (Standard and Close-up of one river,
 *  or one river saved twice). Each area's own bytes (the engine's count) are kept in the share of its packs no area
 *  before it holds, each pack weighed by its band's measured bytes (`packBytes`), done areas first, so the total
 *  matches what the window said each would add. An area with no packs (unread) counts whole. */
export function corridorHeldBytes(corridors: readonly Corridor[]): number {
  const seen = new Set<PackId>();
  let n = 0;
  for (const c of [...corridors].sort((a, b) => Number(b.state === "kept") - Number(a.state === "kept"))) {
    const mine = c.unread ? [] : [...corridorPacks(c)];
    const all = mine.reduce((m, p) => m + packBytes(p), 0);
    const fresh = mine.filter((p) => !seen.has(p)).reduce((m, p) => m + packBytes(p), 0);
    for (const p of mine) seen.add(p);
    n += all > 0 ? Math.round((c.bytes ?? 0) * (fresh / all)) : c.bytes ?? 0;
  }
  return n;
}

/** (T1696) The bytes the areas downloading or waiting for Wi-Fi will still take: space that is spoken for, though the phone
 *  counts it as free. A pack a saved area (or an earlier one still coming) holds is counted once. */
export function corridorComingBytes(corridors: readonly Corridor[]): number {
  const going = (c: Corridor) => c.state === "downloading" || c.state === "waiting-wifi";
  const seen = new Set<PackId>();
  for (const c of corridors) if (c.state === "kept") for (const p of corridorPacks(c)) seen.add(p);
  let n = 0;
  for (const c of corridors) {
    if (!going(c)) continue;
    const fresh = [...corridorPacks(c)].filter((p) => !seen.has(p));
    for (const p of fresh) seen.add(p);
    n += fresh.reduce((m, p) => m + packBytes(p), 0) * (1 - Math.max(0, Math.min(1, c.progress ?? 0)));
  }
  return Math.round(n);
}

// ---- the Offline maps rows -------------------------------------------------------------------------------------------

/** Each saved corridor as an area of satellite on More > Offline maps: "Cowichan River · whole river", "Standard detail
 *  · 45 km", its size and share. In the order saved. */
export function corridorRegions(corridors: readonly Corridor[]): ImageryRegion[] {
  const W = CORRIDOR_SAVE_WORDS;
  return corridors.map((c) => c.unread ? { id: c.id, name: c.name, bytes: c.bytes, state: c.state } : ({
    id: c.id, name: `${c.name} · ${corridorPartWords(c)}`, bytes: c.bytes, state: c.state,
    note: [W.detailNote(W.details[c.detail].name), ...(c.km === null ? [] : [W.km(c.km)])].join(" · "),
    progress: c.progress, of: c.of,
  }));
}

// ---- the satellite's own place: room, block, fit (0.12.1: T1502, T1503, T1505) -------------------------------------------

/** (T1503) Close-up's packs per km of river, MEASURED: the Mamquam River's 45.4 km at Close-up fetched 11 packs
 *  (tickets/T1411-files/corridors-proposal.md). Rivers share packs where they lie close, so this is the plain case. */
const CLOSEUP_PACKS_PER_KM = 11 / 45.4;

/** (T1503) How much of the engine's limit (`PACK_LIMIT`) the saved satellite uses, and the river left to save. */
export interface CorridorRoom {
  /** unique packs held (failed or unread corridors left out), plus `adding`'s new ones */
  readonly used: number;
  readonly left: number;
  /** used over the limit, 0-1 */
  readonly share: number;
  /** the river left to save at Close-up, km, rounded down to 10 (to 50 past 1,000): a reader's figure, never "packs" */
  readonly km: number;
}

/** The unique packs the saved areas hold (failed and unread ones left out). */
function packsHeld(corridors: readonly Corridor[]): ReadonlySet<PackId> {
  const have = new Set<PackId>();
  for (const c of corridors) if (c.state !== "failed" && !c.unread) for (const p of corridorPacks(c)) have.add(p);
  return have;
}

export function corridorRoom(corridors: readonly Corridor[], adding: CorridorEstimate | null = null): CorridorRoom {
  const used = Math.min(PACK_LIMIT, packsHeld(corridors).size + (adding?.packs ?? 0));
  const left = PACK_LIMIT - used;
  const raw = left / CLOSEUP_PACKS_PER_KM;
  const step = raw >= 1000 ? 50 : 10;
  return { used, left, share: used / PACK_LIMIT, km: Math.floor(raw / step) * step };
}

/** Past this share the words warn that it is nearly full. */
export const ROOM_NEAR_SHARE = 0.9;

export const CORRIDOR_ROOM_WORDS = {
  /** "About 2,950 km of river left to save (Close-up)." */
  left: (km: string) => `About ${km} km of river left to save (Close-up).`,
  /** the bar's words: "4% of your satellite space used" */
  used: (pct: number) => `${pct}% of your satellite space used`,
  /** near the limit */
  near: "Almost full. To save more, remove some satellite in More, Offline maps.",
} as const;

const thousands = (n: number) => n.toLocaleString("en-CA");

/** (T1503) The figure's words, one function for the satellite place, the save window and Offline maps (W46: one path). */
export function corridorRoomWords(r: CorridorRoom): { readonly left: string; readonly used: string; readonly near: string | null } {
  const W = CORRIDOR_ROOM_WORDS;
  return { left: W.left(thousands(r.km)), used: W.used(Math.max(r.used > 0 ? 1 : 0, Math.round(r.share * 100))),
           near: r.share >= ROOM_NEAR_SHARE ? W.near : null };
}

/** (T1502, owner 2026-12-10 "card with bar") The satellite place's one block: the same frame, title and buttons in every
 *  state; only the words and one icon change. */
export const CORRIDOR_BLOCK_WORDS = {
  title: "Satellite offline",
  /** nothing saved of this water */
  none: (noun: string) => `Nothing saved for this ${noun}.`,
  noneSub: "Save satellite photos to see them with no internet.",
  /** downloading: "Saving From 6 km to 17 km: 45%" */
  saving: (what: string, pct: number) => `Saving ${what}: ${pct}%`,
  /** "Saved: From 6 km to 17 km" */
  saved: (what: string) => `Saved: ${what}`,
  /** (T1958) the owner's words, 2026-12-25 */
  waiting: (what: string) => `Waiting for Wi-Fi: ${what}`,
  /** (T1958) on a part of the river that is not saved, while another part is */
  nonePart: "Nothing saved for this part.",
  otherPart: (parts: readonly string[]) => `Saved on another part: ${parts.join("; ")}`,
  failed: (what: string) => `Not saved: ${what}. The download stopped.`,
  /** under the line: "Close-up · 152.2 MB" */
  sub: (detail: string, size: string | null) => (size ? `${detail} · ${size}` : detail),
  /** the one main button */
  save: "Save satellite",
  saveAnother: "Save another part",
  retry: "Try again",
  stop: "Stop",
  remove: "Remove",
} as const;

export type CorridorBlockState = "none" | "saving" | "saved" | "failed";

export interface CorridorBlockVM {
  readonly title: string;
  readonly state: CorridorBlockState;
  readonly line: string;
  readonly sub: string;
  /** 0-1 while saving; null: not saving */
  readonly progress: number | null;
  readonly main: string;
  /** the second button (Stop while saving, Remove once saved or failed); null: nothing saved */
  readonly second: { readonly label: string; readonly action: "stop" | "remove" } | null;
  /** the corridor the buttons act on; null: none saved */
  readonly id: string | null;
  readonly room: { readonly left: string; readonly used: string; readonly share: number; readonly near: string | null };
}

export function corridorBlockVM(corridors: readonly Corridor[], item: string, noun: string, here: CorridorHere | null = null): CorridorBlockVM {
  const W = CORRIDOR_BLOCK_WORDS;
  const mine = corridors.filter((x) => x.item === item && !x.unread);
  const c = [...mine].reverse().find((x) => corridorIsHere(x, here)) ?? null;
  const r = corridorRoom(corridors);
  const rw = corridorRoomWords(r);
  const room = { left: rw.left, used: rw.used, share: r.share, near: rw.near };
  const base = { title: W.title, room };
  const others = c ? [] : mine.filter((x) => x.state === "kept").map((x) => (x.area?.name && x.stretch ? `${x.area.name}, ${savedWords(x)}` : savedWords(x)));
  if (others.length) return { ...base, state: "none", line: W.nonePart, sub: W.otherPart(others), progress: null, main: W.saveAnother, second: null, id: null };
  if (!c) return { ...base, state: "none", line: here?.part ? W.nonePart : W.none(noun), sub: W.noneSub, progress: null, main: W.save, second: null, id: null };
  const what = savedWords(c);
  const bytes = c.state === "kept" ? c.bytes : c.of;
  const sub = W.sub(CORRIDOR_SAVE_WORDS.details[c.detail].name, bytes ? sizeWords(bytes) : null);
  const again = c.km === null ? W.save : W.saveAnother;
  if (c.state === "downloading" || c.state === "waiting-wifi")
    return { ...base, state: "saving", line: c.state === "waiting-wifi" ? W.waiting(what) : W.saving(what, Math.round((c.progress ?? 0) * 100)), sub, progress: c.progress ?? 0,
             main: again, second: { label: W.stop, action: "stop" }, id: c.id };
  if (c.state === "failed")
    return { ...base, state: "failed", line: W.failed(what), sub, progress: null, main: W.retry,
             second: { label: W.remove, action: "remove" }, id: c.id };
  return { ...base, state: "saved", line: W.saved(what), sub, progress: null, main: again,
           second: { label: W.remove, action: "remove" }, id: c.id };
}

/** (T1502, owner 2026-12-10 "a more natural place ... easier to get to") WHERE SAVING SATELLITE LIVES: its own place under
 *  the map, reached from a download button on the map and from a row in the Layers sheet. */
export const SATELLITE_HOME_WORDS = {
  /** the place's head: "Satellite offline · Chehalis River" */
  head: (name: string) => `Satellite offline · ${name}`,
  close: "Close",
  /** the map button's spoken name */
  button: (name: string) => `Satellite offline for ${name}`,
  /** the Layers sheet's row */
  layers: (name: string) => `Save ${name} for offline`,
  layersSub: "Satellite photos to see with no internet",
} as const;

/**
 * (T1540, owner 2026-12-12 "B: pick on the map") SAVING ANY WATER ON THE MAP: the Layers sheet's row closes the sheet, a card
 * over the map asks for a tap on a water. (T1545; owner 2026-12-13) The tap is found as a plain tap is, named or not, and the
 * save window opens at once: no card, no offer.
 */
export const PICK_SAVE_WORDS = {
  /** the Layers sheet's row */
  row: "Pick a water on the map",
  rowSub: "Tap a creek, river or lake to save it",
  /** the card over the map while it waits for the tap */
  hint: "Tap a creek, river or lake on the map to save it for offline.",
  cancel: "Cancel",
} as const;

/** (T1505, owner 2026-12-10 "how much memory is left and how much this will take up / if you can fit it") The save window's
 *  Space card: this save, whether it fits on the phone and in the engine's limit. */
export const CORRIDOR_FIT_WORDS = {
  head: "Space",
  thisSave: (size: string) => `This save: ${size}`,
  /** (T2158, owner 2026-12-30: "we should say how much over their storage or there tile quota they are") the box that says it is too big */
  over: {
    head: "It does not fit",
    phone: (size: string) => `${size} more than the free space on this phone.`,
    packs: (pct: number) => `${pct}% over the satellite limit.`,
    /** what helps: the ends (a river), the other detail (Close-up chosen) */
    ends: "Slide the ends closer together.",
    standard: "Choose Standard.",
    both: "Slide the ends closer together, or choose Standard.",
    /** neither helps: a lake in Standard, or nothing is left to fit into */
    freePhone: "Free some space on this phone.",
    freePacks: "Remove some satellite first.",
  },
  /** "Free on this phone: 12.3 GB" */
  phone: (free: string) => `Free on this phone: ${free}`,
  /** the phone bar's own key (the bar fills with this save's share of the free space): "This save takes 2% of it." */
  phoneShare: (pct: number) => `This save takes ${pct}% of it.`,
} as const;

/** A size in words: megabytes, or gigabytes from 1,000 MB ("12.3 GB"). */
export const sizeWords = (bytes: number): string => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : megabytes(bytes));

/** (T2158) A save that is too big: how much over each limit it is, and what helps. */
export interface CorridorOver {
  readonly head: string;
  /** "2.0 GB more than the free space on this phone.", "12% over the satellite limit.": those it is over */
  readonly lines: readonly string[];
  readonly help: string;
}

export interface CorridorFit {
  readonly thisSave: string | null;
  /** true: it fits; false: it does not; null: not known yet (no size) */
  readonly fits: boolean | null;
  /** too big: by how much; null: it fits, or not known yet */
  readonly over: CorridorOver | null;
  readonly phone: string | null;
  /** this save over what the phone has free, 0-1; null: not known */
  readonly phoneShare: number | null;
  /** the words under the phone bar: what the bar's fill says; null: no bar */
  readonly phoneKey: string | null;
  readonly room: ReturnType<typeof corridorRoomWords> & { readonly share: number };
}

/** Whether a save fits: on the phone (bytes free, less what the areas still downloading will take: T1696) and in the engine's limit (`PACK_LIMIT`). */
export function corridorFit(o: { held: readonly Corridor[]; adding: CorridorEstimate | null; bytes: number | null;
                                 free: number | null; lake?: boolean; detail?: CorridorDetail }): CorridorFit {
  const W = CORRIDOR_FIT_WORDS;
  const r = corridorRoom(o.held, o.adding);
  const room = { ...corridorRoomWords(r), share: r.share };
  const phone = o.free === null ? null : W.phone(sizeWords(o.free));
  const thisSave = o.bytes === null ? null : W.thisSave(sizeWords(o.bytes));
  if (o.bytes === null) return { thisSave, fits: null, over: null, phone, phoneShare: null, phoneKey: null, room };
  const left = o.free === null ? null : Math.max(0, o.free - corridorComingBytes(o.held));
  const O = W.over, noPhone = left !== null && o.bytes > left, packs = packsHeld(o.held).size + (o.adding?.packs ?? 0), noRoom = packs > PACK_LIMIT;
  // no stretch is small enough: not one more pack fits
  const fullPhone = noPhone && left! < PACK_BANDS[0].bytes, fullPacks = noRoom && packsHeld(o.held).size >= PACK_LIMIT;
  const closeup = o.detail === "closeup";
  const stuck = fullPhone || fullPacks || (o.lake === true && !closeup);
  const help = !stuck ? (o.lake ? O.standard : closeup ? O.both : O.ends)
    : [...(fullPhone || (o.lake && noPhone) ? [O.freePhone] : []), ...(fullPacks || (o.lake && noRoom) ? [O.freePacks] : [])].join(" ");
  const over = !noPhone && !noRoom ? null : { head: O.head, help, lines: [
    ...(noPhone ? [O.phone(sizeWords(Math.max(100_000, o.bytes - left!)))] : []),   // never "0.0 MB more"
    ...(noRoom ? [O.packs(Math.ceil(((packs - PACK_LIMIT) * 100) / PACK_LIMIT))] : [])] };
  const phoneShare = left === null || !o.free ? null : left === 0 ? 1 : Math.min(1, o.bytes / left);
  return { thisSave, fits: !over, over, phone, phoneShare,
           phoneKey: phoneShare === null ? null : W.phoneShare(Math.max(1, Math.round(phoneShare * 100))), room };
}
