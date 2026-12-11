/**
 * (0.12.1 proposals, lane P4: AGENTS 34d) THE WORDS AND SENTENCES OF TWO PROPOSALS, each option a whole look the owner
 * picks from pictures (`./proposalLooks.ts`). Every word here is a PROPOSAL until he says yes; only the pick's words stay.
 *
 *   T1476  a spot's "next days": the picked day read as one statement (the "none alike" and "most like" lines made one),
 *          one idea per line, the factors as rows (label | value).
 *   T1482  search by coordinates: the point row ("49.0975, -121.9671", the town it is near) and "Add a spot here".
 *
 * (The satellite proposals, T1502 / T1503 / T1505, are a phone's only and live in `./corridorSave.ts`.)
 */
import { parseCoordinates } from "./addSpot";
import { distanceKm, type LatLon } from "./searchGeometry";

// ---- T1476: the spot's picked day ----------------------------------------------------------------------------------

export const SPOT_DAY_WORDS = {
  /** the head over the tiles (A, C): what a tap does */
  tapWhy: "Tap a day to see why.",
  /** the best day's mark */
  best: "Best",
  /** the picked day's head: "Fri 11 Dec: Good (4.2★)" */
  head: (day: string, word: string, score: string) => `${day}: ${word} (${score})`,
  /** no score for the day */
  headNone: (day: string) => `${day}: no score`,
  rests: (n: number) => (n === 1 ? "From 1 rated visit." : `From ${n} rated visits.`),
  /** the closest visit, said once: "Closest: your 5★ visit on Tue 8 Dec (84% similar)." */
  closest: (stars: string, date: string, pct: number) => `Closest: your ${stars} visit on ${date} (${pct}% similar).`,
  /** the closest visit is still far: one statement, not two that seem to disagree */
  closestFar: (stars: string, date: string, pct: number) =>
    `Closest: your ${stars} visit on ${date}. It is only ${pct}% similar, so this guess is weak.`,
  /** over the factor rows */
  diffHead: "This day compared with that visit",
  /** a day's spoken row (B): "Fri 11 Dec, Good, 4.2 of 5, best day" */
  rowLabel: (day: string, word: string | null, score: string, best: boolean) =>
    `${day}, ${word ?? "no score"}, ${score}${best ? ", best day" : ""}`,
} as const;

/** One factor line ("Rain in the 3 days before: 68.3 mm wetter") as a row: its label and its value. A line with no ": " is
 *  all label. */
export function factorRow(line: string): { readonly label: string; readonly value: string } {
  const at = line.indexOf(": ");
  return at < 0 ? { label: line, value: "" } : { label: line.slice(0, at), value: line.slice(at + 2) };
}

export interface SpotDayInput {
  /** "Fri 11 Dec" */
  readonly day: string;
  /** "Good"; null: no score */
  readonly word: string | null;
  /** "4.2★" */
  readonly score: string;
  readonly rests: number;
  /** the visit the day is most like; null: none compared */
  readonly closest: { readonly stars: string; readonly date: string; readonly pct: number } | null;
  /** the closest visit is not even "similar" */
  readonly far: boolean;
}

/** The picked day as one statement: its head, then one idea per line. */
export function spotDayReading(d: SpotDayInput): { readonly head: string; readonly lines: readonly string[] } {
  const W = SPOT_DAY_WORDS;
  const head = d.word === null ? W.headNone(d.day) : W.head(d.day, d.word, d.score);
  const c = d.closest;
  return { head, lines: [W.rests(d.rests), ...(c ? [(d.far ? W.closestFar : W.closest)(c.stars, c.date, c.pct)] : [])] };
}

/** (T1476 round 2, owner 2026-12-11: tiles picked; "the description under your selection should be ... a nice modern
 *  looking info pane") The pane's words, for its three looks (A summary and rows, B stat tiles, C sections). */
export const SPOT_PANE_WORDS = {
  score: "Score",
  basedOn: "Based on",
  visits: (n: number) => (n === 1 ? "1 rated visit" : `${n} rated visits`),
  closest: "Closest visit",
  /** "4★ on Sun 6 Dec" */
  visit: (stars: string, date: string) => `${stars} on ${date}`,
  similar: (pct: number) => `${pct}% similar`,
  similarHead: "Similar",
  weak: "Weak guess: this day is not much like any of your visits.",
  guessHead: "The guess",
  whyHead: "Why",
  /** "Compared with your 4★ visit on Sun 6 Dec" */
  compared: (stars: string, date: string) => `Compared with your ${stars} visit on ${date}`,
} as const;

/** Which way a factor's value goes, for its arrow: "32 points higher" up, "4 hPa lower" down, "the same" level. */
export function factorTrend(value: string): "up" | "down" | "same" {
  if (/\b(higher|wetter|cloudier|warmer|windier|more)\b/.test(value)) return "up";
  if (/\b(lower|drier|clearer|cooler|calmer|less)\b/.test(value)) return "down";
  return "same";
}

/** A predicted score as stars, whole stars lit: 4.2 -> "★★★★☆". */
export function starRow(value: number, max: number): string {
  const n = Math.max(0, Math.min(max, Math.round(value)));
  return "★".repeat(n) + "☆".repeat(max - n);
}

// ---- T1482: a point typed into search --------------------------------------------------------------------------------

export const POINT_WORDS = {
  /** the group's head over the point row */
  head: "Point",
  /** under the coordinates: the town it is near: "Near Harrison Mills, 12 km" */
  near: (town: string, km: number) => `Near ${town}, ${km} km`,
  /** no town within reach */
  far: "No town near this point",
  /** the point's button (a phone's only: spots never ship on the web) */
  addSpot: "Add a spot here",
  /** the point's other button (C) */
  show: "Show on map",
  /** C's card: what the search text was read as */
  readAs: "This looks like a point on the map.",
  /** the point to a screen reader: "Point 49.0975, -121.9671. Near Harrison Mills, 12 km" */
  label: (at: string, sub: string) => `${POINT_WORDS.head} ${at}. ${sub}`,
} as const;

/** How far a town may be and still name the point (search's own `NEAR_KM` is a water's; a point's is wider). */
const POINT_TOWN_KM = 40;

/** The point a search text reads as, its words, and the town it is near; null: the text is no point (search as before). */
export interface PointResult {
  readonly at: LatLon;
  /** "49.0975, -121.9671" */
  readonly text: string;
  /** "Near Harrison Mills, 12 km" */
  readonly sub: string;
  readonly label: string;
}

export function pointResult(q: string, towns: readonly (LatLon & { readonly name: string })[]): PointResult | null {
  // a single number or a word is never a point: at least two numbers
  if ((q.match(/\d+/g) ?? []).length < 2) return null;
  const r = parseCoordinates(q);
  if (!r.ok) return null;
  const at = r.point;
  let best: { name: string; km: number } | null = null;
  for (const t of towns) {
    const km = distanceKm(at, t);
    if (km <= POINT_TOWN_KM && (best === null || km < best.km)) best = { name: t.name, km };
  }
  const text = `${at.lat.toFixed(4)}, ${at.lon.toFixed(4)}`;
  const sub = best ? POINT_WORDS.near(best.name, Math.max(1, Math.round(best.km))) : POINT_WORDS.far;
  return { at, text, sub, label: POINT_WORDS.label(text, sub) };
}
