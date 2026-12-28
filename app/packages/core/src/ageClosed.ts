/**
 * (T2008) WATERS CLOSED TO ANGLERS OF AN AGE, on the Rules map: the book's Youth/Disabled Accompanied Waters (p.4), where most anglers 16
 * and over may not fish. Dawson, 2026-12-25: "Also maybe these lakes should have a special style on map?", then his pick of three looks,
 * "Red stripes with a red border": the lake keeps its own colour under them, because some people may still fish there.
 *
 * The release file `age-closed` (`age-closed/1`, `pipeline/deliver/age_closed.py`) is a projection of the verdicts the page's red warning is
 * drawn from (`regs/caveats.ts` `anglerOf`), so the map and the page cannot disagree.
 *
 *     "BCAG", u8 1, 8 bytes section_handles,
 *     nProfiles × (nSpans × (first day - last end - 1, length - 1)),    days 1..366, the status index's leap calendar
 *     nSections, then gap[] (sid - last sid - 1), profile[]              (absent: never)
 *
 * THE MAP READS IT WITH THE DAY'S STATUS. `withAgeClosed` gives those sections day-profiles of their own in the status index, beside the
 * file's, each with the very codes it had. So every section still has ONE label on the map (feature-state `p`), a new day is still a paint
 * change, and no second labelling runs over the tiles.
 */
import { readingDayOf, type StatusIndex } from "./statusIndex";
import type { SectionKey } from "./section";
import { hex2 } from "./format";

const DAYS = 366;

export interface AgeClosed {
  readonly handles: string;
  /** The sections the file names, ascending. */
  readonly sections: readonly number[];
  /** Is the section closed to an age on a reading day 1..366? False for one the file does not name. */
  closedOn(sid: number, day: number): boolean;
  /** The section's year of days (sections with the same days share one), or null for one the file does not name. */
  yearOf(sid: number): number | null;
  /** One year's answer on a reading day 1..366. */
  yearClosedOn(year: number, day: number): boolean;
}

export class AgeClosedError extends Error {}

/** The file, whole: refused unless it is `age-closed/1` cut for these handles. */
export function decodeAgeClosed(b: Uint8Array, handles: string): AgeClosed {
  if (b.length < 13 || b[0] !== 0x42 || b[1] !== 0x43 || b[2] !== 0x41 || b[3] !== 0x47 || b[4] !== 1)
    throw new AgeClosedError("age-closed: not an age-closed/1 file");
  let digest = "";
  for (let k = 5; k < 13; k++) digest += hex2(b[k]!);
  if (digest !== handles) throw new AgeClosedError(`age-closed: built for handles ${digest}, not ${handles}`);
  let i = 13;
  const varint = (): number => {
    let v = 0, mul = 1;
    for (;;) {
      if (i >= b.length) throw new AgeClosedError("age-closed: truncated");
      const x = b[i++]!;
      v += (x & 0x7f) * mul;
      if (!(x & 0x80)) return v;
      mul *= 128;
    }
  };
  const years = Array.from({ length: varint() }, () => {
    let end = 0;
    const spans = Array.from({ length: varint() }, () => {
      const first = end + 1 + varint();
      end = first + varint();
      return [first, end] as const;
    });
    if (end > DAYS) throw new AgeClosedError("age-closed: a span runs past day 366");
    return spans;
  });
  let last = -1;
  const sections = Array.from({ length: varint() }, () => (last += 1 + varint()));
  const year = new Map(sections.map((s) => {
    const y = varint();
    if (y >= years.length) throw new AgeClosedError("age-closed: a section names no year");
    return [s, y] as const;
  }));
  if (i !== b.length) throw new AgeClosedError(`age-closed: ${b.length - i} trailing bytes`);
  const yearClosedOn = (y: number, day: number) => years[y]!.some(([a, z]) => day >= a && day <= z);
  return {
    handles: digest, sections, yearClosedOn,
    yearOf: (sid) => year.get(sid) ?? null,
    closedOn: (sid, day) => { const y = year.get(sid); return y !== undefined && yearClosedOn(y, day); },
  };
}

/** What a status index says beside its codes once the file is joined to it (`withAgeClosed`). */
export interface AgeProfiles {
  /** Is a day-profile's water closed to an age on the day? */
  closedOn(profile: number, on: Date): boolean;
  /** The first of the joined profiles: every one before it is the index's own, and never closed to an age. */
  readonly from: number;
}

/**
 * The index with the file's sections on profiles of their own: one per pair of (the profile the section has, its year of days), numbered
 * after the index's. Every code, for every section and water on every day, is the index's own.
 */
export function withAgeClosed(index: StatusIndex, f: AgeClosed): StatusIndex {
  if (f.handles !== index.handles) throw new AgeClosedError(`age-closed: built for handles ${f.handles}, the status for ${index.handles}`);
  const own: { profile: number | null; year: number }[] = [], at = new Map<string, number>(), profileAt = new Map<number, number>();
  for (const sid of f.sections) {
    const profile = index.profileOf(sid as SectionKey), year = f.yearOf(sid)!, k = `${profile}:${year}`;
    let n = at.get(k);
    if (n === undefined) { at.set(k, n = own.length); own.push({ profile, year }); }
    profileAt.set(sid, index.profiles + n);
  }
  const from = index.profiles;
  return {
    handles: index.handles, reachDigest: index.reachDigest, sections: index.sections, waters: index.waters, access: index.access,
    profiles: from + own.length,
    codeOn: (s, on) => index.codeOn(s, on),
    waterCodeOn: (i, on) => index.waterCodeOn(i, on),
    profileOf: (s) => profileAt.get(Number(s)) ?? index.profileOf(s),
    profileCodeOn(p, on) {
      if (p < from) return index.profileCodeOn(p, on);
      const of = own[p - from]!.profile;
      return of === null ? "base" : index.profileCodeOn(of, on);   // a section the index does not list is base every day
    },
    age: { from, closedOn: (p, on) => p >= from && f.yearClosedOn(own[p - from]!.year, readingDayOf(on)) },
  };
}

/** The labels (`profileLabel`) whose water is closed to an age on the day; empty for an index with no such file. */
export function ageClosedLabels(index: StatusIndex, on: Date): readonly string[] {
  const age = index.age, out: string[] = [];
  if (age) for (let p = age.from; p < index.profiles; p++) if (age.closedOn(p, on)) out.push(`p${p}`);
  return out;
}

/** The words of the map's key, the same as the text Google shows (Dawson, 2026-12-25: "Closed to most anglers 16 and over"). */
export const AGE_CLOSED_WORDS = { key: "Closed to most anglers 16 and over" } as const;
