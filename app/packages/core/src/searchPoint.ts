/** (T1482, owner 2026-12-10: "A: row like a place", formats "C") A POINT TYPED INTO SEARCH: the row's words, and the town it is near. */
import { parseCoordinates } from "./addSpot";
import { distanceKm, type LatLon } from "./searchGeometry";

export const POINT_WORDS = {
  /** the group's head over the point row */
  head: "Point",
  /** under the coordinates: the town it is near: "Near Harrison Mills, 12 km" */
  near: (town: string, km: number) => `Near ${town}, ${km} km`,
  /** no town within reach */
  far: "No town near this point",
  /** the point's button (a phone's only: spots never ship on the web) */
  addSpot: "Add a spot here",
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
