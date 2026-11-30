/**
 * Reading spots written by an older app, and THE ONE-TIME CONVERSION to the stored shape of T1317 (a spot + its visits).
 *
 * OWNER 2026-11-30: "B: rewrite once into spot + visits list", and the approved rule: NO saved spot, visit or photo may
 * be lost. So the conversion is PURE (old list in, new list out, `convertSpots`), the store writes its answer to a NEW
 * file and never changes the old one (`./core`), and every field an older app ever wrote is accounted for here, one by
 * one (`OLD_SPOT`, `OLD_VISIT`): carried, moved, or dropped for a stated reason. Anything else is REFUSED loudly
 * (`SpotsUnconvertible`): the old file stays as it is and the reader is told, never a spot quietly cut short.
 *
 * THE OLD SHAPE (T294 to 0.10.0): a spot's own fields ARE its first visit (from `visitedAt` to `panelDay`, with `notes`,
 * `photos` and `rating`), `visits` the later ones, `visitId` the first visit's own id once a later one had been promoted
 * into the fields. THE RULES:
 *   - the first visit keeps the id its photos are filed under (`visitId ?? id`); no photo reference changes;
 *   - the first visit's notes become the spot's `about` (owner: "Move into the description"), and it starts with notes
 *     ""; later visits keep theirs;
 *   - `rating` carries as the screen read it (a rating, else null); `clarity` and `folder` start null;
 *   - `smallWater` was the spot's and the page laid it over EVERY visit (`visitSpot`, 0.10.0), so every visit gets it;
 *   - `section`, a trace's `path` and a panel row's `route` are section handles, dropped as they always were on load
 *     (AGENTS 5; the trace keeps its reach count); `regulation` (before 2026-09-23) is carried onto the first visit.
 *
 * A list already in the new shape (no `visitedAt` on the spot) is checked and returned as it is, so converting twice is
 * converting once.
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

/** A spot list that cannot be converted without losing something: the old file is kept as it is (`./core`). */
export class SpotsUnconvertible extends Error {
  constructor(what: string) {
    super(`The saved spots could not be converted: ${what}.`);
    this.name = "SpotsUnconvertible";
  }
}

/** Every key a spot of an older app holds, and where it goes. */
const OLD_SPOT = {
  "id": "spot", "createdAt": "spot", "updatedAt": "spot", "lat": "spot", "lon": "spot", "item": "spot", "waterName": "spot",
  "title": "spot", "parking": "spot",
  "notes": "about",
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
const RECORD = ["visitedAt", "createdAt", "reading", "weather", "trace", "panel", "leadUp", "dayFlow", "panelDay",
                "regulation"] as const;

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

const text = (v: unknown, what: string): string => {
  if (v === undefined) return "";
  if (typeof v !== "string") throw new SpotsUnconvertible(`${what}'s notes are not text`);
  return v;
};

/** A record's photos. None stored (absent, or null as an early app could leave it: S1 read both as none) is none. */
const photoList = (v: unknown, what: string): string[] => {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || !v.every((r) => typeof r === "string")) throw new SpotsUnconvertible(`${what}'s photos are not a list`);
  return [...v] as string[];
};

/** One old record (the spot's own fields, or a later visit) as a visit of the new shape. */
function visitOf(raw: Raw, id: string, notes: string, what: string, smallWater: unknown): Raw {
  const rec = clean(raw);
  const v: Raw = { id };
  for (const k of RECORD) if (k in rec) v[k] = rec[k];
  v.notes = notes;
  v.photos = photoList(rec.photos, what);
  v.rating = isRating(rec.rating) ? rec.rating : null;
  v.clarity = null;
  if (smallWater !== undefined) v.smallWater = smallWater;
  return v;
}

function convertOld(raw: Raw, where: string): Spot {
  const id = raw.id;
  if (typeof id !== "string" || typeof raw.visitedAt !== "number") throw new SpotsUnconvertible(`${where} has no id or day`);
  const what = `spot ${id}`;
  for (const k of Object.keys(raw)) if (!(k in OLD_SPOT)) throw new SpotsUnconvertible(`${what} holds "${k}", unknown to this app`);
  const firstId = raw.visitId === undefined ? id : raw.visitId;
  if (typeof firstId !== "string") throw new SpotsUnconvertible(`${what}'s first visit has no id`);
  const smallWater = raw.smallWater;

  const later = raw.visits === undefined ? [] : raw.visits;
  if (!Array.isArray(later)) throw new SpotsUnconvertible(`${what}'s visits are not a list`);
  const visits: Raw[] = [visitOf(raw, firstId, "", what, smallWater)];
  later.forEach((v, n) => {
    const at = `${what}'s visit ${n + 1}`;
    if (!isObj(v) || typeof v.id !== "string" || typeof v.visitedAt !== "number") throw new SpotsUnconvertible(`${at} is not a visit`);
    for (const k of Object.keys(v)) if (!OLD_VISIT.has(k)) throw new SpotsUnconvertible(`${at} holds "${k}", unknown to this app`);
    visits.push(visitOf(v, v.id, text(v.notes, at), at, smallWater));
  });
  if (new Set(visits.map((v) => v.id)).size !== visits.length) throw new SpotsUnconvertible(`${what} has two visits with one id`);

  const spot: Raw = {};
  for (const [k, to] of Object.entries(OLD_SPOT)) if (to === "spot" && k in raw) spot[k] = raw[k];
  spot.about = text(raw.notes, what);
  spot.folder = null;
  // oldest first; a tie keeps the first visit first (a stable sort)
  spot.visits = visits.sort((a, b) => (a.visitedAt as number) - (b.visitedAt as number));
  return spot as unknown as Spot;
}

/** A spot in the new shape, checked: an id, and at least one visit, each with an id, a day and a photo list. */
function checkNew(raw: Raw, where: string): Spot {
  if (typeof raw.id !== "string") throw new SpotsUnconvertible(`${where} has no id`);
  const what = `spot ${raw.id}`;
  if (!Array.isArray(raw.visits) || raw.visits.length === 0) throw new SpotsUnconvertible(`${what} has no visits`);
  for (const v of raw.visits) {
    if (!isObj(v) || typeof v.id !== "string" || typeof v.visitedAt !== "number" || !Array.isArray(v.photos))
      throw new SpotsUnconvertible(`${what} holds a visit that is not one`);
  }
  return raw as unknown as Spot;
}

/**
 * THE CONVERSION: a spot list as an older app stored it (parsed JSON) in, the same spots in the T1317 shape out. Pure;
 * throws `SpotsUnconvertible` rather than lose anything. A spot already in the new shape is checked and kept as it is.
 */
export function convertSpots(old: unknown): Spot[] {
  if (!Array.isArray(old)) throw new SpotsUnconvertible("the file is not a list");
  return old.map((raw, n) => {
    if (!isObj(raw)) throw new SpotsUnconvertible(`entry ${n + 1} is not a spot`);
    return "visitedAt" in raw ? convertOld(raw, `entry ${n + 1}`) : checkNew(raw, `entry ${n + 1}`);
  });
}

/** The new file's list, checked: every spot in the new shape (one of the old shape there is a fault, said). */
export function readSpots(v: unknown): Spot[] {
  if (!Array.isArray(v)) throw new SpotsUnconvertible("the file is not a list");
  return v.map((raw, n) => {
    if (!isObj(raw) || "visitedAt" in raw) throw new SpotsUnconvertible(`entry ${n + 1} is not a spot`);
    return checkNew(raw, `entry ${n + 1}`);
  });
}
