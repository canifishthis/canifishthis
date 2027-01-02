/**
 * (T2197) THE YEAR CHARTS OF THE FACTS PAGE: a fish or an insect as the parts of a year it is there, and a lake's stocking as the months it usually comes in.
 * What is now, its words, its order and what a screen reader says are decided here; the charts are `ui-native` `info/YearList.tsx` and `info/StockingBody.tsx`.
 */
import { monthsOn, spansOf, type RunLane, type RunsTable } from "./infoRuns";
import { hatchInMonth, hatchOnDay, hatchToday, type Hatch, type HatchDay, type Hatches } from "./hatches";
import { monthAbbr, MONTHS } from "./flow";
import { dayNumber } from "./lakeFacts";
import { grouped } from "./grouped";
import { shortFish } from "./factsCards";
import { FISH_SIZES, STOCK_MONTHS, stockDate, stockLines, stockSizeOf, type FishSize, type StockLine, type StockRow } from "./stocking";
import type { Units } from "./units";

const YEAR_DAYS = 365, PENTADS = 73;

export const FACTS_YEAR_WORDS = {
  allYear: "All year",
  /** the tag of a row that is there today: fish on their way in from the sea (never "in the water", T1861), fish counted here, an insect */
  coming: "Coming in", inNow: "In now", now: "Now", someYears: "Some years",
  best: "Best", some: "Some",
  next: "Usually next",
  ofYears: (n: number, of: number) => `${n} of the last ${of} years`,
  today: "Today", yesterday: "Yesterday",
  days: (n: number) => `${n} days ago`, weeks: (n: number) => `${n} weeks ago`, months: (n: number) => `${n} months ago`, years: (n: number) => `${n} years ago`,
  /** the stocking page */
  byMonth: "Years stocked, by month", allSizes: "All sizes",
  sizes: "Size of fish", usual: "Usual months", mostYears: "Most years:", since: (year: number) => `Years stocked in each month, since ${year}`,
  monthSaid: (month: string, n: number, of: number) => `${month}: ${n} of ${of} years`,
  eachYear: "Fish each year", every: "Every stocking", none: "None", noneYet: "None yet",
} as const;
const W = FACTS_YEAR_WORDS;

/** a part of the year, 0 to 1; `soft`: fewer of them then */
export interface YearSpan { readonly from: number; readonly to: number; readonly soft?: boolean }
export interface YearRow {
  readonly key: string; readonly name: string; /** a fish's picture */ readonly code: string | null; readonly spans: readonly YearSpan[];
  /** its months: "Nov–Mar" */ readonly when: string; readonly on: boolean; /** the words of a row that is there today */ readonly tag: string | null; readonly sub: string | null; readonly said: string;
}

/** The months the parts reach into, round the year's end. */
export const monthsText = (spans: readonly YearSpan[]): string => monthNames(monthsOn(spans));
function monthNames(on: readonly boolean[]): string {
  const out: string[] = [];
  if (on.every(Boolean)) return W.allYear;
  for (let m = 0; m < 12; m++) {
    if (!on[m] || on[(m + 11) % 12]) continue;
    let e = m;
    while (on[(e + 1) % 12]) e = (e + 1) % 12;
    out.push(e === m ? monthAbbr(m) : `${monthAbbr(m)}–${monthAbbr(e)}`);
  }
  return out.join(", ");
}

const row = (r: Pick<YearRow, "key" | "name" | "code" | "spans" | "sub">, on: boolean, tag: string, aloud = tag, when = monthsText(r.spans)): YearRow => {
  return { ...r, when, on, tag: on ? tag : null, said: [r.name, on ? aloud : null, when, r.sub].filter(Boolean).join(", ") };
};
/** what is there first, then what comes next */
const inOrder = (rows: readonly YearRow[], now: number): YearRow[] => {
  const wait = (r: YearRow) => (r.on ? -1 : Math.min(...r.spans.map((s) => (s.from - now + 1) % 1)));
  return [...rows].sort((a, b) => wait(a) - wait(b));
};

/** THE RUNS: a row a fish, as the runs' own table has them (its day, its parts of the year). A fish with no dates is no row. */
export function yearOfRuns(t: RunsTable): readonly YearRow[] {
  return inOrder(t.fish.flatMap((f) => {
    // (T2212) the days of some years only are pale; a day that another run of the fish has every year is not
    const has = (of: RunLane["spans"], p: number) => of.some(([a, b]) => p >= a && p < b), days = Array.from({ length: PENTADS }, (_, p) => p);
    const sure = days.map((p) => f.lanes.some((l) => has(l.spans, p) && !has(l.some, p))), any = days.map((p) => f.lanes.some((l) => has(l.spans, p)));
    const part = ([a, b]: readonly [number, number]) => ({ from: a / PENTADS, to: b / PENTADS });
    const spans = [...spansOf(sure).map(part), ...spansOf(any.map((x, p) => x && !sure[p])).map((s) => ({ ...part(s), soft: true }))];
    return spans.length ? [row({ key: f.name, name: shortFish(f.name), code: f.code, spans, sub: f.years }, f.now, f.entry ? W.coming : f.someYears ? W.someYears : W.inNow, f.nowWords)] : [];
  }), t.day.x);
}

/**
 * THE HATCHES: the `most` insects that are on or come next; the fly, or else the time of day, under the name. `today` null: a page read on any day
 * (T1152, the website's built one) says nothing of today, its insects from January on.
 */
