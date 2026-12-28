/**
 * THE STATUS INDEX, decoded — what colour a section or a water is on a day.
 *
 * Built by `python -m pipeline.deliver.status_index` from the bundle, through the reference
 * reader (`read.effective_rules`); its module docstring is the format spec and decides what
 * closed / own / base mean. This file only READS it: it decides nothing, so the map and every
 * list get the pipeline's one answer (AGENTS 23, 53).
 *
 *   "BCSI" · version 2 · 8-byte section_handles digest · 8-byte reach_digest
 *   nProfiles × (nRuns × varint(length << 3 | code))        the shared range tables, 366 days
 *   nRuns, then columns gap[] count[] profile[]              sections, as runs of handles
 *   nItems, then columns shared[] suffixLen[] bytes profile[]  waters, front-coded item ids
 *
 * Lookup is O(1): the runs are expanded once into one byte (or two) per section handle, and
 * every profile into a 366-day row, so `codeOn` is two array reads.
 *
 * VINTAGE. A section key is an integer handle that means a different river in another atlas
 * (`SectionId` in @app/data). The file carries the digest; `decodeStatusIndex` refuses one
 * that does not match the digest the caller holds, so a mixed set is never coloured. Since
 * version 2 it also carries the bundle's `reach_digest` — WHICH rule bindings it was cut from:
 * two bundles from one atlas and two reach runs share handles and differ in rules, and the
 * decoder refuses an index whose reach digest is not the bundle's when the caller holds one.
 */
import type { SectionAccess } from "./access";
import type { AgeProfiles } from "./ageClosed";
import { CALENDAR_DAYS, readingDay } from "./calendar.generated";
import type { SectionKey } from "./section";
import { runNow, YIELD_EVERY, type Steps } from "./sliced";
import { hex2 } from "./format";

/** What the file can say about a section on a day. `tidal` and `outside` are not statuses. */
export type StatusCode = "base" | "own" | "closed" | "tidal" | "outside";

/** The file's code numbers, in order — `pipeline.deliver.status_index` BASE..OUTSIDE. */
export const STATUS_CODES: readonly StatusCode[] = ["base", "own", "closed", "tidal", "outside"];

const MAGIC = [0x42, 0x43, 0x53, 0x49]; // "BCSI"
const VERSION = 2;
/** The leap calendar's days and the days before each month: THE CALENDAR SPEC, generated from
 *  `pipeline/common/calendar_spec.py` (`python -m pipeline.tools.emit.calendar`), never typed here. */
const DAYS = CALENDAR_DAYS;

/**
 * The day whose regulations a date reads (`calendar_spec.reading_day`, generated): 1..366 on the
 * catalogue's leap calendar (Mar 1 is 61 IN EVERY YEAR), except that Feb 29 reads Feb 28's day, 59
 * (owner, P06/D31: the year keeps 365 reading days; slot 60 is never read). A weekday rule reads the
 * date's own weekday (`weekdayOf`). Read in the date's LOCAL calendar: the regulations are dated where
 * the water is. NOT `calendarDayOfYear` (day.ts), a flow series' day: never merge the two (one axis shifts a day).
 */
export function readingDayOf(on: Date | { month: number; day: number }): number {
  const [m, d] = on instanceof Date ? [on.getMonth() + 1, on.getDate()] : [on.month, on.day];
  return readingDay(m, d);
}

