/**
 * (T200) STOCKED FISH: GoFishBC's stockings of a lake since 2020, from one small feed file (`feeds/stocking/index.json`,
 * `stocking-feed/1`, written by the feeds worker once a day), for the Facts tab's calendar and the Facts map's Stocked colour.
 *
 * ONE BADGE says it in both places (owner 2026-12-23: "A: Calendar, when and how big"): its colour says how long ago, the fish
 * in it says how big the biggest fish were WHEN STOCKED. Fish of different sizes are never added together.
 *
 * WHAT IT NEVER SAYS: a lake that is not in the feed is not "never stocked". It draws nothing (AGENTS 32): its record may be held,
 * or older than the feed reaches. Keyed by the water's durable item id: no release, part or section id.
 */
import { bcFields } from "./day";
import { MONTHS, monthAbbr } from "./flow";
import { FEED_FORMATS } from "./feedFormats.generated";
import { grouped } from "./grouped";
import { DEFAULT_UNITS, fishWeightText, type Units } from "./units";
import { dayNumber, STOCK_RECENCY, stockRecency, type StockRecency } from "./lakeFacts";

export const STOCKING_FEED_FORMAT = FEED_FORMATS.stockingFeed;

/** GoFishBC's codes for the kinds it puts in lakes. A code not here is held by the worker and dropped by the app, never guessed. */
export const STOCK_SPECIES = {
  RB: "Rainbow trout", EB: "Brook trout", KO: "Kokanee", ST: "Steelhead", CCT: "Coastal cutthroat trout", WCT: "Westslope cutthroat trout",
} as const;
export type StockSpecies = keyof typeof STOCK_SPECIES;
/** (T2212) a stocked fish's code among the fish seen and their pictures, which know one cutthroat */
export const stockFishCode = (s: string): string => (s === "CCT" || s === "WCT" ? "CT" : s);
export type FishSize = "big" | "small" | "tiny";
export const FISH_SIZES: readonly FishSize[] = ["big", "small", "tiny"];
/** GoFishBC's life stages, as the three sizes the badge draws. "Catchable" is GoFishBC's own word: it says nothing about a legal size. */
export const STOCK_STAGES = {
  "Catchable 1yo": "big", "Catchable 2yo": "big", Yearling: "small", Smolt: "small", Juvenile: "small", Fry: "tiny",
} as const satisfies Readonly<Record<string, FishSize>>;
export type StockStage = keyof typeof STOCK_STAGES;

/** a fish of this many grams is of catchable size whatever its stage: GoFishBC lists its 700 to 820 g autumn trout as "Yearling". Its other
 *  yearlings and smolts since 2020 weigh 113 g or less, its catchables mostly 160 to 300 g (PROPOSAL, asked 2026-12-25) */
const BIG_GRAMS = 150;

/** one stocking: its day, the kind, the life stage, how many fish, grams each, and the day the worker first saw it */
export type StockRow = readonly [date: string, species: StockSpecies, stage: StockStage, qty: number, grams: number, seen: string];
export interface StockedWater {
  /** the name GoFishBC uses, on a lake whose match is likely and not confirmed: the page says so */
  readonly called?: string;
  /** newest first */
  readonly rows: readonly StockRow[];
}
export interface StockingFeed {
  readonly format: typeof STOCKING_FEED_FORMAT;
  /** when the worker last read GoFishBC's list whole (ISO) */
  readonly checkedAt: string;
  /** the newest stocking day of the whole list */
  readonly newest: string;
  readonly lakes: Readonly<Record<string, StockedWater>>;
  /** rows this app could not read, dropped */
  readonly unread: number;
}

const DAY = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;
const isDay = (x: unknown): x is string => typeof x === "string" && DAY.test(x) && stockDate(x).getDate() === +x.slice(8);   // Feb 31 is no day
const isRow = (r: unknown): r is StockRow => Array.isArray(r) && r.length >= 6 && isDay(r[0]) && Object.hasOwn(STOCK_SPECIES, String(r[1]))
  && Object.hasOwn(STOCK_STAGES, String(r[2])) && Number.isInteger(r[3]) && (r[3] as number) > 0
  && Number.isFinite(r[4]) && (r[4] as number) > 0 && isDay(r[5]);