export function yearOfHatches(h: Hatches, today: HatchDay | null, most: number): readonly YearRow[] {
  const at = (n: number) => n / YEAR_DAYS;
  // (T2212) the ones at their best come before the ones with some about: the card shows only a few
  const best = new Set(today === null ? [] : h.rows.filter((r) => hatchOnDay(r, today) === 2).map((r) => r.id)), now = today && hatchToday(today);
  const rows = inOrder(h.rows.map((r) => row({
    key: r.id, name: r.name, code: null, sub: r.fly ?? r.time,
    spans: r.spans.flatMap(([a, b, c, d]) => [{ from: at(a), to: at(d), soft: true }, ...(c > b ? [{ from: at(b), to: at(c) }] : [])]),
  }, now !== null && r.spans.some(([a, , , d]) => now >= at(a) && now <= at(d)), W.now, W.now, hatchMonths(r))), now ?? 0);
  return [...rows.filter((r) => best.has(r.key)), ...rows.filter((r) => !best.has(r.key))].slice(0, most);
}
/** (T2212) an insect's months at the end of its row, on the card and on its page: every month the page's list and bars have it in: "May–Jul, Sep–Oct" */
export const hatchMonths = (h: Hatch): string => monthNames(MONTHS.map((_, m) => hatchInMonth(h, m + 1) > 0));

// ---- a lake's stocking --------------------------------------------------------------------------------------------------
/** how long ago, in the one unit that says it shortest */
export function agoText(days: number): string {
  if (days < 1) return W.today;
  if (days === 1) return W.yesterday;
  if (days < 14) return W.days(days);
  if (days < 61) return W.weeks(Math.round(days / 7));
  return days < 548 ? W.months(Math.round(days / 30.4)) : W.years(Math.round(days / 365.25));
}

export interface StockYears {
  /** the sizes ever stocked, the biggest first */ readonly sizes: readonly FishSize[];
  /** of the newest day */ readonly ago: string; readonly last: readonly StockLine[];
  readonly all: readonly StockLine[];
}
/** the stocking up to a day */
export const stockedBy = (rows: readonly StockRow[], today: Date) => rows.filter((r) => dayNumber(stockDate(r[0])) <= dayNumber(today));
const yearOf = (r: StockRow) => +r[0].slice(0, 4), monthOf = (r: StockRow) => +r[0].slice(5, 7) - 1;

/** Null: nothing was stocked up to today. */
export function stockYears(rows: readonly StockRow[], today: Date, units?: Units): StockYears | null {
  const done = stockedBy(rows, today), newest = done[0]?.[0];
  if (newest === undefined) return null;
  const all = stockLines(done, units);
  return { sizes: FISH_SIZES.filter((z) => done.some((r) => stockSizeOf(r) === z)), ago: agoText(dayNumber(today) - dayNumber(stockDate(newest))), last: all.filter((l) => l.key.startsWith(newest)), all };
}

export interface StockMonths {
  /** the first year on record, and how many years that is */ readonly since: number; readonly of: number;
  /** in how many of them each month had fish */ readonly months: readonly { readonly letter: string; readonly n: number; readonly said: string }[];
  /** the months most years have: "Apr, May, Oct"; null: no month does */ readonly usual: string | null;
  /** the first of them still to come, or this month; null: none, or not likely in that year */ readonly next: { readonly month: string; readonly sub: string } | null;
  /** the fish of each year, the newest first; `share`: of the best year's */ readonly years: readonly { readonly year: number; readonly fish: string; readonly any: boolean; readonly share: number; readonly said: string }[];
}
/** THE USUAL MONTHS of a lake, of fish of one size or (null) of all. The years are the lake's own record, whatever the size. */
export function stockMonths(rows: readonly StockRow[], today: Date, size: FishSize | null = null): StockMonths {
  const done = stockedBy(rows, today), mine = done.filter((r) => size === null || stockSizeOf(r) === size), year = today.getFullYear(), month = today.getMonth();
  const since = Math.min(year, ...done.map(yearOf)), of = year - since + 1;
  const count = (rs: readonly StockRow[], m: number) => new Set(rs.filter((r) => monthOf(r) === m).map(yearOf)).size;
  const n = MONTHS.map((_, m) => count(mine, m)), most = (m: number, k: number, years: number) => k * 2 >= Math.max(2, years);
  // this month and the later ones have not been (or not wholly) this year: they are asked of the years before it
  const before = mine.filter((r) => yearOf(r) < year);
  const next = MONTHS.map((_, i) => (month + i) % 12).map((m) => ({ m, k: m >= month ? count(before, m) : n[m]!, years: m >= month ? of - 1 : of })).find((x) => most(x.m, x.k, x.years));
  const per = Array.from({ length: of }, (_, i) => year - i).map((y) => ({ y, k: mine.filter((r) => yearOf(r) === y).reduce((t, r) => t + r[3], 0) })), top = Math.max(1, ...per.map((x) => x.k));
  // (T2212) a month is promised only in a year that likely has fish: not on a lake stocked once, or with none in the last two years, or in the year between
  // where fish come every second one
  const stocked = new Set(mine.map(yearOf)), newest = Math.max(...stocked), due = next ? year + (next.m < month ? 1 : 0) : year;
  const likely = [...stocked].some((y) => stocked.has(y - 1)) ? newest >= year - 2 : stocked.size > 1 && (due === newest || due === newest + 2);
  const usual = STOCK_MONTHS.filter((_, m) => most(m, n[m]!, of - 1));
  return {
    since, of, usual: usual.join(", ") || null, next: next && likely ? { month: MONTHS[next.m]!, sub: W.ofYears(next.k, next.years) } : null,
    months: n.map((k, m) => ({ letter: STOCK_MONTHS[m]![0]!, n: k, said: W.monthSaid(MONTHS[m]!, k, of) })),
    years: per.map(({ y, k }) => { const fish = k ? grouped(k) : y === year ? W.noneYet : W.none; return { year: y, fish, any: k > 0, share: k / top, said: `${y}: ${fish}` }; }),
  };
}
