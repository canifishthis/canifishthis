/**
 * Reading spots written by an older app, and THE ONE-TIME CONVERSION to the stored shape of T1317 (a spot + its visits).
 *
 * OWNER 2026-11-30: "B: rewrite once into spot + visits list", and the approved rule: NO saved spot, visit or photo may
 * be lost. So the conversion is PURE (old list in, new list and what it had to say out, `convertSpots`), the store
 * writes its answer to a NEW file and never changes the old one (`./core`), and every field an older app ever wrote is
 * accounted for here, one by one (`OLD_SPOT`, `OLD_VISIT`): carried, moved, or dropped for a stated reason.
 *
 * NOTHING LOCKS A PERSON OUT. Only a file that is not JSON or not a list is refused (the store keeps it and says so).
 * Every other oddity converts and is SAID (`said`, which the store reports): what 0.10.0 tolerated stays tolerated
 * (photos that are not a list read as none, notes null as ""), and whatever does not fit is CARRIED verbatim in `kept`
 * on its spot or `visitKept` on its visit (a key no app of ours wrote, notes that are not text, photos that are not
 * references); a visit with no id or day is kept under a derived id (`<spot id>-v<n>`) and the spot's `createdAt`; a
 * second visit (or spot) with an id already taken is renamed (`<id>-2`); an entry that is not a spot at all stays in the
 * old file.
 *
 * THE OLD SHAPE (T294 to 0.10.0): a spot's own fields ARE its first visit (from `visitedAt` to `panelDay`, with `notes`,
 * `photos` and `rating`), `visits` the later ones, `visitId` the first visit's own id once a later one had been promoted
 * into the fields. THE RULES:
 *   - the first visit keeps the id its photos are filed under (`visitId ?? id`); no photo reference changes;
 *   - an UNPROMOTED spot's notes (its first visit's) become the spot's `about` (owner: "Move into the description") and
 *     that visit starts with notes ""; a PROMOTED spot (`visitId` set: its fields are a later visit moved up) has
 *     `about` "" and that visit keeps its own notes; later visits keep theirs;
 *   - `rating` carries as the screen read it (1–5, else null); `clarity` and `folder` start null;
 *   - `smallWater` was the spot's and the page laid it over EVERY visit (`visitSpot`, 0.10.0), so every visit gets it;
 *   - `section`, a trace's `path` and a panel row's `route` are section handles, dropped as they always were on load
 *     (AGENTS 5; the trace keeps its reach count); `regulation` (before 2026-09-23) is carried onto the first visit.
 *
 * A spot already in the new shape (`isNewSpot`) is kept as it is, so converting twice is converting once.
 */
import { isRating } from "@app/core";
import type { PanelAnswer } from "../panel";
import type { Spot } from "./model";

/** A panel answer with no donor route on any row: routes are a walk over section handles. */
export function stripRoutes(p: PanelAnswer): PanelAnswer {
  if (!p.rows.some((r) => "route" in r)) return p;
  return { ...p, rows: p.rows.map(({ route: _route, ...row }) => row) };
}

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);

/** A list that is not one (an old file that is not a list, or a new file's spot that is not a spot): kept and said. */
export class SpotsUnconvertible extends Error {
  constructor(what: string) {
    super(`The saved spots could not be converted: ${what}.`);
    this.name = "SpotsUnconvertible";
  }
}

/** Every key a spot of an older app holds, and where it goes (keys quoted: a map of names, never a write of one). */
const OLD_SPOT = {
  "id": "spot", "createdAt": "spot", "updatedAt": "spot", "lat": "spot", "lon": "spot", "item": "spot", "waterName": "spot",
  "title": "spot", "parking": "spot",
  "notes": "about (unpromoted), or the promoted first visit's notes",
  "visitedAt": "visit", "photos": "visit", "reading": "visit", "weather": "visit", "trace": "visit", "panel": "visit",
  "leadUp": "visit", "dayFlow": "visit", "panelDay": "visit", "rating": "visit", "regulation": "visit",
  "smallWater": "every visit",
  "visits": "visits", "visitId": "first visit's id",
  "section": "dropped",
} as const;

/** Every key a later visit of an older app holds (T294's `Visit`). */
const OLD_VISIT = new Set(["id", "visitedAt", "createdAt", "notes", "photos", "reading", "weather", "trace", "panel",
                           "leadUp", "dayFlow", "panelDay", "rating", "section"]);

/** The record keys copied as they are (only when present: a key that was not there is not added). */
const RECORD = ["createdAt", "reading", "weather", "trace", "panel", "leadUp", "dayFlow", "panelDay", "regulation"] as const;