/** WHY an index is refused, in words (the report); null: it reads. More than half its rows unreadable is a change of shape. */
export function stockingFeedRefusal(x: unknown): string | null {
  const f = x as Partial<StockingFeed> | null, not = `not a readable ${STOCKING_FEED_FORMAT} feed`;
  if (!f || typeof f !== "object" || Array.isArray(f)) return `${not} (not an object)`;
  if (f.format !== STOCKING_FEED_FORMAT) return `${not} (${typeof f.format === "string" ? `format ${f.format}` : "no format"})`;
  if (typeof f.checkedAt !== "string" || Number.isNaN(Date.parse(f.checkedAt)) || !isDay(f.newest)) return `${not} (no dates)`;
  if (!f.lakes || typeof f.lakes !== "object" || Array.isArray(f.lakes)) return `${not} (no lakes)`;
  const lakes = Object.entries(f.lakes);
  const bad = lakes.find(([, l]) => !l || !Array.isArray(l.rows) || (l.called !== undefined && typeof l.called !== "string"));
  if (bad) return `${not} (${bad[0]} has no rows)`;
  const rows = lakes.flatMap(([, l]) => l.rows as readonly unknown[]), unread = rows.filter((r) => !isRow(r)).length;
  return unread * 2 > rows.length ? `${not} (${unread} of ${rows.length} rows unreadable)` : null;
}

/**
 * The feed as the app reads it, or null when it is not one. A row it cannot read is dropped and counted, never guessed; a lake whose
 * dropped row is, or may be, as new as its newest is dropped whole: "Last stocked" would name an older stocking as the last.
 */
export function parseStockingFeed(x: unknown): StockingFeed | null {
  if (stockingFeedRefusal(x)) return null;
  const f = x as StockingFeed;
  let unread = 0;
  const lakes: Record<string, StockedWater> = {};
  for (const [item, l] of Object.entries(f.lakes)) {
    const rows = l.rows.filter(isRow).sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0));
    const lost = (l.rows as readonly unknown[]).filter((r) => !isRow(r)).map((r) => (Array.isArray(r) ? (r as unknown[])[0] : null));
    unread += lost.length;
    if (rows.length && lost.every((d) => isDay(d) && d < rows[0]![0])) lakes[item] = { ...(l.called ? { called: l.called } : {}), rows };
  }
  return { format: STOCKING_FEED_FORMAT, checkedAt: f.checkedAt, newest: f.newest, lakes, unread };
}

/** a fish in a 24 by 12 box, and where the badge (24 by 24) puts it for each size: one large, one small, three very small */
export const FISH_PATH = "M1 6C4 1.2 11 .4 16.6 4.7L23 .8 21.3 6 23 11.2 16.6 7.3C11 11.6 4 10.8 1 6Z";
export const FISH_AT: Readonly<Record<FishSize, readonly (readonly [x: number, y: number, scale: number])[]>> = {
  big: [[0.5, 6.2, 0.96]], small: [[6, 9, 0.5]], tiny: [[2.6, 4.4, 0.36], [12.4, 9.8, 0.36], [3.6, 15, 0.36]],
};

/** one stocked lake for the map: the badge of its last stocking (`day`: days since 1900-01-01, `dayNumber`) */
export interface StockedLake {
  readonly item: string; readonly day: number; readonly band: StockRecency; readonly size: FishSize;
  /** most likely the lake GoFishBC means, not confirmed: the map must not draw it as the rest */
  readonly likely: boolean;
  /** in the numbers far out (`STOCKED_NEAR_Z`): fish of catchable size in the last 12 months, and not a lake that is only likely */
  readonly counted: boolean;
  /** (T2125, ui-water-6v2) a counted lake's own colour: how long ago fish of catchable size went in last; null on any other */
  readonly bigBand: StockRecency | null;
}
/** (owner 2026-12-25, "C: Numbers far out") before this zoom the map draws how many lakes, from it every lake's own badge */
export const STOCKED_NEAR_Z = 8;
/** (T2125, owner 2026-12-29, "Small and big") between the two, the counted lakes alone have the big mark and their name, the others a small square; from here
 *  every lake has its own badge */
export const STOCKED_ALL_Z = 11;

