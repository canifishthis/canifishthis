/**
 * (T2172) INSECT HATCHES ON THE FACTS PAGE: when each insect hatches, which are likely on a day, and the year as bars per insect group. The
 * small chart on the Facts page and the hatch page behind it both read `hatchesOf`; every word is `HATCH_WORDS`.
 *
 * Where the dates come from, and how good they are: `tickets/T2172-files/hatch-data.md`. In short: 10, 25, 75 and 90 % dates of dated sightings
 * of adult insects, or B.C. fishing guides where the sightings are too few. A river's dates move with its spring air
 * (`springOf`) for the insects whose hatch did so when tested on places left out; the others have one list for all of B.C.
 *
 * ABSENCE (AGENTS 32): a water that is no river or lake has no hatches (null). An insect with no dates for a river's spring is not listed.
 */
import { MONTHS } from "./flow";
import DATA from "./hatches.json" with { type: "json" };

export type HatchKind = "mayfly" | "stonefly" | "caddis" | "midge" | "damsel" | "dragon" | "boatman";
export type HatchGroup = "stonefly" | "mayfly" | "caddis" | "midge" | "dragon" | "boatman";
/** how warm a river's spring is, by its March to June air (`springWord`) */
export type Spring = "warm" | "middle" | "cold";
/** first seen, best from, best to, last seen: days of a year of 365 (1 = January 1) */
export type HatchSpan = readonly [number, number, number, number];
/** not now, some, at its best */
export type HatchLevel = 0 | 1 | 2;

export interface Hatch {
  readonly id: string;
  readonly name: string;
  readonly kind: HatchKind;
  readonly group: HatchGroup;
  readonly spans: readonly HatchSpan[];
  readonly time: string | null;
  readonly fly: string | null;
  readonly source: string;
}

/** the days of the year before each month, and the year's last */
const BEFORE = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365] as const;
const dayOf = (m: number, d: number): number => BEFORE[m - 1]! + d;
/** "4-9 4-23 5-31 7-3" as a span */
const span = (s: string): HatchSpan => s.split(" ").map((x) => { const [m, d] = x.split("-").map(Number) as [number, number]; return dayOf(m, d); }) as unknown as HatchSpan;

const capital = (s: string): string => s[0]!.toUpperCase() + s.slice(1);

/** where an insect's dates come from */
const SOURCES = {
  spring: "Dates: sightings of adult insects in B.C. and nearby, by how warm the spring is.",
  rivers: "Dates: sightings of adult insects in B.C. and nearby. One list for all rivers.",
  lakes: "Dates: sightings of adult insects in B.C. and nearby. One list for all lakes.",
  guides: "Dates: B.C. fishing guides. Few sightings to check them.",
  october: "Dates: sightings of adult insects in B.C. and nearby, and river reports from the Elk.",
  drakes: "Dates: 20 sightings, B.C. guides and river reports from the Elk.",
  lakeGuides: "Dates: B.C. lake fishing guides, for Interior lakes.",
} as const;

export const HATCH_WORDS = {
  title: "Insect hatches",
  likely: (n: number) => (n ? `${n} likely now` : "None of these now"),
  /** the card with none on: when the next one comes, its name under it */
  from: (when: string) => `From ${when}`,
  month: (m: number, n: number) => `${MONTHS[m]}: ${n || "none of these"}`,
  monthLabel: (m: number, n: number) => `${MONTHS[m]}: ${n || "none of these"}${n ? (n === 1 ? " hatch" : " hatches") : ""}`,
  level: ["", "Some", "Best"] as const,
  groups: { stonefly: "Stoneflies", mayfly: "Mayflies", caddis: "Caddisflies", midge: "Midges", dragon: "Dragonflies", boatman: "Water boatmen" } satisfies Record<HatchGroup, string>,
  best: "Best", time: "Time of day", fly: "Fly", river: "This river",
  /** `who`: surveys do not tell the two grannoms apart */
  surveys: (n: number, of: number, who = "young") => (n ? `${capital(who)} found in ${n} of ${of} stream surveys` : `No ${who} found in ${of} stream surveys`),
  grannoms: "grannoms",
  key: "Thick: best time. Thin: some. Line: today.",
  spring: {
    warm: "Some dates are for rivers with a warm spring, like this one.",
    middle: "Some dates are for rivers with a cool spring, like this one.",
    cold: "Some dates are for rivers with a cold spring, like this one.",
  } satisfies Record<Spring, string>,
  anyRiver: "Usual dates for B.C. rivers, not checked on this river.",
  lake: "Usual dates, most of them for Interior lakes, not checked on this lake.",
  back: "Facts",
  /** in "The app could not load ..." */
  what: "the insect hatches",
  sources: SOURCES,
} as const;