/** What a conversion gives: the spots, and a line for each oddity it carried (the store reports each). */
export interface Converted { spots: Spot[]; said: string[] }

/** One record's section handles dropped: `section`, a trace's `path` (its count kept), a panel row's `route`. */
function clean(raw: Raw): Raw {
  const { section: _section, ...rec } = raw;
  const trace = rec.trace;
  if (isObj(trace) && "path" in trace) {
    const { path, ...facts } = trace;
    rec.trace = { ...facts, reaches: Array.isArray(path) ? path.length : 0 };
  }
  const panel = rec.panel;
  if (isObj(panel) && Array.isArray(panel.rows)) rec.panel = stripRoutes(panel as unknown as PanelAnswer);
  return rec;
}

/** Notes as text: null or absent is "" (0.10.0 read it so); anything else is kept as it was, and said. */
function notesOf(v: unknown, kept: Raw, at: string, said: string[]): string {
  if (typeof v === "string") return v;
  if (v !== undefined && v !== null) { kept.notes = v; said.push(`${at}'s notes are not text: kept as they were`); }
  return "";
}

/** Photos as references: not a list reads as none (0.10.0); anything that is not a reference is kept, and said. */
function photosOf(v: unknown, kept: Raw, at: string, said: string[]): string[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) { kept.photos = v; said.push(`${at}'s photos are not a list: kept as they were`); return []; }
  const odd = v.filter((r) => typeof r !== "string");
  if (odd.length) { kept.photos = odd; said.push(`${at} holds a photo entry that is not a reference: kept as it was`); }
  return v.filter((r): r is string => typeof r === "string");
}

/**
 * One old record (the spot's own fields, or a later visit) as a visit of the new shape. `day`: its `visitedAt`, or the
 * spot's `createdAt` when it has none (its own value kept). `extra`: keys no app of ours wrote, carried.
 */
function visitOf(raw: Raw, id: string, notes: unknown, at: string, smallWater: unknown, dayFallback: number,
                 extra: Raw, said: string[]): Raw {
  const rec = clean(raw);
  const kept: Raw = { ...extra };
  const v: Raw = { id };
  if (typeof rec.visitedAt === "number") v.visitedAt = rec.visitedAt;
  else {
    v.visitedAt = dayFallback;
    if ("visitedAt" in rec) kept.visitedAt = rec.visitedAt;
    said.push(`${at} has no day: kept with the spot's`);
  }
  for (const k of RECORD) if (k in rec) v[k] = rec[k];
  v.notes = notesOf(notes, kept, at, said);
  v.photos = photosOf(rec.photos, kept, at, said);
  v.rating = isRating(rec.rating) ? rec.rating : null;
  v.clarity = null;
  if (smallWater !== undefined) v.smallWater = smallWater;
  if (Object.keys(kept).length) v.visitKept = kept;
  return v;
}

function convertOld(raw: Raw, n: number, said: string[]): Spot {
  const id = typeof raw.id === "string" ? raw.id : `spot-${n + 1}`;
  const what = `spot ${id}`;
  const spotKept: Raw = {};
  if (typeof raw.id !== "string") { if ("id" in raw) spotKept.id = raw.id; said.push(`entry ${n + 1} has no id: kept as ${what}`); }
  const firstExtra: Raw = {};
  for (const k of Object.keys(raw)) {
    if (k in OLD_SPOT) continue;
    spotKept[k] = raw[k];
    said.push(`${what} holds "${k}", unknown to this app: carried as it was`);
  }
  const promoted = raw.visitId !== undefined && raw.visitId !== null;
  const firstId = typeof raw.visitId === "string" ? raw.visitId : id;
  if (promoted && typeof raw.visitId !== "string") { spotKept.visitId = raw.visitId; said.push(`${what}'s first visit id is not text: kept as it was`); }
  const day = typeof raw.createdAt === "number" ? raw.createdAt : 0;

  // the first visit: the spot's own fields (a promoted one keeps its notes; an unpromoted one's are the spot's `about`)
  const visits: Raw[] = [visitOf(raw, firstId, promoted ? raw.notes : undefined, what, raw.smallWater, day, firstExtra, said)];

  const later = raw.visits === undefined || raw.visits === null ? [] : raw.visits;
  if (!Array.isArray(later)) { spotKept.visits = later; said.push(`${what}'s visits are not a list: kept as they were`); }
  const notVisits: unknown[] = [];
  (Array.isArray(later) ? later : []).forEach((v, i) => {
    const at = `${what}'s visit ${i + 1}`;
    if (!isObj(v)) { notVisits.push(v); said.push(`${at} is not a visit: kept as it was`); return; }
    const vid = typeof v.id === "string" ? v.id : `${id}-v${i + 2}`;
    const extra: Raw = {};
    if (typeof v.id !== "string") { if ("id" in v) extra.id = v.id; said.push(`${at} has no id: kept as ${vid}`); }
    for (const k of Object.keys(v)) {
      if (OLD_VISIT.has(k)) continue;
      extra[k] = v[k];
      said.push(`${at} holds "${k}", unknown to this app: carried as it was`);
    }
    visits.push(visitOf(v, vid, v.notes, at, raw.smallWater, day, extra, said));
  });
  if (notVisits.length) spotKept.visits = notVisits;
  // a second visit with an id already taken: renamed after it, the same way every time (`<id>-2`, `-3` …)
  const taken = new Set<string>();
  for (const v of visits) {
    const was = v.id as string;
    let vid = was;
    for (let k = 2; taken.has(vid); k++) vid = `${was}-${k}`;
    if (vid !== was) { v.id = vid; said.push(`${what} has two visits ${was}: the later kept as ${vid}`); }
    taken.add(vid);
  }

  const spot: Raw = { id };
  for (const [k, to] of Object.entries(OLD_SPOT)) if (to === "spot" && k !== "id" && k in raw) spot[k] = raw[k];
  spot.about = promoted ? "" : notesOf(raw.notes, spotKept, what, said);
  spot.folder = null;
  // oldest first; a tie keeps the first visit first (a stable sort)
  spot.visits = visits.sort((a, b) => (a.visitedAt as number) - (b.visitedAt as number));
  if (Object.keys(spotKept).length) spot.kept = spotKept;
  return spot as unknown as Spot;
}