export interface StatusIndex {
  /** The `section_handles` digest the file was built against (16 hex digits). */
  readonly handles: string;
  /** The bundle's `reach_digest` the file was cut from (16 hex digits). */
  readonly reachDigest: string;
  /** How many sections and waters are listed (every other one is base). */
  readonly sections: number;
  readonly waters: number;
  /** How many day-profiles the file holds: the shared range tables every section and water reads its year from. */
  readonly profiles: number;
  /** The code for one section handle — the tiles' feature id — on a day. Absent → base. */
  codeOn(section: SectionKey, on: Date): StatusCode;
  /**
   * The day-profile a section reads its year from, or null for one the file does not list (base every day).
   * A profile number means something only within THIS file: another release numbers its profiles afresh.
   */
  profileOf(section: SectionKey): number | null;
  /** One profile's code on a day. `codeOn` is `profileOf`, then this. */
  profileCodeOn(profile: number, on: Date): StatusCode;
  /** The code for one water (`item_id`) on a day — its parts rolled up. Absent → base. */
  waterCodeOn(item: string, on: Date): StatusCode;
  /**
   * (T54) The release's section access, decoded from the SAME paint as this index (`decodePaint`), so the map's fourth
   * colour arrives with the day's status and from nothing else. Absent: the index was decoded alone (not out of
   * paint), and nothing is drawn as no access. Never read for a regulation answer (`statusOn`).
   */
  readonly access?: SectionAccess | null;
  /** (T2008) Which day-profiles are closed to anglers of an age, joined from the release's `age-closed` file (`withAgeClosed`); absent for a
   *  release without one. Never a status: the water is open to some people that day. */
  readonly age?: AgeProfiles;
}

/** (T287) The rows between a decoder's offers to yield, as a mask. */
const YM = YIELD_EVERY - 1;

export class StatusIndexError extends Error {}

/**
 * UTF-8 to a string, by hand: Hermes (the native app's engine) has no `TextDecoder`, and the
 * ids are short (ASCII today — `blk:355991777`, `gnis:8634`).
 */
function utf8(b: Uint8Array): string {
  let out = "";
  for (let i = 0; i < b.length;) {
    const c = b[i++]!;
    const cp = c < 0x80 ? c
      : c < 0xe0 ? ((c & 0x1f) << 6) | (b[i++]! & 0x3f)
      : c < 0xf0 ? ((c & 0x0f) << 12) | ((b[i++]! & 0x3f) << 6) | (b[i++]! & 0x3f)
      : ((c & 0x07) << 18) | ((b[i++]! & 0x3f) << 12) | ((b[i++]! & 0x3f) << 6) | (b[i++]! & 0x3f);
    out += String.fromCodePoint(cp);
  }
  return out;
}

/**
 * Decode the file. `expectHandles` is the digest the tiles and bundle agree on; a file built
 * against any other is refused (throws), never read — its handles name different sections.
 * `expectReach` is the bundle's `reach_digest`; when given, a file cut from other rule bindings
 * is refused the same way.
 */
export function decodeStatusIndex(bytes: Uint8Array, expectHandles: string | null,
                                  expectReach: string | null = null): StatusIndex {
  return runNow(statusIndexSteps(bytes, expectHandles, expectReach));
}