/**
 * The air (°C, March to June) each column of dates stands for: the middle of the sightings it was cut from (under 5, 5 to 7.5, over 7.5 °C). A
 * river between two gets dates between them: a river a tenth of a degree over an edge once had its yellow sallies seven weeks earlier, and on places
 * left out the dates between missed by less than the columns alone for all four insects tried.
 */
const COLUMNS = { cold: 3.5, middle: 6.5, warm: 10.7 } as const satisfies Record<Spring, number>;
interface Row { id: string; name: string; kind: HatchKind; when: readonly string[] | Partial<Record<Spring, readonly string[]>>; time?: string; fly?: string; source: string; survey?: string }
// The lists are functions, and nothing in this file runs as it loads: a page's own script (a gauge's chart, a shared spot) that shows no hatches then
// leaves the whole file out of its bundle (their size limits, tools/seo).
const riverRows = (): readonly Row[] => [
  { id: "salmonfly", name: "Salmonflies", kind: "stonefly", when: { warm: ["4-9 4-23 5-31 7-3"], middle: ["5-19 5-29 6-21 7-11"], cold: ["5-26 5-27 6-22 7-15"] }, source: SOURCES.spring, survey: "salmonfly" },
  { id: "golden", name: "Golden stoneflies", kind: "stonefly", when: ["5-10 6-1 7-17 8-13"], source: SOURCES.rivers, survey: "golden" },
  { id: "sally", name: "Yellow sallies", kind: "stonefly", when: { warm: ["4-25 5-16 7-13 7-21"], middle: ["6-26 7-3 7-30 8-5"], cold: ["7-21 7-29 8-14 8-24"] }, time: "afternoon", fly: "Yellow Sally, size 14 nymph before the hatch", source: SOURCES.spring, survey: "sally" },
  { id: "bwo", name: "Blue-winged olives", kind: "mayfly", when: ["5-1 5-10 7-5 7-15", "9-1 9-10 10-15 10-31"], fly: "Olive dry fly, size 18", source: SOURCES.guides, survey: "bwo" },
  { id: "drake", name: "Green drakes", kind: "mayfly", when: ["6-3 6-15 7-29 8-31"], time: "late afternoon", source: SOURCES.drakes, survey: "drake" },
  { id: "pmd", name: "Pale morning duns", kind: "mayfly", when: ["5-19 6-8 7-14 7-27"], source: SOURCES.rivers, survey: "pmd" },
  { id: "ped", name: "Pale evening duns", kind: "mayfly", when: ["6-1 6-15 8-15 8-31"], time: "late afternoon, evening", fly: "Soft hackle wet fly", source: SOURCES.guides },
  { id: "grannom-spring", name: "Spring grannom", kind: "caddis", when: { warm: ["4-24 4-28 5-16 5-30"], middle: ["5-15 5-25 6-15 6-30"] }, fly: "Green body, grey wings, size 16", source: SOURCES.guides, survey: "grannom" },
  { id: "grannom-summer", name: "Summer grannom", kind: "caddis", when: ["7-11 7-17 8-6 8-20"], fly: "Green body, grey wings, size 16", source: SOURCES.rivers, survey: "grannom" },
  { id: "netcaddis", name: "Net-spinning caddis", kind: "caddis", when: ["6-22 7-9 8-15 9-6"], source: SOURCES.rivers, survey: "netcaddis" },
  { id: "october", name: "October caddis", kind: "caddis", when: { warm: ["8-27 9-14 10-15 10-31"], middle: ["8-27 8-31 9-26 10-9"] }, source: SOURCES.october, survey: "october" },
];
const lakeRows = (): readonly Row[] => [
  { id: "chironomid", name: "Chironomids", kind: "midge", when: ["4-1 5-1 6-15 7-31", "9-1 9-30 9-30 9-30"], time: "midday", source: SOURCES.lakeGuides },
  { id: "callibaetis", name: "Speckled mayflies", kind: "mayfly", when: ["4-21 5-9 8-5 9-3"], time: "midday", source: SOURCES.lakes },
  { id: "damsel", name: "Damselflies", kind: "damsel", when: ["5-15 6-8 7-20 7-31"], time: "daytime", source: SOURCES.lakeGuides },
  { id: "dragon", name: "Dragonflies", kind: "dragon", when: ["6-1 7-1 7-31 8-31"], source: SOURCES.lakeGuides },
  { id: "sedge", name: "Sedges", kind: "caddis", when: ["6-1 6-20 7-15 9-10"], time: "evening, after dark", source: SOURCES.lakeGuides },
  { id: "boatman", name: "Water boatmen", kind: "boatman", when: ["4-1 4-30 4-30 4-30", "8-15 9-1 9-30 10-31"], time: "midday", source: SOURCES.lakeGuides },
];
const GROUPS: readonly HatchGroup[] = ["stonefly", "mayfly", "caddis", "midge", "dragon", "boatman"];
const groupOf = (k: HatchKind): HatchGroup => (k === "damsel" ? "dragon" : k);