/** The old shape's first-visit fields: a spot holding any of them is an old spot, whatever else it holds. */
const OLD_ONLY = ["visitedAt", "notes", "photos", "reading", "weather", "trace", "panel", "leadUp", "dayFlow", "panelDay",
                  "rating", "regulation", "smallWater", "visitId", "section"];

/**
 * A spot in the new shape, EXACTLY: an id, `about` (text) and `folder` (an id or null), none of the old shape's
 * first-visit fields, and a list of visits, each with an id, a day, notes and photos. (T1317 E) The list may be EMPTY: a
 * spot saved with "Skip: spot only", or whose last visit was removed. An older app's spot is never read as one: it always
 * holds its first visit's fields (`OLD_ONLY`), so it is converted, never kept as it is.
 */
export function isNewSpot(raw: unknown): raw is Spot {
  return isObj(raw) && typeof raw.id === "string" && typeof raw.about === "string"
    && (raw.folder === null || typeof raw.folder === "string") && !OLD_ONLY.some((k) => k in raw)
    && Array.isArray(raw.visits)
    && raw.visits.every((v) => isObj(v) && typeof v.id === "string" && typeof v.visitedAt === "number"
                              && typeof v.notes === "string" && Array.isArray(v.photos));
}

/**
 * THE CONVERSION: a spot list as an older app stored it (parsed JSON) in, the same spots in the T1317 shape out, with a
 * line for every oddity carried. Pure. Throws `SpotsUnconvertible` only for a list that is not one; an entry that is
 * not a spot at all (not an object) is said and stays in the old file: no screen ever showed it.
 */
export function convertSpots(old: unknown): Converted {
  if (!Array.isArray(old)) throw new SpotsUnconvertible("the file is not a list");
  const spots: Spot[] = [], said: string[] = [];
  old.forEach((raw, n) => {
    if (isNewSpot(raw)) spots.push(raw);
    else if (!isObj(raw)) said.push(`entry ${n + 1} is not a spot: left in the old file`);
    else spots.push(convertOld(raw, n, said));
  });
  // a second spot with an id already taken: renamed after it, the same way every time (`<id>-2` …); its visits, and so
  // the names its photos are filed under, are unchanged
  const taken = new Set<string>();
  spots.forEach((sp, i) => {
    let id = sp.id;
    for (let k = 2; taken.has(id); k++) id = `${sp.id}-${k}`;
    if (id !== sp.id) { said.push(`two spots ${sp.id}: the later kept as ${id}`); spots[i] = { ...sp, id }; }
    taken.add(id);
  });
  return { spots, said };
}

/** The new file's list, checked: every spot in the new shape (one that is not is a fault, said by the store). */
export function readSpots(v: unknown): Spot[] {
  if (!Array.isArray(v)) throw new SpotsUnconvertible("the file is not a list");
  v.forEach((raw, n) => { if (!isNewSpot(raw)) throw new SpotsUnconvertible(`entry ${n + 1} is not a spot`); });
  return v as Spot[];
}
