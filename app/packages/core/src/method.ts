/**
 * (T213) BAIT BAN AND FLY FISHING ONLY, decoded — MARKS ON THE STANDARD MAP (owner 2026-10-28: "it should just be more
 * styles on the regulations map"), never a colouring of their own: the status colour stays each line's fill, and a thin
 * ink edge is drawn under it, solid for fly fishing only and dashed for a bait ban (@app/map `gearPaint`).
 *
 * The release file `method` (`method/1`, `pipeline/deliver/method.py`) is a projection of the answers' open-days strips
 * (the bits the water page's strip draws), so the map and the strip cannot disagree. Per section and day of the year it
 * says one class, decided in the pipeline:
 *
 *   none     open, neither bait ban nor fly only           no mark
 *   bait     bait ban                                       a dashed edge
 *   fly      fly fishing only / artificial flies only       a solid edge
 *
 * CLOSED IS NOT IN THE FILE: a closed day reads `none` here, and the map draws no mark where the day's status (the
 * status index, the one source for "closed") closes the section. A section the file does not list is `none` every day.
 * Like the status index, every section points at one of a few hundred day-profiles, so the map stores each section's
 * PROFILE label once (feature-state `gm`) and carries the day in its style (`methodDayProfiles`): a day change is a paint
 * change.
 *
 *     "BCMT", u8 1, 8 bytes section_handles,
 *     nProfiles × (nRuns × varint(length << 2 | code)),    366 days each, the status index's leap calendar
 *     nRuns, then gap[], count[], profile[]                 sid runs (absent: none)
 */
import { readingDayOf } from "./statusIndex";
import { runNow, runSliced, YIELD_EVERY, type Steps } from "./sliced";
import { hex2 } from "./format";
import { varints } from "./varints";
const YM = YIELD_EVERY - 1;


export const METHOD_CLASSES = ["none", "bait", "fly"] as const;
export type MethodClass = typeof METHOD_CLASSES[number];

const DAYS = 366;

export interface MethodFacts {
  readonly handles: string;
  /** How many day-profiles the file holds. */
  readonly profiles: number;
  /** The day-profile a section reads its year from; null for one the file does not list (none every day). */
  profileOf(sid: number): number | null;
  /** One profile's class on a reading day 1..366. */
  profileClassOn(profile: number, day: number): MethodClass;
}

export class MethodError extends Error {}

export function decodeMethod(b: Uint8Array, handles: string): MethodFacts {
  return runNow(methodSteps(b, handles));
}

/** (T287) `decodeMethod` in slices (`sliced.ts`): ~50 ms in one piece on a phone. Same answer. */
export function decodeMethodAsync(b: Uint8Array, handles: string): Promise<MethodFacts> {
  return runSliced(methodSteps(b, handles));
}

/** Runs `from` to `to`: gaps and lengths made their first section and the section after their last, in place, and their profiles
 *  checked. `after`: the section after the run before; returns the one after the last. */
function runEnds(starts: Float64Array, ends: Float64Array, prof: Float64Array, nProfiles: number, from: number, to: number, after: number): number {
  let end = after;
  for (let k = from; k < to; k++) {
    if (prof[k]! >= nProfiles) throw new MethodError("method: a run names no profile");
    const first = starts[k]! + end;
    end = first + ends[k]!;
    starts[k] = first;
    ends[k] = end;
  }
  return end;
}