// ---- how warm a river's spring is ---------------------------------------------------------------------------------
/** °C, March to June: our own fit of weather stations, read off a table of places and heights; null outside B.C.'s box */
export function springAir(lat: number, lon: number, elev: number): number | null {
  const a = DATA.air, z = a.levels_m, x = (lat - a.lat0) / a.lat_step, y = (lon - a.lon0) / a.lon_step;
  const rows = a.tenths.length, cols = a.tenths[0]!.length / z.length;
  if (!(x >= 0 && x <= rows - 1 && y >= 0 && y <= cols - 1) || !Number.isFinite(elev)) return null;
  const i = Math.min(rows - 2, Math.floor(x)), j = Math.min(cols - 2, Math.floor(y)), u = x - i, v = y - j;
  const at = (k: number): number => { const t = (r: number, c: number) => a.tenths[r]![c * z.length + k]!;
    return (t(i, j) * (1 - u) * (1 - v) + t(i + 1, j) * u * (1 - v) + t(i, j + 1) * (1 - u) * v + t(i + 1, j + 1) * u * v) / 10; };
  const e = Math.max(z[0]!, Math.min(z[z.length - 1]!, elev)), k = Math.max(0, z.findIndex((q, n) => n > 0 && e <= q) - 1);
  return at(k) + ((e - z[k]!) / (z[k + 1]! - z[k]!)) * (at(k + 1) - at(k));
}

/** what the release's facts say of a stream's heights: `WaterFactsOf.stream` fits it */
export interface StreamHeights { readonly mouth_elev: number | null; readonly source_rise: number | null; readonly length: number | null }
/** A river's middle stands this share of its rise above its mouth: a long river is flat for most of its way (measured on 1,200 streams). */
const LONG_KM = 65, MID_RISE = { long: 0.2, short: 0.35 } as const;
export const springWord = (air: number): Spring => (air < (COLUMNS.cold + COLUMNS.middle) / 2 ? "cold" : air < (COLUMNS.middle + COLUMNS.warm) / 2 ? "middle" : "warm");
/** A river's spring: the air (°C) at its middle point; null where the point or the heights are not known. */
export function springOf(point: { readonly lat: number; readonly lon: number } | null, stream: StreamHeights | null): number | null {
  if (!point || !stream || stream.mouth_elev === null || stream.source_rise === null) return null;
  const rise = stream.source_rise * ((stream.length ?? 0) > LONG_KM ? MID_RISE.long : MID_RISE.short);
  return springAir(point.lat, point.lon, stream.mouth_elev + rise);
}

