/**
 * (T2178, owner 2027-01-01 "we want to add our clarity model to 1.1 too") HOW CLEAR THE RIVERS ARE, today and the days after, by our own model,
 * given by the gauge feed.
 *
 * NOTHING WRITES IT YET, and no screen shows it. When the feed's index names a file (`clarity`), it says for each stretch of river one of
 * four steps a day and how sure the step is. A stretch it leaves out has no answer, and so has a day past its last: never the nearest one.
 *
 * BOUND TO ONE CUT OF THE SECTIONS (`section_handles`), as the river lists are (riverLists.ts): a file for another cut is not used, and the index
 * names a list, one for each cut that is still in use. A key this app does not know refuses the file. Anything out of shape throws.
 *
 * ITS DAYS ARE DATES (the province's, Vancouver), so a file of yesterday answers today with its second day. Past `CLARITY_MOST_HOURS` it
 * answers nothing: old flow costs the estimate a quarter to a third of its skill after rain.
 */
import { isIsoDay } from "./day";
import { FEED_FORMATS } from "./feedFormats.generated";
import { feedFileOf, type FeedFile } from "./feedFile";

/** 0 very clear, 1 clear, 2 coloured, 3 muddy or milky */
export type ClarityStep = 0 | 1 | 2 | 3;
/** 0 a guess, 1 measured nearby, 2 measured here */
export type ClaritySure = 0 | 1 | 2;
export interface ClarityAt { readonly step: ClarityStep; readonly sure: ClaritySure }

export interface RiverClarity {
  readonly section_handles: string;
  /** when the estimate was made, ISO */
  readonly madeAt: string;
  /** the days it answers for, "YYYY-MM-DD", the first the day it was made */
  readonly days: readonly string[];
  /** the sections, ascending */
  readonly sids: Uint32Array;
  /** by day, then section: the step, or `NONE` */
  readonly steps: readonly Uint8Array[];
  readonly sure: Uint8Array;
  /** (T2180) the same by stretch of river, finer than a section: for the map's drops (clarityPlaces.ts says where each stretch is) */
  readonly stretches: { readonly set: string; readonly steps: readonly Uint8Array[] } | null;
}

const NONE = 255;
/** (T2193) today and eight days, as far as our flow forecast goes: the ninth still beats the usual level of the season */
const MOST_DAYS = 9;
/** a daily file, and six hours for a late one */
export const CLARITY_MOST_HOURS = 30;
const HOUR = 3_600_000;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const fail = (what: string): never => { throw new Error(`river clarity: ${what}`); };

/** The file the index's `clarity` names for these sections, in a format this app reads; null: none. Throws on one out of shape. */
export function clarityRef(index: unknown, handles: string): FeedFile | null {
  const all = isObj(index) ? index.clarity : undefined;
  if (all === undefined || all === null) return null;
  if (!Array.isArray(all)) return fail("the index's clarity is no list");
  const r = all.find((x) => isObj(x) && x.format === FEED_FORMATS.riverClarity && x.section_handles === handles) as Obj | undefined;
  return r ? feedFileOf(r.file, "river clarity: the file's") : null;
}

const KEYS = ["format", "section_handles", "made_at", "from", "sid", "steps", "sure", "stretches"];
/** the name of a set of stretches: a daily file and a places file that carry the same one speak of the same stretches, in the same order */
export const CLARITY_SET = /^[0-9a-f]{12}$/;
const MOST_STRETCHES = 50_000;

/** One digit a section: `most` the highest, "-" none (where it may be). */
function digits(v: unknown, what: string, n: number, most: number, none: boolean): Uint8Array {
  if (typeof v !== "string" || v.length !== n) return fail(`${what} is not ${n} long`);
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const c = v.charCodeAt(i) - 48;
    if (c >= 0 && c <= most) out[i] = c;
    else if (none && v[i] === "-") out[i] = NONE;
    else fail(`${what} holds ${JSON.stringify(v[i])}`);
  }
  return out;
}