/** (PROPOSAL, T200: every word waits for the owner's yes) */
export const STOCKING_WORDS = {
  title: "Stocked fish",
  last: (day: string) => `Last stocked: ${day}`,
  size: { big: "Catchable size when stocked", small: "Small when stocked", tiny: "Very small when stocked" } as Readonly<Record<FishSize, string>>,
  sizeShort: { big: "Catchable size", small: "Small", tiny: "Very small" } as Readonly<Record<FishSize, string>>,
  band: { season: "Last 4 months", year: "4–12 months ago", recent: "1–3 years ago", decade: "3–10 years ago", old: "Over 10 years ago" } as Readonly<Record<StockRecency, string>>,
  /** (T200, owner 2026-12-31: "Like a scale instead?", then "A: Scale from Now to 10 years") the page's key: the times between the bands, in their order */
  scale: ["Now", "4 months", "1 year", "3 years", "10 years"] as readonly string[],
  fish: (n: number) => `${grouped(n)} fish`,
  each: (weight: string) => (weight.startsWith("under") ? `${weight} each` : `about ${weight} each`),
  biggest: "The fish shows the biggest size stocked.",
  all: "Show dates and numbers",
  /** (T2123, owner 2026-12-28) the open list: shut again; its first lines, then all */
  hide: "Hide dates and numbers",
  showAll: (n: number) => `Show all ${n}`,
  likely: (called: string) => `This is most likely the lake GoFishBC calls ${called}. It is not confirmed.`,
  /** the Facts map's key */
  mapKey: "Last stocked:",
  mapLikely: "Most likely this lake, not confirmed",
  mapCount: "Number of lakes stocked with fish of catchable size in the last 12 months. Tap to zoom in.",
  mapFar: "Zoom in to see all stocked lakes.",
  /** (T2144) no stocked lake on the part of the map in view, and the button to the nearest */
  mapNone: "No stocked lakes on this screen.",
  mapNearest: "Show the nearest",
  /** (T2125) between: the big mark, and the small squares */
  mapBig: "Catchable size, last 12 months",
  mapOther: "Smaller or older fish",
  source: (newest: string) => `Source: GoFishBC (Freshwater Fisheries Society of BC). Records to ${newest}. The fish may be gone now.`,
  oldCheck: (day: string) => `Last checked on ${day}.`,
} as const;

/** the calendar's columns */
export const STOCK_MONTHS: readonly string[] = MONTHS.map((_, i) => monthAbbr(i));
const words = (y: number, month: number, d: number) => `${STOCK_MONTHS[month - 1]} ${d}, ${y}`;
const said = (d: string) => words(+d.slice(0, 4), +d.slice(5, 7), +d.slice(8));
/** the B.C. day of a moment */
const saidAt = (ms: number) => { const f = bcFields(ms); return words(f.year, f.month, f.day); };
export const stockDate = (d: string) => new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8));
export const stockSizeOf = (r: StockRow): FishSize => (r[4] >= BIG_GRAMS ? "big" : STOCK_STAGES[r[2]]);
const biggest = (rs: readonly StockRow[]): FishSize => FISH_SIZES.find((z) => rs.some((r) => stockSizeOf(r) === z))!;

/** a day to come is no stocking yet */
const past = (rows: readonly StockRow[], today: number) => rows.filter((r) => dayNumber(stockDate(r[0])) <= today);
/** "the last 12 months", as the badge's second colour ends */
const YEAR_DAYS = STOCK_RECENCY.find((b) => b.band === "year")!.days;

/** the calendar's rows: this year and the six before it, and back to the lake's oldest row. The feed starts in 2020 */
const YEARS = 7, FIRST_YEAR = 2020;
/** a list checked longer ago than this says when it was checked: "Records to" alone would read as today's */
const OLD_CHECK_DAYS = 7;
/** (T2123) the lines the open list shows before "Show all" */
export const STOCK_LINES_FIRST = 10;

/** one square: what was stocked then; null is a month with none on record */
export interface StockMark { readonly band: StockRecency; readonly size: FishSize; readonly said: string }
export interface StockLine {
  readonly key: string; readonly date: string; readonly name: string; readonly size: string; readonly qty: string; /** the number alone */ readonly n: string; readonly each: string;
  /** the two together, for the line under "Last stocked": "845 rainbow trout, catchable size" */
  readonly short: string;
}
export interface Stocking {
  readonly last: string; /** the day alone */ readonly lastDay: string; readonly badge: StockMark; readonly lastLines: readonly StockLine[];
  readonly years: readonly { readonly year: string; readonly marks: readonly (StockMark | null)[] }[];
  /** the bands its squares wear: the key shows no others */
  readonly bands: readonly StockRecency[];
  readonly all: readonly StockLine[];
  readonly note: string | null; readonly source: string;
}