/** An insect's dates in a spring of `air` °C (null: not known, the middle's): between its two columns, or its own list; null: no dates for so cold a spring. */
function spansAt(when: Row["when"], air: number | null): readonly HatchSpan[] | null {
  if (Array.isArray(when)) return (when as readonly string[]).map(span);
  const by = when as Partial<Record<Spring, readonly string[]>>, t = air ?? COLUMNS.middle;
  if (!by[springWord(t)]) return null;
  const at = (["cold", "middle", "warm"] as const).flatMap((k) => (by[k] ? [{ t: COLUMNS[k], spans: by[k]!.map(span) }] : []));
  const hi = at.find((c) => c.t >= t) ?? at[at.length - 1]!, lo = [...at].reverse().find((c) => c.t <= t) ?? at[0]!;
  const f = hi.t > lo.t ? (t - lo.t) / (hi.t - lo.t) : 0;
  return lo.spans.map((s, i) => s.map((n, j) => Math.round(n + f * (hi.spans[i]![j]! - n))) as unknown as HatchSpan);
}

// ---- a water's hatches --------------------------------------------------------------------------------------------
export interface HatchDay { readonly month: number; readonly day: number }
export interface Hatches {
  readonly rows: readonly Hatch[];
  readonly groups: readonly HatchGroup[];
  /** the line under the list: which dates these are */
  readonly note: string;
  /** an insect's line from the stream surveys of this river; null: too few surveys here, or the insect is not told apart in them (a row's -1: none was
   *  named, but a survey here named only its family or order, so "not found" can't be said) */
  survey(id: string): string | null;
}

/** The hatches of a river (`kind` "stream") or a lake; null for any other water. */
export function hatchesOf(w: { kind: string | null; item: string | null; /** a river's (`springOf`) */ spring: number | null }): Hatches | null {
  const river = w.kind === "stream";
  if (!river && w.kind !== "lake") return null;
  const rows = (river ? riverRows() : lakeRows()).flatMap((r): Hatch[] => {
    const spans = spansAt(r.when, w.spring);
    return spans ? [{ id: r.id, name: r.name, kind: r.kind, group: groupOf(r.kind), spans, time: r.time ? capital(r.time) : null, fly: r.fly ?? null, source: r.source }] : [];
  });
  const seen = river && w.item !== null ? (DATA.surveys as Record<string, number[]>)[w.item] ?? null : null;
  return {
    rows, groups: GROUPS.filter((g) => rows.some((r) => r.group === g)),
    note: !river ? HATCH_WORDS.lake : w.spring !== null ? HATCH_WORDS.spring[springWord(w.spring)] : HATCH_WORDS.anyRiver,
    survey: (id) => {
      const key = riverRows().find((r) => r.id === id)?.survey, at = key ? DATA.survey_columns.indexOf(key) : -1;
      return seen && at >= 0 && seen[at + 1]! >= 0 ? HATCH_WORDS.surveys(seen[at + 1]!, seen[0]!, key === "grannom" ? HATCH_WORDS.grannoms : undefined) : null;
    },
  };
}

/** A span with a best time of its own; one with none ("some in September") is only ever "some". */
const peaks = (s: HatchSpan): boolean => s[2] > s[1];
const yearDay = (d: HatchDay): number => Math.min(dayOf(d.month, d.day), BEFORE[d.month]!);   // February 29 is the 28th

export function hatchOnDay(h: Hatch, d: HatchDay): HatchLevel {
  const n = yearDay(d);
  return h.spans.some((s) => peaks(s) && n >= s[1] && n <= s[2]) ? 2 : h.spans.some((s) => n >= s[0] && n <= s[3]) ? 1 : 0;
}
/** any day of the month (1 to 12) */
export function hatchInMonth(h: Hatch, month: number): HatchLevel {
  const over = (a: number, b: number) => a <= BEFORE[month]! && b > BEFORE[month - 1]!;
  return h.spans.some((s) => peaks(s) && over(s[1], s[2])) ? 2 : h.spans.some((s) => over(s[0], s[3])) ? 1 : 0;
}

