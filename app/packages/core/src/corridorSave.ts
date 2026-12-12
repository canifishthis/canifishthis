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
export * from "./corridorStretch";
import { CORRIDOR_ZOOMS, corridorOnScreen, corridorShape, type Bbox, type Corridor, type CorridorDetail, type CorridorPart,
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
  download: "Download",
  /** NEW: past the engine's limit (`PACK_LIMIT`) */
  full: "Too much satellite is saved on this device. Remove some in More, Offline maps first.",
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
export function corridorPartWords(c: Pick<Corridor, "noun" | "part" | "km">): string {
  const W = CORRIDOR_SAVE_WORDS.partWords;
  if (c.part === "whole") return W.whole(c.noun);
  if (c.km === null) return W.lake(c.noun);
  return W[c.part](c.km);
}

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

export function corridorSavedVM(corridors: readonly Corridor[], item: string): CorridorSavedVM | null {
  const c = [...corridors].reverse().find((x) => x.item === item && !x.unread && x.state !== "failed");
  if (!c) return null;
  const W = CORRIDOR_SAVE_WORDS.saved;
  const st = c.stretch ?? null;
  const what = st ? stretchWords([st.from, st.to], st.total, c.noun).range : corridorPartWords(c);
  return { line: (c.state === "kept" ? W.kept : W.coming)(what), again: c.km === null ? null : W.again, id: c.id,
           detail: c.detail, start: st };
}

/** What the water is called in a corridor's words ("river", "lake"): `waterNoun`'s page form. */
export const corridorNoun = (kind: string): string => waterNoun(kind, "page");

// ---- what the window works on ---------------------------------------------------------------------------------------

/**
 * (T1531, owner 2026-12-11 on build 53, the Fraser at Lillooet: "it takes FOREVER to load the standard or close up view")
 * WHAT THE SAVE WINDOW WORKS ON. A water of one part: the whole water, as before. A water of several parts: the part open on
 * the Map tab, its own sections and box. The window used to read and frame the WHOLE water whatever part was open: on the
 * Fraser (some 1,400 km) it framed the river's middle, hundreds of km from the part, and the read of the whole river's
 * lines at the archive's top zoom did not end on a phone, so the pictures stayed grey and Download stayed off.
 * `key` names the scope: a stretch saved in one scope reopens on its rings only in that scope (`scopeStart`).
 */
export interface CorridorScope {
  /** "whole", or "part:<its sections>" */
  readonly key: string;
  readonly sections: readonly number[];
  readonly box: Bbox;
  /** a part of a water of several parts: its km run from the part's lower end, not from the mouth */
  readonly part: boolean;
}

export function corridorScope(w: { readonly sections: readonly number[]; readonly box: Bbox;
                                   readonly partSids: readonly (readonly number[])[];
                                   readonly selected: readonly number[]; readonly partBox: Bbox | null }): CorridorScope {
  if (w.partSids.length <= 1 || !w.partBox || !w.selected.length)
    return { key: "whole", sections: w.sections, box: w.box, part: false };
  const sections = [...w.selected].sort((a, b) => a - b);
  return { key: `part:${sections.join(".")}`, sections, box: w.partBox, part: true };
}

/** Where the rings open in this scope: the saved stretch if it was cut in this scope, else the whole of it (null). */
export const scopeStart = (scope: Pick<CorridorScope, "key">, saved: CorridorStretch | null): CorridorStretch | null =>
  saved && (saved.of ?? "whole") === scope.key ? saved : null;

/** A corridor's outline and length, from its lines (`@app/map/corridors` `corridorLines`); null: no line to widen.
 *  The outline does not depend on the detail: one piece serves both of the window's estimates. */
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

export function corridorPiece(lines: readonly (readonly LonLat[])[]): CorridorPiece | null {
  const got = corridorShape(lines), at = riverPoint(lines);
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
    readonly stretch?: CorridorStretch | null; readonly replaces?: string | null }): Corridor {
  const c: Corridor = { id: i.id, item: i.item, name: i.name, detail: i.detail, noun: corridorNoun(i.kind), part: i.part,
                        km: i.kind === "stream" ? wholeKm(i.km ?? p.km) : null, state: "downloading", bytes: 0, of: null, progress: 0,
                        shape: p.shape, box: p.box, stretch: i.stretch ?? null, replaces: i.replaces ?? null };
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

/** The packs a corridor's outline touches at this detail (each band its zooms overlap). */
export function corridorPacks(c: Pick<Corridor, "shape" | "box" | "detail">): Set<PackId> {
  const z = CORRIDOR_ZOOMS[c.detail];
  const out = new Set<PackId>();
  for (const b of PACK_BANDS) {
    if (b.maxZoom < z.minZoom || b.minZoom > z.maxZoom) continue;
    const [w, s, e, n] = c.box;
    for (let x = tileX(w, b.at); x <= tileX(e, b.at); x++)
      for (let y = tileY(n, b.at); y <= tileY(s, b.at); y++) {
        const tile: Bbox = [tileLon(x, b.at), tileLat(y + 1, b.at), tileLon(x + 1, b.at), tileLat(y, b.at)];
        if (corridorOnScreen(c, tile)) out.add(`${b.at}/${x}/${y}`);
      }
  }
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
}

/** The estimate for `c` beside the corridors already on the phone (kept or still coming: a failed one holds only what
 *  came, and its packs are left out of what is held). */
export function corridorEstimate(c: Pick<Corridor, "shape" | "box" | "detail">, held: readonly Corridor[]): CorridorEstimate {
  const have = new Set<PackId>();
  for (const h of held) if (h.state !== "failed") for (const p of corridorPacks(h)) have.add(p);
  const fresh = [...corridorPacks(c)].filter((p) => !have.has(p));
  return { packs: fresh.length, bytes: fresh.reduce((n, p) => n + packBytes(p), 0),
           full: have.size + fresh.length > PACK_LIMIT };
}

// ---- the window -----------------------------------------------------------------------------------------------------

/** The window's state (pick A: under the map while the rings are dragged on it), from the water and the reader's choices. */
export interface CorridorSaveInput {
  readonly name: string;
  readonly noun: string;
  /** a lake or wetland: no rings, the whole of it is saved */
  readonly lake: boolean;
  /** the stretch between the rings and the river's length, km; null: a lake (no rings: the whole of it), or a river whose
   *  line is not read yet */
  readonly stretch: { readonly at: Stretch; readonly total: number; readonly fromMouth: boolean;
                      /** (T1531) the rings run along the open part of a water of several parts (`CorridorScope.part`) */
                      readonly part?: boolean } | null;
  /** opened from the Map tab's "Choose another part": the new part takes the saved one's place */
  readonly replacing: boolean;
  readonly detail: CorridorDetail;
  /** each detail's estimate for the stretch chosen; null: still being worked out; "unread": its lines could not be read */
  readonly estimate: Readonly<Record<CorridorDetail, CorridorEstimate>> | null | "unread";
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
  /** why it cannot be saved now (past the limit); null: it can */
  readonly refused: string | null;
}

export function corridorSaveVM(i: CorridorSaveInput): CorridorSaveVM {
  const lake = i.lake;
  const W = CORRIDOR_SAVE_WORDS;
  const all = i.estimate === "unread" ? null : i.estimate;
  const est = all?.[i.detail] ?? null;
  const about = (d: CorridorDetail) => {
    const e = all?.[d];
    return e ? W.about(megabytes(e.bytes)) : "";
  };
  const sw = !lake && i.stretch ? stretchWords(i.stretch.at, i.stretch.total, i.noun, i.stretch.fromMouth, i.stretch.part === true) : null;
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
      : est.packs === 0 ? { line: W.held, sub: null }
      : { line: W.size(megabytes(est.bytes)), sub: W.shared },
    pictureWait: i.estimate === "unread" ? W.unread : W.finding,
    note: W.note,
    download: { label: W.download, enabled: est !== null && est.packs > 0 && !est.full },
    refused: est?.full ? W.full : null,
  };
}