function stretchesOf(v: unknown, days: number): RiverClarity["stretches"] {
  if (v === undefined) return null;
  if (!isObj(v) || Object.keys(v).some((k) => k !== "set" && k !== "steps")) return fail("stretches is not a set and its steps");
  if (typeof v.set !== "string" || !CLARITY_SET.test(v.set)) return fail(`the set of stretches is ${JSON.stringify(v.set)}`);
  const steps = v.steps;
  if (!Array.isArray(steps) || steps.length !== days) return fail(`the stretches are not told for ${days} days`);
  const n = typeof steps[0] === "string" ? steps[0].length : 0;
  if (!n || n > MOST_STRETCHES) return fail(`${n} stretches`);
  return { set: v.set, steps: steps.map((d, i) => digits(d, `stretches of day ${i}`, n, 3, true)) };
}

/** `river-clarity/1`, whole and checked. Throws on anything out of shape, and on a file cut for other sections than `handles`. */
export function decodeRiverClarity(doc: unknown, handles: string): RiverClarity {
  if (!isObj(doc) || doc.format !== FEED_FORMATS.riverClarity) return fail(`not a ${FEED_FORMATS.riverClarity} file`);
  if (doc.section_handles !== handles) return fail(`cut for section handles ${String(doc.section_handles)}, not ${handles}`);
  const more = Object.keys(doc).filter((k) => !KEYS.includes(k));
  if (more.length) fail(`the file has ${more.join(", ")}, which this app does not know`);
  const madeAt = doc.made_at;
  if (typeof madeAt !== "string" || !isIsoDay(madeAt.slice(0, 10)) || !/^T[\d:.]+Z$/.test(madeAt.slice(10)) || Number.isNaN(Date.parse(madeAt))) return fail(`made_at is ${JSON.stringify(madeAt)}`);
  if (!isIsoDay(doc.from)) return fail(`from is ${JSON.stringify(doc.from)}`);
  const from = Date.parse(`${doc.from}T00:00:00Z`);
  if (!Array.isArray(doc.sid) || !Array.isArray(doc.steps)) return fail("sid or steps is no list");
  const n = doc.sid.length, count = doc.steps.length;
  if (!n || count < 1 || count > MOST_DAYS) return fail(`${n} sections and ${count} days`);
  const sids = new Uint32Array(n);
  let s = 0;
  (doc.sid as unknown[]).forEach((d, i) => {
    if (typeof d !== "number" || !Number.isInteger(d) || d < (i ? 1 : 0)) return fail(`sid step is ${JSON.stringify(d)}`);
    s += d;
    if (s > 0xffffffff) fail("a section past the last");
    sids[i] = s;
  });
  return { section_handles: handles, madeAt, sids,
    days: Array.from({ length: count }, (_, i) => new Date(from + i * 24 * HOUR).toISOString().slice(0, 10)),
    steps: (doc.steps as unknown[]).map((d, i) => digits(d, `steps of day ${i}`, n, 3, true)), sure: digits(doc.sure, "sure", n, 2, false),
    stretches: stretchesOf(doc.stretches, count) };
}

/** May it still be read at `now` (epoch ms)? Made ahead of the clock by more than an hour counts as not. */
export function clarityCurrent(c: RiverClarity, now: number): boolean {
  const age = now - Date.parse(c.madeAt);
  return age <= CLARITY_MOST_HOURS * HOUR && age >= -HOUR;
}

/** A section's answer on a day ("YYYY-MM-DD", Vancouver's), or null: not in the file, or not for that day. */
export function clarityOn(c: RiverClarity, sid: number, day: string): ClarityAt | null {
  const d = c.days.indexOf(day);
  if (d < 0) return null;
  let lo = 0, hi = c.sids.length - 1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1, at = c.sids[m]!;
    if (at === sid) {
      const step = c.steps[d]![m]!;
      return step === NONE ? null : { step: step as ClarityStep, sure: c.sure[m]! as ClaritySure };
    }
    if (at < sid) lo = m + 1; else hi = m - 1;
  }
  return null;
}