/** "early June", "mid June", "late June" */
function partOfMonth(n: number): readonly [string, string] {
  const m = BEFORE.findIndex((b) => n <= b), d = n - BEFORE[m - 1]!;
  return [d <= 10 ? "early" : d <= 20 ? "mid" : "late", MONTHS[m - 1]!];
}
/** The best time of an insect that is on, or comes next: "mid June to late July". */
export function hatchBest(h: Hatch, d: HatchDay): string {
  const n = yearDay(d), at = h.spans.filter(peaks), s = at.find((x) => x[2] >= n) ?? at[0]!;
  const [a, m] = partOfMonth(s[1]), [b, o] = partOfMonth(s[2]);
  return m !== o ? `${a} ${m} to ${b} ${o}` : a !== b ? `${a} to ${b} ${o}` : `${a} ${m}`;
}

export interface HatchBar { readonly letter: string; readonly total: number; readonly label: string; readonly parts: readonly { readonly group: HatchGroup; readonly n: number }[] }
/** The year as twelve bars, each split by insect group. */
export function hatchBars(rows: readonly Hatch[]): readonly HatchBar[] {
  return MONTHS.map((name, i) => {
    const on = rows.filter((r) => hatchInMonth(r, i + 1) > 0);
    return { letter: name[0]!, total: on.length, label: HATCH_WORDS.monthLabel(i, on.length),
             parts: GROUPS.map((group) => ({ group, n: on.filter((r) => r.group === group).length })).filter((p) => p.n > 0) };
  });
}

/** The small chart's words: how many are likely now and the one at its best, or the next to come. */
export function hatchCard(h: Hatches, d: HatchDay): { readonly big: string; readonly sub: string; readonly label: string; /** (T2212) how many are on, at the card's end, which shows only a few; null: none */ readonly aside: string | null } {
  const on = [...h.rows].sort((a, b) => hatchOnDay(b, d) - hatchOnDay(a, d)).filter((r) => hatchOnDay(r, d) > 0);
  const n = yearDay(d), starts = h.rows.flatMap((r) => r.spans.map((s) => ({ name: r.name, at: s[0] })));
  const next = starts.sort((a, b) => Number(a.at < n) - Number(b.at < n) || a.at - b.at)[0]!;
  const big = on.length ? HATCH_WORDS.likely(on.length) : HATCH_WORDS.from(partOfMonth(next.at).join(" ")), sub = on[0]?.name ?? next.name;
  return { big, sub, label: `${HATCH_WORDS.title}: ${big}. ${sub}`, aside: on.length ? big : null };
}

/** The hatch page's list for a month (1 to 12), the ones on first: on today's month they are told for today, as the heading says. */
export function hatchList(rows: readonly Hatch[], month: number, d: HatchDay): { readonly heading: string; readonly rows: readonly { readonly hatch: Hatch; readonly level: HatchLevel }[] } {
  const level = (r: Hatch) => (month === d.month ? hatchOnDay(r, d) : hatchInMonth(r, month));
  const list = rows.map((hatch) => ({ hatch, level: level(hatch) })).sort((a, b) => b.level - a.level), n = list.filter((r) => r.level > 0).length;
  return { heading: month === d.month ? HATCH_WORDS.likely(n) : HATCH_WORDS.month(month - 1, n), rows: list };
}

export interface HatchLine { readonly label: string; readonly value: string }
/** What an opened insect says, a line each; a thing not known has no line. */
export function hatchLines(h: Hatches, r: Hatch, d: HatchDay): readonly HatchLine[] {
  const lines: [string, string | null][] = [[HATCH_WORDS.best, capital(hatchBest(r, d))], [HATCH_WORDS.time, r.time], [HATCH_WORDS.fly, r.fly], [HATCH_WORDS.river, h.survey(r.id)]];
  return lines.flatMap(([label, value]) => (value === null ? [] : [{ label, value }]));
}
/** Where a day of the year stands on a band, 0 to 1. */
export const hatchAt = (n: number): number => n / 365;
export const hatchToday = (d: HatchDay): number => hatchAt(yearDay(d));