// ---- the record kept with the engine's region ------------------------------------------------------------------------

/** The record's version: a record of another version is refused by name, never guessed at. */
const RECORD_V = 1;

/** What a corridor's engine region carries in its metadata (`corridor`): everything but its state, size and progress,
 *  which the engine itself says. */
export function corridorRecord(c: Corridor): Record<string, unknown> {
  return { v: RECORD_V, item: c.item, name: c.name, detail: c.detail, noun: c.noun, part: c.part, km: c.km, of: c.of,
           box: c.box, shape: c.shape, stretch: c.stretch ?? null, replaces: c.replaces ?? null };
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
  const { item, name, detail, noun, part, km, of, box, shape, stretch, replaces } = r;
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
  return { id, item, name, detail, noun, part: part as CorridorPart, km: km as number | null, of: of as number | null,
           box: box as unknown as Bbox, shape: shape as MultiPolygonCoords, stretch: (st as CorridorStretch | null) ?? null,
           replaces: (replaces as string | null) ?? null, ...now };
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

export function corridorRoom(corridors: readonly Corridor[], adding: CorridorEstimate | null = null): CorridorRoom {
  const have = new Set<PackId>();
  for (const c of corridors) if (c.state !== "failed" && !c.unread) for (const p of corridorPacks(c)) have.add(p);
  const used = Math.min(PACK_LIMIT, have.size + (adding?.packs ?? 0));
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

export function corridorBlockVM(corridors: readonly Corridor[], item: string, noun: string): CorridorBlockVM {
  const W = CORRIDOR_BLOCK_WORDS;
  const c = [...corridors].reverse().find((x) => x.item === item && !x.unread) ?? null;
  const r = corridorRoom(corridors);
  const rw = corridorRoomWords(r);
  const room = { left: rw.left, used: rw.used, share: r.share, near: rw.near };
  const base = { title: W.title, room };
  if (!c) return { ...base, state: "none", line: W.none(noun), sub: W.noneSub, progress: null, main: W.save, second: null, id: null };
  const st = c.stretch ?? null;
  const what = st ? stretchWords([st.from, st.to], st.total, c.noun).range : corridorPartWords(c);
  const bytes = c.state === "kept" ? c.bytes : c.of;
  const sub = W.sub(CORRIDOR_SAVE_WORDS.details[c.detail].name, bytes ? megabytes(bytes) : null);
  const again = c.km === null ? W.save : W.saveAnother;
  if (c.state === "downloading" || c.state === "waiting-wifi")
    return { ...base, state: "saving", line: W.saving(what, Math.round((c.progress ?? 0) * 100)), sub, progress: c.progress ?? 0,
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
 * (T1540 proposal, owner 2026-12-11 "Should be able to select different creeks in the fov here... Idk how tho") SAVING ANY
 * WATER IN VIEW from the Layers sheet. Options built behind the test bed's switches (branch proposal/0121-t1540, never merged):
 *   A  the waters in view listed in the sheet, nearest the middle first, the open water's row on top
 *   B  "Pick a water on the map": the sheet closes, a card asks for a tap on a creek, river or lake, the tap opens its window
 *   C  one row, "Other waters in view", opens a second sheet with the list
 */
export const IN_VIEW_WORDS = {
  /** A: the list's head inside the sheet */
  head: "Save satellite for offline",
  /** A and C: under the head, how the list is ordered */
  order: "Waters you can see on the map. The one in the middle is first.",
  /** A and C: one water's row: its name, and under it what kind of water it is */
  kind: (kind: string) => (kind === "lake" ? "Lake" : kind === "stream" ? "Creek or river" : "Water"),
  /** A: the open water's row is marked */
  open: "Open now",
  /** A: the rest folded under the first rows: "4 more waters" */
  more: (n: number) => (n === 1 ? "1 more water" : `${n} more waters`),
  fewer: "Show fewer",
  /** A and C: no named water drawn (zoomed out, or open sea) */
  none: "Zoom in on the map to see the waters here.",
  /** B: the row in the sheet */
  pick: "Pick a water on the map",
  pickSub: "Tap a creek, river or lake to save it",
  /** B: the card on the map while it waits for the tap */
  pickHint: "Tap a creek, river or lake on the map to save it for offline.",
  /** B: the tap found a stream with no name */
  pickNoName: "This stream has no name. Tap a stream with a name.",
  cancel: "Cancel",
  /** C: the row in the sheet (a water open: "Other waters in view") and the second sheet's title */
  other: "Other waters in view",
  inView: "Waters in view",
  otherSub: "Pick one to save it for offline",
} as const;

/** (T1540 proposal) One water drawn on the map: what the list shows of it. */
export interface InViewWater { readonly item: string; readonly name: string; readonly kind: string }

/**
 * (T1540 proposal) THE WATERS IN VIEW, from the waters of the sections on screen in the order the map gave them (nearest the
 * middle first; null: an unnamed reach): each water once, at its first place; the open water first when it is drawn.
 */
export function watersInView(found: readonly (InViewWater | null)[], open: string | null): InViewWater[] {
  const seen = new Set<string>(), out: InViewWater[] = [];
  for (const w of found) if (w && !seen.has(w.item)) { seen.add(w.item); out.push(w); }
  const i = open === null ? -1 : out.findIndex((w) => w.item === open);
  return i <= 0 ? out : [out[i]!, ...out.slice(0, i), ...out.slice(i + 1)];
}

/** (T1540 proposal, A) how many rows show before "N more waters" */
export const IN_VIEW_FIRST = 4;

/** (T1505, owner 2026-12-10 "how much memory is left and how much this will take up / if you can fit it") The save window's
 *  Space card: this save, whether it fits on the phone and in the engine's limit. */
export const CORRIDOR_FIT_WORDS = {
  head: "Space",
  thisSave: (size: string) => `This save: ${size}`,
  fits: "It fits.",
  noPhone: "It does not fit: free some space on this phone.",
  noRoom: "It does not fit: remove some saved satellite first.",
  /** "Free on this phone: 12.3 GB" */
  phone: (free: string) => `Free on this phone: ${free}`,
  /** the phone bar's own key (the bar fills with this save's share of the free space): "This save takes 2% of it." */
  phoneShare: (pct: number) => `This save takes ${pct}% of it.`,
} as const;

/** A size in words: megabytes, or gigabytes from 1,000 MB ("12.3 GB"). */
export const sizeWords = (bytes: number): string => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : megabytes(bytes));

export interface CorridorFit {
  readonly thisSave: string | null;
  /** true: it fits; false: it does not; null: not known yet (no size) */
  readonly fits: boolean | null;
  readonly line: string | null;
  readonly phone: string | null;
  /** this save over what the phone has free, 0-1; null: not known */
  readonly phoneShare: number | null;
  /** the words under the phone bar: what the bar's fill says; null: no bar */
  readonly phoneKey: string | null;
  readonly room: ReturnType<typeof corridorRoomWords> & { readonly share: number };
}

/** Whether a save fits: on the phone (bytes free) and in the engine's limit (`PACK_LIMIT`). */
export function corridorFit(o: { held: readonly Corridor[]; adding: CorridorEstimate | null; bytes: number | null;
                                 free: number | null }): CorridorFit {
  const W = CORRIDOR_FIT_WORDS;
  const r = corridorRoom(o.held, o.adding);
  const room = { ...corridorRoomWords(r), share: r.share };
  const phone = o.free === null ? null : W.phone(sizeWords(o.free));
  const thisSave = o.bytes === null ? null : W.thisSave(sizeWords(o.bytes));
  if (o.bytes === null) return { thisSave, fits: null, line: null, phone, phoneShare: null, phoneKey: null, room };
  const noPhone = o.free !== null && o.bytes > o.free;
  const noRoom = !!o.adding?.full;
  const phoneShare = o.free ? Math.min(1, o.bytes / o.free) : null;
  return { thisSave, fits: !noPhone && !noRoom, line: noPhone ? W.noPhone : noRoom ? W.noRoom : W.fits, phone, phoneShare,
           phoneKey: phoneShare === null ? null : W.phoneShare(Math.max(1, Math.round(phoneShare * 100))), room };
}