/** one line per kind and size of fish: several trucks of one day are one stocking */
export function stockLines(rows: readonly StockRow[], units: Units = DEFAULT_UNITS): StockLine[] {
  const by = new Map<string, StockRow[]>();
  for (const r of rows) {
    const k = `${r[0]}|${r[1]}|${stockSizeOf(r)}`, at = by.get(k);
    if (at) at.push(r); else by.set(k, [r]);
  }
  return [...by].map(([key, rs]) => {
    const [date, kind] = rs[0]!, name = STOCK_SPECIES[kind], size = STOCKING_WORDS.sizeShort[stockSizeOf(rs[0]!)];
    const n = rs.reduce((t, r) => t + r[3], 0), grams = rs.reduce((t, r) => t + r[3] * r[4], 0) / n;
    return { key, date: said(date), name, size, qty: STOCKING_WORDS.fish(n), n: grouped(n), each: STOCKING_WORDS.each(fishWeightText(grams, units)),
             short: `${grouped(n)} ${name[0]!.toLowerCase()}${name.slice(1)}, ${size.toLowerCase()}` };
  });
}

/** A water's stocking on `on` (the B.C. day), or null: not in the feed, so nothing is drawn. */
export function stockingOf(feed: StockingFeed | null, item: string | null, on: Date, units: Units = DEFAULT_UNITS): Stocking | null {
  const water = item === null || !feed || !Object.hasOwn(feed.lakes, item) ? null : feed.lakes[item]!;
  if (!feed || !water?.rows.length) return null;
  const today = dayNumber(on), rows = past(water.rows, today);
  if (!rows.length) return null;
  const mark = (rs: readonly StockRow[], when: string): StockMark | null => rs.length === 0 ? null
    : { band: stockRecency(dayNumber(stockDate(rs[0]![0])), today)!, size: biggest(rs), said: `${when}: ${stockLines(rs).map((l) => l.short).join("; ")}` };
  const newest = rows[0]![0], onLast = rows.filter((r) => r[0] === newest);
  const top = on.getFullYear(), oldest = +rows[rows.length - 1]![0].slice(0, 4);
  const years = Array.from({ length: Math.max(YEARS, top - oldest + 1) }, (_, i) => top - i).filter((y) => y >= FIRST_YEAR).map(String).map((year) => ({
    year, marks: STOCK_MONTHS.map((m, i) => mark(rows.filter((r) => r[0].startsWith(`${year}-${String(i + 1).padStart(2, "0")}`)), `${m} ${year}`)) }));
  const worn = new Set(years.flatMap((y) => y.marks.flatMap((k) => (k ? [k.band] : []))));
  const checked = new Date(feed.checkedAt), stale = (on.getTime() - checked.getTime()) / 86_400_000 > OLD_CHECK_DAYS;
  return {
    last: STOCKING_WORDS.last(said(newest)), lastDay: said(newest), badge: mark(onLast, said(newest))!, lastLines: stockLines(onLast, units), years,
    bands: (Object.keys(STOCKING_WORDS.band) as StockRecency[]).filter((b) => worn.has(b)), all: stockLines(rows, units),
    note: water.called ? STOCKING_WORDS.likely(water.called) : null,
    source: [STOCKING_WORDS.source(said(feed.newest)), ...(stale ? [STOCKING_WORDS.oldCheck(saidAt(checked.getTime()))] : [])].join(" "),
  };
}

/** (T200) Every lake of the feed by its last stocking, the newest first: what the Facts map marks. */
export function stockedLakes(feed: StockingFeed, on: Date): readonly StockedLake[] {
  const today = dayNumber(on);
  return Object.entries(feed.lakes).flatMap(([item, w]) => {
    const rows = past(w.rows, today);
    if (!rows.length) return [];
    const newest = rows[0]![0], day = dayNumber(stockDate(newest)), likely = w.called !== undefined, big = rows.find((r) => stockSizeOf(r) === "big");
    const bigDay = big ? dayNumber(stockDate(big[0])) : null, counted = !likely && bigDay !== null && today - bigDay <= YEAR_DAYS;
    return [{ item, day, band: stockRecency(day, today)!, size: biggest(rows.filter((r) => r[0] === newest)), likely,
              counted, bigBand: counted ? stockRecency(bigDay, today)! : null }];
  }).sort((a, b) => b.day - a.day || (a.item < b.item ? -1 : 1));
}
