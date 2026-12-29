// (T2085) What the water of the gauges around says of ice at a gauge that sends no water temperature: `iceGate` (publish.ts) decides with it.
import { dictRows, pyFloat } from "./py";

/** A gauge as ECCC's real-time list gives it. The list has no height: the same drainage basin, a short distance and gauges that must all agree
 *  stand for it. */
export interface GaugePlace { name: string; lat: number; lon: number }

export function stationPlaces(text: string | null): Map<string, GaugePlace> {
  const out = new Map<string, GaugePlace>();
  for (const r of text ? dictRows(text) : []) {
    const lat = pyFloat(r.Latitude ?? ""), lon = pyFloat(r.Longitude ?? "");
    if (r.ID && lat !== null && lon !== null) out.set(r.ID.trim(), { name: (r["Name / Nom"] ?? "").toUpperCase(), lat, lon });
  }
  return out;
}

/**
 * Water that comes out of a lake or a dam stays above freezing while the rivers around it freeze: such a gauge is not judged by them, nor are
 * they by it. The station's name says it (a lake or harbour, an outlet, a place below a dam) ...
 */
const STILL_WATER = /^(?:(?!\b(?:RIVER|CREEK)\b).)*\b(?:LAKE|RESERVOIR|HARBOUR)\b|\bOUTLET OF\b(?!.*GLACIER)|\bBELOW\b.*\b(?:LAKE|DAM|DIVERSION)\b|\bDIVERSION (?:ABOVE|BYPASS|HEADPOND)|\bFOREBAY\b/;
/** ... or the gauge stands close below one that the name leaves out: the land it drains is little more than that of the lake or dam above it on
 *  the same river (ECCC's `area_km2`, up to 1.3 times), or the river is known to be let out of a
 *  dam (the Peace, the Columbia at Birchbank, the Duncan, the Shuswap near Lumby). */
const BELOW_STILL_WATER = new Set([
  "07FA004", "07FD002", "07FD010", "08NE049", "08NH118",
  "08EC001", "08HA002", "08HB006", "08HB008", "08HD005", "08HD022", "08HD035", "08JA017", "08JB002", "08JB003", "08JE001", "08KH001", "08LC002",
  "08LC003", "08LD001", "08LE031", "08LF033", "08ME003", "08MG013", "08MG014", "08MG022", "08MG027", "08MH002", "08MH005", "08NM002", "08NM050", "08NM085", "09AA006",
]);
const runsFree = (st: string, p: GaugePlace): boolean => !BELOW_STILL_WATER.has(st) && !STILL_WATER.test(p.name);

/** as far as a gauge may stand to speak for another in its basin: the next valley or two. In the Liard's basin (10) gauges stand 200 km apart, and no
 *  mild coast lies between them */
const NEAR_KM = 75;
const LIARD_KM = 250;
const NEAREST = 3;
/** one thermometer alone, or one cold creek, marks no other gauge */
const AT_LEAST = 2;

export interface IceNear {
  /** the water, °C, at the nearest gauges that send it; empty: none is known */
  temps: readonly number[];
  /** are these near enough, and enough of them, to say that there is ice at a gauge not marked yet? */
  speak: boolean;
}

const km = (a: GaugePlace, b: GaugePlace): number =>
  111.2 * Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180)));

/** `temps`: this run's water temperatures, none past the age limit of a reading (`fetchTemperatures`). */
export function iceNear(st: string, places: ReadonlyMap<string, GaugePlace>, temps: ReadonlyMap<string, readonly [string, number]>): IceNear {
  const at = places.get(st);
  if (!at) return { temps: [], speak: false };
  const all: { id: string; far: number; c: number }[] = [];
  for (const [id, [, c]] of temps) {
    const p = places.get(id);
    if (id !== st && p && runsFree(id, p)) all.push({ id, far: km(at, p), c });
  }
  all.sort((x, y) => x.far - y.far || (x.id < y.id ? -1 : 1));
  const [basin, limit] = st.startsWith("10") ? ["10", LIARD_KM] : [st.slice(0, 3), NEAR_KM];
  const near = all.filter((x) => x.id.startsWith(basin) && x.far <= limit).slice(0, NEAREST);
  // none near: the nearest anywhere can still say that the cold is over, so a mark always has an end
  return { temps: (near.length ? near : all.slice(0, 1)).map((x) => x.c), speak: near.length >= AT_LEAST && runsFree(st, at) };
}
