/**
 * (T1264, owner 2026-11-27: "adress but as query params?") THE MAP'S SPOT IN THE PAGE ADDRESS, ON THE WEB ONLY:
 * `?lat=<deg>&lon=<deg>&z=<zoom>` — the browse map's centre and zoom, so a reload (or a link copied from the address bar)
 * opens the map at the same place. Written while the map settles (`apps/mobile` `systemBack.web.ts`, the History API's one
 * file: it REPLACES the entry, never pushes, so the back rules are untouched) and read once at start (`startLink.web.ts`).
 *
 * A LINK THAT OPENS A WATER (or a box, `show`, a spot, a gauge) STILL WINS: the camera is the link's, never the address's
 * (`mapSpotOf`); and a water on screen carries no spot (`withSpot` is given none there). A spot is a POSITION: never a
 * section id or a dense id in an address (AGENTS 5) — it is three numbers.
 */
import type { Route } from "./route";

/** The three query keys the spot owns, in the order they are written. */
export const SPOT_KEYS = ["lat", "lon", "z"] as const;
export interface MapSpot { lat: number; lon: number; zoom: number }

/** Degrees to 5 places (about a metre, as `routeSearch` writes a point), zoom to 2: a reload lands where the map was. */
const deg = (x: number): string => String(Math.round(x * 1e5) / 1e5);
const zoomS = (z: number): string => String(Math.round(z * 100) / 100);
const NUM = /^-?\d+(\.\d+)?$/;

/**
 * The spot named by a page's query, null when it names none. Throws, naming the key, on a part of one or a value that is
 * not a place (the start link's rule: a typo never opens some other place silently).
 */
export function parseMapSpot(search: string): MapSpot | null {
  const q = new URLSearchParams(search);
  const got = SPOT_KEYS.filter((k) => q.has(k));
  if (got.length === 0) return null;
  const bad = (k: string, what: string): never => { throw new Error(`start link: ${k}=${q.get(k)} is not ${what}`); };
  const missing = SPOT_KEYS.find((k) => !q.has(k));
  if (missing) bad(got[0]!, `a map spot without ${missing} (lat, lon and z come together)`);
  const num = (k: string, lo: number, hi: number, what: string): number => {
    const v = q.get(k)!;
    const n = NUM.test(v) ? Number(v) : NaN;
    return n >= lo && n <= hi ? n : bad(k, what);
  };
  return { lat: num("lat", -90, 90, "a latitude (-90..90)"), lon: num("lon", -180, 180, "a longitude (-180..180)"),
           zoom: num("z", 0, 24, "a zoom (0..24)") };
}

/**
 * The query with the spot set (rounded) or, given null, removed; every other key stays. Returns "" or "?…".
 * A point's comma and a number's dot read as typed.
 */
export function withSpot(search: string, spot: MapSpot | null): string {
  const q = new URLSearchParams(search);
  for (const k of SPOT_KEYS) q.delete(k);
  if (spot) { q.set("lat", deg(spot.lat)); q.set("lon", deg(spot.lon)); q.set("z", zoomS(spot.zoom)); }
  const out = q.toString().replace(/%3A/gi, ":").replace(/%2C/gi, ",");
  return out ? `?${out}` : "";
}

/** (T1837) the phone's page frames the map on boxes (`landOnBox`): the box about 300 px wide and high round the spot at its zoom (the map's
 *  world is 512 px at zoom 0), so a phone opens at close to the zoom the link was copied at. */
export function boxOfSpot({ lat, lon, zoom }: MapSpot): readonly [number, number, number, number] {
  const half = (150 * 360) / (512 * 2 ** zoom), tall = half * Math.cos((lat * Math.PI) / 180);
  return [Math.max(-180, lon - half), Math.max(-85, lat - tall), Math.min(180, lon + half), Math.min(85, lat + tall)];
}

/** The spot the address keeps for a route: only the browse map's (a water, a gauge or an open spot has its own place). */
export const spotRoute = (r: Route): boolean => r.mode === "browse" && r.spot === null && r.adding === null;

/**
 * The camera the app opens on: the link's spot, unless the link opens something else — a water (`regs`, or a place `blk`+`m`),
 * a box (`fit`), `show`, a gauge, an open spot or a browse tab's own, all of which the start link has parsed into `link`
 * (null: the page names none of them, the spot alone applies). The water link wins.
 */
type SpotLink = { route: Route; place: unknown; arrive: unknown; fit?: unknown };
const opensElsewhere = (l: SpotLink): boolean => !!(l.place || l.arrive || l.fit || !spotRoute(l.route));
export function mapSpotOf(search: string, link: SpotLink | null): MapSpot | null {
  if (link && opensElsewhere(link)) return null;
  return parseMapSpot(search);
}

/**
 * (T1264 review, W46) What a winning link leaves unopened: the spot keys beside it, said like every other dropped key
 * (`StartLink.dropped`, `reportDropped`; never dropped without a word), malformed or not.
 */
export function spotDropped(search: string, link: SpotLink | null): string[] {
  if (!link || !opensElsewhere(link)) return [];
  const q = new URLSearchParams(search);
  return SPOT_KEYS.filter((k) => q.has(k)).map((k) => `start link: ${k}= does nothing beside a water, place, box, gauge or spot: dropped`);
}