/** The decoder as steps (`runNow` / `runSliced`). */
export function* methodSteps(b: Uint8Array, handles: string): Steps<MethodFacts> {
  if (b.length < 13 || b[0] !== 0x42 || b[1] !== 0x43 || b[2] !== 0x4d || b[3] !== 0x54 || b[4] !== 1)
    throw new MethodError("method: not a method/1 file");
  let digest = "";
  for (let i = 5; i < 13; i++) digest += hex2(b[i]!);
  if (digest !== handles) throw new MethodError(`method: built for handles ${digest}, not ${handles}`);
  let i = 13;
  const nums = new Float64Array(YIELD_EVERY);
  const read = (n: number): void => {
    i = varints(b, i, nums, n);
    if (i < 0) throw new MethodError("method: truncated");
  };
  const varint = (): number => { read(1); return nums[0]!; };
  /** the next `count` varints, a step at a time */
  function* column(count: number): Steps<Float64Array> {
    const out = new Float64Array(count);
    for (let from = 0; from < count; from += YIELD_EVERY) {
      if (from) yield;
      const n = Math.min(YIELD_EVERY, count - from);
      read(n);
      out.set(nums.subarray(0, n), from);
    }
    return out;
  }
  const nProfiles = varint();
  const days = new Uint8Array(nProfiles * DAYS);
  for (let p = 0; p < nProfiles; p++) {
    if ((p & YM) === YM) yield;
    let d = 0;
    for (let r = varint(); r > 0; r--) {
      const x = varint(), len = Math.floor(x / 4), code = x & 3;
      if (code > 2) throw new MethodError(`method: class code ${code}`);
      if (d + len > DAYS) throw new MethodError("method: a profile runs past 366 days");
      days.fill(code, p * DAYS + d, p * DAYS + d + len);
      d += len;
    }
    if (d !== DAYS) throw new MethodError("method: a profile does not cover 366 days");
  }
  const count = varint();
  const starts = yield* column(count);          // each run's gap, then (below) its first section
  yield;
  const ends = yield* column(count);            // each run's length, then the section after its last
  yield;
  const prof = yield* column(count);
  for (let from = 0, end = 0; from < count; from += YIELD_EVERY) {
    yield;
    end = runEnds(starts, ends, prof, nProfiles, from, Math.min(from + YIELD_EVERY, count), end);
  }
  if (i !== b.length) throw new MethodError(`method: ${b.length - i} trailing bytes`);
  return {
    handles: digest, profiles: nProfiles,
    profileOf(sid) {
      let lo = 0, hi = count - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (sid < starts[mid]!) hi = mid - 1;
        else if (sid >= ends[mid]!) lo = mid + 1;
        else return prof[mid]!;
      }
      return null;
    },
    profileClassOn(p, day) { return METHOD_CLASSES[days[p * DAYS + day - 1]!]!; },
  };
}

/** A section's class on a day (`none` for one the file does not list). */
export function methodClassOn(f: MethodFacts, sid: number, on: Date): MethodClass {
  const p = f.profileOf(sid);
  return p === null ? "none" : f.profileClassOn(p, readingDayOf(on));
}

/** The label of a section the file does not list: `none` every day, so it sits in every day's `none` set. */
export const METHOD_UNLISTED = "m";

/** A section's profile label for the gear marks (T213): `m<n>`, fixed for the release (strings: see `profileLabel`). */
export function methodLabel(f: MethodFacts, sid: number): string {
  const p = f.profileOf(sid);
  return p === null ? METHOD_UNLISTED : `m${p}`;
}

/** The day's label sets: which profile labels paint which class. Every label is in exactly one set. */
export type MethodDay = Readonly<Record<MethodClass, readonly string[]>>;

export function methodDayProfiles(f: MethodFacts, on: Date): MethodDay {
  const day = readingDayOf(on);
  const out: Record<MethodClass, string[]> = { none: [METHOD_UNLISTED], bait: [], fly: [] };
  for (let p = 0; p < f.profiles; p++) out[f.profileClassOn(p, day)].push(`m${p}`);
  return out;
}

/** The marks the Standard map's legend lists, in order (no mark is no row). */
export type GearMark = Exclude<MethodClass, "none">;
export const GEAR_LEGEND: readonly GearMark[] = ["fly", "bait"];

/** The legend's words for each mark. */
export const METHOD_WORDS = {
  legend: { fly: "Fly fishing only", bait: "Bait ban" },
  says: {
    fly: "Fly fishing only or artificial flies only — no bait.",
    bait: "Bait ban: no bait of any kind.",
  },
} as const;
