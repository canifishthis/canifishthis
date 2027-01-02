/**
 * (T2180, owner 2027-01-01 "Make sure it can do stuff like chaekamus with the color changing midway") WHERE THE STRETCHES OF THE CLARITY FILE ARE:
 * points about every 2 km along each, for the map's drops. NO SCREEN SHOWS THEM YET.
 *
 * A section of the release is not cut where a river's clarity changes, so these points carry their own places. They belong to the model, not to a
 * data release: a new model brings a new file and needs no data build. `set` names the stretches and their order, and the daily file carries the same
 * name; two that differ give no drops, never wrong ones.
 */
import { FEED_FORMATS } from "./feedFormats.generated";
import { feedFileOf, type FeedFile } from "./feedFile";
import { CLARITY_SET, type RiverClarity } from "./riverClarity";

export interface ClarityPlaces {
  readonly set: string;
  /** the number of stretches */
  readonly stretches: number;
  /** by point: its stretch, and where it is, degrees */
  readonly stretch: Uint32Array;
  readonly lat: Float64Array;
  readonly lon: Float64Array;
  /** (T2195) by stretch: the first zoom at which the map draws its river; null in a file that does not say */
  readonly z: readonly number[] | null;
}
/** the zooms a river can first be drawn at (the ladder's, `zoomForMagnitude`) */
const Z = [4, 13] as const;

const MOST_POINTS = 400_000;
/** the file's places are whole ten-thousandths of a degree, about 10 m */
const UNIT = 10_000;
/** B.C. and a little around it */
const LAT = [47, 61] as const, LON = [-142, -113] as const;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const fail = (what: string): never => { throw new Error(`clarity places: ${what}`); };

/** The places file the index names for this set, or null. Throws on one out of shape. */
export function clarityPlacesRef(index: unknown, set: string): FeedFile | null {
  const all = isObj(index) ? index.clarity_places : undefined;
  if (all === undefined || all === null) return null;
  if (!Array.isArray(all)) return fail("the index's clarity_places is no list");
  const r = all.find((x) => isObj(x) && x.format === FEED_FORMATS.clarityPlaces && x.set === set) as Obj | undefined;
  return r ? feedFileOf(r.file, "clarity places: the file's") : null;
}

/** Each place as its step from the one before. */
function degrees(v: unknown, what: string, n: number, [least, most]: readonly [number, number]): Float64Array {
  if (!Array.isArray(v) || v.length !== n) return fail(`${what} is not a list of ${n}`);
  const out = new Float64Array(n);
  let at = 0;
  for (let i = 0; i < n; i++) {
    const d: unknown = v[i];
    if (!Number.isInteger(d)) return fail(`${what} holds ${JSON.stringify(d)}`);
    at += d as number;
    const deg = at / UNIT;
    if (deg < least || deg > most) return fail(`${what} ${deg} is not in B.C.`);
    out[i] = deg;
  }
  return out;
}

/** `clarity-places/1`, whole and checked. Throws on anything out of shape, and on a file of another set than `asked`. */
export function decodeClarityPlaces(doc: unknown, asked: string): ClarityPlaces {
  if (!isObj(doc) || doc.format !== FEED_FORMATS.clarityPlaces) return fail(`not a ${FEED_FORMATS.clarityPlaces} file`);
  const { set, n } = doc;
  if (typeof set !== "string" || !CLARITY_SET.test(set)) return fail(`set is ${JSON.stringify(set)}`);
  if (set !== asked) return fail(`of the set ${set}, not ${asked}`);
  if (!Array.isArray(n) || !n.length) return fail("n is no list of points a stretch");
  let all = 0;
  for (const c of n as unknown[]) {
    if (!Number.isInteger(c) || (c as number) < 0) return fail(`n holds ${JSON.stringify(c)}`);
    all += c as number;
  }
  if (!all || all > MOST_POINTS) return fail(`${all} points`);
  const stretch = new Uint32Array(all);
  let p = 0;
  (n as number[]).forEach((c, i) => { stretch.fill(i, p, p += c); });
  const z: unknown = doc.z;
  if (z !== undefined && !(Array.isArray(z) && z.length === n.length && z.every((v) => Number.isInteger(v) && v >= Z[0] && v <= Z[1]))) return fail(`z is no list of ${n.length} zooms`);
  return { set, stretches: n.length, stretch, z: (z as number[] | undefined) ?? null, lat: degrees(doc.lat, "lat", all, LAT), lon: degrees(doc.lon, "lon", all, LON) };
}

/** The step of every point on a day ("YYYY-MM-DD"), 255 where there is none; null when the two files speak of other stretches, or not of that day. */
export function clarityAlong(c: RiverClarity, places: ClarityPlaces, day: string): Uint8Array | null {
  const d = c.days.indexOf(day), steps = d < 0 || c.stretches?.set !== places.set ? undefined : c.stretches.steps[d];
  if (!steps || steps.length !== places.stretches) return null;
  return Uint8Array.from(places.stretch, (s) => steps[s]!);
}
