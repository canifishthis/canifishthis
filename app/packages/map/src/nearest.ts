/**
 * (T1984) THE SECTIONS DRAWN NEAREST A POINT, for both renderers: from the shapes the engine hands back for the water on
 * screen, how far each section is from the point. The add page lists them under its map, so a water can be picked with no
 * tap on the map.
 */
import type { Bbox, LatLon } from "@app/core";
import { sectionOfFeature } from "./tile-keys";

/** A section and how far its drawn shape is from the point. */
export interface NearSection { section: number; km: number }

const KM_LAT = 110.574, KM_LON = 111.32;
type Ring = readonly (readonly number[])[];

/** A shape's lines, and whether they close an area (a lake). */
function linesOf(g: unknown): { lines: readonly Ring[]; area: boolean } {
  const { type, coordinates: c } = (g ?? {}) as { type?: string; coordinates?: unknown };
  if (type === "LineString") return { lines: [c as Ring], area: false };
  if (type === "MultiLineString") return { lines: c as Ring[], area: false };
  if (type === "Polygon") return { lines: c as Ring[], area: true };
  if (type === "MultiPolygon") return { lines: (c as Ring[][]).flat(), area: true };
  return { lines: [], area: false };
}

/** From the point to a shape, in km; 0 inside an area; null: not a shape with lines. */
export function kmToShape(at: LatLon, geometry: unknown): number | null {
  const { lines, area } = linesOf(geometry), kx = KM_LON * Math.cos((at.lat * Math.PI) / 180);
  let best = Infinity, inside = false;
  for (const line of lines) for (let i = 1; i < line.length; i++) {
    const ax = (line[i - 1]![0]! - at.lon) * kx, ay = (line[i - 1]![1]! - at.lat) * KM_LAT;
    const bx = (line[i]![0]! - at.lon) * kx, by = (line[i]![1]! - at.lat) * KM_LAT;
    const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
    const t = len === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len));
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
    // even-odd: a hole's ring takes the point out again (an island is not the lake)
    if (area && ay > 0 !== by > 0 && ax - (ay * dx) / dy > 0) inside = !inside;
  }
  return best === Infinity ? null : inside ? 0 : best;
}

/** Every section of these atlas features, nearest the point first, each once. */
export function nearestSections(features: readonly { id?: unknown; geometry?: unknown }[], at: LatLon): NearSection[] {
  const best = new Map<number, number>();
  for (const f of features) {
    const section = sectionOfFeature(f.id), km = section === null ? null : kmToShape(at, f.geometry);
    if (section !== null && km !== null && km < (best.get(section) ?? Infinity)) best.set(section, km);
  }
  return [...best].map(([section, km]) => ({ section, km })).sort((a, b) => a.km - b.km);
}

/** Is the point on the screen? Away from it, what is drawn says nothing about what is near it. */
export const pointIn = ([w, s, e, n]: Bbox, { lat, lon }: LatLon): boolean => lon >= w && lon <= e && lat >= s && lat <= n;