/** (T287) The decoder as steps: it yields every `YIELD_EVERY` rows (`runNow`; `runSliced` through `decodePaintAsync`). */
export function* statusIndexSteps(bytes: Uint8Array, expectHandles: string | null,
                                  expectReach: string | null = null): Steps<StatusIndex> {
  let pos = 0;
  const fail = (why: string): never => { throw new StatusIndexError(`status index: ${why}`); };
  const byte = (): number => (pos < bytes.length ? bytes[pos++]! : fail("truncated"));
  const v = (): number => {
    let n = 0, mul = 1, b: number;
    do { b = byte(); n += (b & 0x7f) * mul; mul *= 128; } while (b & 0x80);
    return n;
  };
  for (const m of MAGIC) if (byte() !== m) fail("not a status index");
  const version = byte();
  if (version !== VERSION) fail(`version ${version}, this app reads ${VERSION}`);
  const hex = (): string => {
    let h = "";
    for (let i = 0; i < 8; i++) h += hex2(byte());
    return h;
  };
  const handles = hex();
  if (expectHandles !== null && handles !== expectHandles)
    fail(`built for atlas ${handles}, the map is ${expectHandles} — refused`);
  const reachDigest = hex();
  if (expectReach !== null && reachDigest !== expectReach)
    fail(`cut from rule bindings ${reachDigest}, the bundle's are ${expectReach} — refused`);

  const nProfiles = v();
  if (nProfiles > 65534) fail("too many profiles");
  const days = new Uint8Array(nProfiles * DAYS);
  for (let p = 0; p < nProfiles; p++) {
    if ((p & YM) === YM) yield;
    let d = 0;
    for (let r = v(); r > 0; r--) {
      const x = v(), code = x & 7, len = Math.floor(x / 8);
      if (code >= STATUS_CODES.length || d + len > DAYS) fail("bad range table");
      days.fill(code, p * DAYS + d, p * DAYS + d + len);
      d += len;
    }
    if (d !== DAYS) fail("a range table does not cover the year");
  }

  const nRuns = v();
  const gaps = new Array<number>(nRuns), counts = new Array<number>(nRuns);
  for (let i = 0; i < nRuns; i++) { gaps[i] = v(); if ((i & YM) === YM) yield; }
  let top = 0, listed = 0;
  for (let i = 0; i < nRuns; i++) {
    if ((i & YM) === YM) yield;
    counts[i] = v();
    top += gaps[i]! + counts[i]!;
    listed += counts[i]!;
  }
  // profile + 1 per handle; 0 = absent (base)
  const bySection = nProfiles < 255 ? new Uint8Array(top) : new Uint16Array(top);
  let end = 0;
  for (let i = 0; i < nRuns; i++) {
    if ((i & YM) === YM) yield;
    const p = v();
    if (p >= nProfiles) fail("a section names no profile");
    const start = end + gaps[i]!;
    bySection.fill(p + 1, start, start + counts[i]!);
    end = start + counts[i]!;
  }

  const nItems = v();
  const shared = new Array<number>(nItems), lens = new Array<number>(nItems);
  for (let i = 0; i < nItems; i++) { shared[i] = v(); if ((i & YM) === YM) yield; }
  for (let i = 0; i < nItems; i++) { lens[i] = v(); if ((i & YM) === YM) yield; }
  const ids = new Array<string>(nItems);
  let prev = new Uint8Array(0);
  for (let i = 0; i < nItems; i++) {
    if ((i & YM) === YM) yield;
    if (shared[i]! > prev.length || pos + lens[i]! > bytes.length) fail("bad water ids");
    const id = new Uint8Array(shared[i]! + lens[i]!);
    id.set(prev.subarray(0, shared[i]!));
    id.set(bytes.subarray(pos, pos + lens[i]!), shared[i]!);
    pos += lens[i]!;
    ids[i] = utf8(id);
    prev = id;
  }
  const byWater = new Map<string, number>();
  for (let i = 0; i < nItems; i++) {
    if ((i & YM) === YM) yield;
    const p = v();
    if (p >= nProfiles) fail("a water names no profile");
    byWater.set(ids[i]!, p);
  }
  if (pos !== bytes.length) fail("trailing bytes");

  const at = (p: number, on: Date): StatusCode => STATUS_CODES[days[p * DAYS + readingDayOf(on) - 1]!]!;
  const profileOf = (section: SectionKey): number | null => {
    const s = typeof section === "number" ? section : Number(section);
    const p = Number.isInteger(s) && s >= 0 && s < bySection.length ? bySection[s]! : 0;
    return p === 0 ? null : p - 1;
  };
  return {
    handles,
    reachDigest,
    sections: listed,
    waters: nItems,
    profiles: nProfiles,
    codeOn(section, on) {
      const p = profileOf(section);
      return p === null ? "base" : at(p, on);
    },
    profileOf,
    profileCodeOn(profile, on) {
      if (!Number.isInteger(profile) || profile < 0 || profile >= nProfiles)
        throw new StatusIndexError(`status index: no profile ${profile} (the file has ${nProfiles})`);
      return at(profile, on);
    },
    waterCodeOn(item, on) {
      const p = byWater.get(item);
      return p === undefined ? "base" : at(p, on);
    },
  };
}
