/**
 * (T1332 stage C, owner's pick F5, 2026-11-30: "i think we should just go with F5 it was good") THE FISH RUNS TABLE of a
 * water's Info card: ONE ROW PER FISH, twelve month cells, each cell split by the SEASONS of that fish's runs in the
 * water that month (spring / summer / fall … from the run titles), every season colour NAMED in a key ("needs to be good
 * for bad eyes too"); a tap on a fish opens its LANES under it (G1: one thick bar per season, named on the bar, the day's
 * line, the dates in words, DFO counts as the run rows show them).
 *
 * ONE LOAD PATH (T369): this reads `runSheet`'s output (`RunSheetVM`) — the same run-timing load the Info card has
 * today — and adds no read of its own. Colours are TOKEN NAMES (`SEASON_TOKEN`); the theme holds the colours.
 *
 * SEASONS FROM THE TITLES. A run title is "Chinook — summer" (`runTitle`). The season is the label when it is one of
 * `SEASONS`, or the longest season its label begins with ("Early Stuart" sockeye: early); an UNLABELLED run joins the
 * fish's only labelled season, else its own "other" lane (owner); a label no season begins with is "other" too.
 */
import { PENTADS, monthAbbr } from "./flow";
import { FISH_SEEN_NAMES } from "./infoCard";
import { INFO_CARD_WORDS } from "./infoWords";
import { MONTH_PENTADS, pentadLabel, pentadMonth, runNowWords, RUN_WORDS, type RunCountsVM, type RunSheetVM } from "./runTiming";
import { WATER_FACTS_ENUMS } from "./waterFacts.generated";
import { labelled } from "./a11y";

const RW = INFO_CARD_WORDS.runs;

/** The seasons, in the key's stable order (the looks page's colour table, round 5). */
export const SEASONS = ["early", "spring", "early summer", "summer", "fall", "late", "winter", "other"] as const;
export type Season = (typeof SEASONS)[number];

/** Each season's colour token (the theme defines it; ≥ 3:1 on the card, owner round 5). */
export const SEASON_TOKEN: Readonly<Record<Season, string>> = {
  "early": "color.ui.run-season.early",
  "spring": "color.ui.run-season.spring",
  "early summer": "color.ui.run-season.early-summer",
  "summer": "color.ui.run-season.summer",
  "fall": "color.ui.run-season.fall",
  "late": "color.ui.run-season.late",
  "winter": "color.ui.run-season.winter",
  "other": "color.ui.run-season.other",
};

/** A run label's season: the label itself, else the longest season it begins with, else null. */
export function seasonOfLabel(label: string): Season | null {
  const l = label.trim().toLowerCase();
  let best: Season | null = null;
  for (const s of SEASONS) {
    if (s === "other") continue;
    if ((l === s || l.startsWith(`${s} `)) && (best === null || s.length > best.length)) best = s;
  }
  return best;
}

/** One run of a lane, as the run rows say it (DFO counts and survey years where it has them). */
export interface LaneRun {
  readonly key: string;
  readonly population: string;
  readonly relation: string;
  readonly dates: string | null;
  readonly survey: string | null;
  readonly counts: RunCountsVM | null;
}

/** One season's bar (G1). */
export interface RunLane {
  readonly season: Season;
  /** the name on the bar: "Summer"; a fish's one unlabelled lane "Run" */
  readonly name: string;
  readonly token: string;
  /** 73 pentads in the water (5-day steps, as `runSheet` gives them): the OR of its runs */
  readonly pentads: readonly boolean[];
  /** the bars: [from, to) pentads, from 0 (Jan 1–5); a run over New Year is two */
  readonly spans: readonly (readonly [number, number])[];
  /** (T2212) the parts of them that count in some surveyed years only, of every run of the lane */
  readonly some: readonly (readonly [number, number])[];
  /** in the water on the day shown */
  readonly now: boolean;
  /** how its runs are here: spawning or surveyed here, passing through (the map's words) */
  readonly how: readonly string[];
  /** the dates at the sea in words, each once ("Enters fresh water Aug 4 – Sep 7, peak Aug 21") */
  readonly dates: readonly string[];
  /** (T1861) under dates that say when fish leave the sea: how far that is, and that they get here later; null: no such dates */
  readonly later: string | null;
  /** (T1868) after that line, for they are the days in this stream: DFO's dates ("Most years Oct 1 – Nov 30") */
  readonly seen: readonly string[];
  readonly runs: readonly LaneRun[];
}

/** One month cell: the seasons in the water that month, in the key's order. */
export interface MonthCell { readonly month: number; readonly letter: string; readonly seasons: readonly Season[] }

export interface RunFish {
  /** the fish art's code ("CO"); null: a species with no art */
  readonly code: string | null;
  readonly name: string;
  readonly now: boolean;
  /** "In the water Sep 13–17" / "Not in the water Sep 13–17" */
  readonly nowWords: string;
  /** those words are of fish leaving the sea (T1861), not of fish seen in this water */
  readonly entry: boolean;
  /** (T2212) there on the day shown, but in some years only */
  readonly someYears: boolean;
  /** (T1688) "Odd years only": pink of one line only; null: every year, or both lines */
  readonly years: string | null;
  readonly months: readonly MonthCell[];
  readonly lanes: readonly RunLane[];
  /** the screen reader's line for the row */
  readonly label: string;
}

export interface RunsTable {
  readonly title: string;
  readonly fish: readonly RunFish[];
  /** every season in the table, named, in `SEASONS` order */
  readonly key: readonly { readonly season: Season; readonly words: string; readonly token: string }[];
  readonly monthLetters: readonly string[];
  /** the day shown: its pentad; across the year (lanes) its left edge 0..1; in the month grid its month and the
   *  fraction of that month's cell */
  readonly day: { readonly pentad: number; readonly words: string; readonly x: number; readonly month: number;
                  readonly inMonth: number };
  readonly caption: string;
  /** `runSheet`'s lines, unchanged */
  readonly riverEntry: string | null;
  readonly countsNote: string | null;
  readonly credit: string;
}

const pentadsOfMonth = (m: number): number => (m < 11 ? MONTH_PENTADS[m + 1]! : PENTADS) - MONTH_PENTADS[m]!;

/** the day of the year each month begins on, and the year's end; a month counts when more than three of its days do */
const STARTS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365].map((d) => d / 365), PART = 3.01 / 365;
/** (T2212) THE MONTHS A PART OF THE YEAR REACHES INTO (0 to 1), one rule for the card and its page; a part too short for any month has the one its middle is in. */
export function monthsOn(spans: readonly { readonly from: number; readonly to: number }[]): readonly boolean[] {
  const on = Array.from({ length: 12 }, (_, m) => spans.some((s) => s.from < STARTS[m + 1]! - PART && s.to > STARTS[m]! + PART));
  if (!on.some(Boolean)) for (const s of spans) on[STARTS.findIndex((_, m) => m === 11 || (s.from + s.to) / 2 < STARTS[m + 1]!)] = true;
  return on;
}
/** the runs of `true` among the pentads, [from, to) */
export function spansOf(on: readonly boolean[]): [number, number][] {
  const out: [number, number][] = [];
  on.forEach((x, i) => { if (x && on[i - 1]) out[out.length - 1]![1] = i + 1; else if (x) out.push([i, i + 1]); });
  return out;
}

/** Months as a reader says them: "Aug–Jan", "Jun, Sep–Oct", "all year". */
function monthRanges(on: readonly boolean[]): string {
  if (on.every(Boolean)) return RW.allYear;
  const start = on.findIndex((x, m) => x && !on[(m + 11) % 12]);
  const out: string[] = [];
  for (let k = 0; k < 12; k++) {
    const m = (start + k) % 12;
    if (!on[m] || on[(m + 11) % 12]) continue;
    let e = m;
    while (on[(e + 1) % 12] && (e + 1) % 12 !== m) e = (e + 1) % 12;
    out.push(e === m ? monthAbbr(m) : `${monthAbbr(m)}–${monthAbbr(e)}`);
  }
  return out.join(", ");
}

const datesOf = (rows: RunSheetVM["rows"], entry: boolean): string[] =>
  [...new Set(rows.filter((r) => r.entry === entry).map((r) => r.dates).filter((d): d is string => d !== null))];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * THE F5 TABLE of one section's runs (`runSheet`'s rows, every species — the table is the river's). Fish in the card's
 * species order (the water facts' contract: steelhead, then chinook, coho, sockeye, pink, chum: the "Fish seen here"
 * order), lanes in `SEASONS` order. Null: no run here.
 */
export function runsTable(vm: RunSheetVM): RunsTable | null {
  if (!vm.rows.length) return null;
  const bySp = new Map<string, { code: string | null; rows: { label: string | null; row: RunSheetVM["rows"][number] }[] }>();
  for (const row of vm.rows) {
    const [sp, ...rest] = row.title.split(" — ");
    const g = bySp.get(sp!) ?? bySp.set(sp!, { code: row.code, rows: [] }).get(sp!)!;
    g.rows.push({ label: rest.length ? rest.join(" — ") : null, row });
  }
  const order = WATER_FACTS_ENUMS.species as readonly string[];
  const rank = (code: string | null) => (code && order.includes(code) ? order.indexOf(code) : order.length);
  const groups = [...bySp].sort((a, b) => rank(a[1].code) - rank(b[1].code));
  const p = vm.pentad;
  const used = new Set<Season>();
  const fish = groups.map(([sp, g]): RunFish => {
    const labelled = new Set(g.rows.map((r) => (r.label ? seasonOfLabel(r.label) ?? "other" : null)).filter((s): s is Season => s !== null));
    const lone = labelled.size === 1 ? [...labelled][0]! : null;
    const bySeason = new Map<Season, RunSheetVM["rows"][number][]>();
    for (const r of g.rows) {
      const s = r.label ? seasonOfLabel(r.label) ?? "other" : lone ?? "other";
      (bySeason.get(s) ?? bySeason.set(s, []).get(s)!).push(r.row);
    }
    const seasons = SEASONS.filter((s) => bySeason.has(s));
    seasons.forEach((s) => used.add(s));
    const lanes = seasons.map((s): RunLane => {
      const rows = bySeason.get(s)!;
      const pentads = Array.from({ length: PENTADS }, (_, i) => rows.some((r) => r.year[i] === true));
      const some = spansOf(pentads.map((x, i) => x && rows.every((r) => !r.year[i] || r.someDays?.[i] === true)));
      const how = (["spawn", "pass"] as const).filter((k) => rows.some((r) => r.kind === k)).map((k) => RUN_WORDS.legend[k]);
      return {
        season: s, name: s === "other" ? (seasons.length === 1 ? RW.run : RW.other) : cap(s), token: SEASON_TOKEN[s],
        pentads, spans: spansOf(pentads), some, now: rows.some((r) => r.now), how,
        dates: datesOf(rows, true), seen: datesOf(rows, false),
        later: rows.some((r) => r.entry && r.dates !== null) ? vm.km : null,
        runs: rows.map((r) => ({ key: r.key, population: r.population, relation: r.relation, dates: r.dates, survey: r.survey,
                                 counts: r.counts })),
      };
    });
    const on = lanes.map((l) => monthsOn(l.spans.map(([a, b]) => ({ from: a / PENTADS, to: b / PENTADS }))));
    const months = Array.from({ length: 12 }, (_, m): MonthCell => ({ month: m, letter: RW.monthLetters[m]!, seasons: lanes.filter((_l, k) => on[k]![m]).map((l) => l.season) }));
    const now = lanes.some((l) => l.now);
    // (T1688) pink of one line only: which years, under its name (its bar is drawn in every year)
    const broods = new Set(g.rows.map((r) => r.row.brood ?? null));
    const brood = broods.size === 1 ? [...broods][0]! : null;
    const years = brood ? RW.brood[brood] : null;
    // (T1861) one DFO survey says "in the water"; the Foundation's dates alone say "coming in from the sea". (T1868) A DFO
    // run in the water in some years only speaks last: "some years" where no other run of the fish is here or coming in
    const does = g.rows.map((r) => r.row).filter((r) => r.now === now);
    const says = does.find((r) => !r.entry && !r.someYears) ?? does.find((r) => r.entry) ?? does[0]!;
    const nowWords = runNowWords(says, p);
    const name = g.code && g.code in FISH_SEEN_NAMES ? FISH_SEEN_NAMES[g.code as keyof typeof FISH_SEEN_NAMES] : sp;
    // (T1868) a run DFO no longer finds is in the water in no month: no line for it
    const laneWords = lanes.filter((l) => l.pentads.some(Boolean)).map((l) => RW.lane(l.name,
      monthRanges(months.map((c) => c.seasons.includes(l.season)))));
    return { code: g.code, name, now, nowWords, entry: says.entry, someYears: says.someYears, years, months, lanes, label: RW.label(name, years ? `${years}. ${nowWords}` : nowWords, laneWords) };
  });
  const month = pentadMonth(p);
  return {
    title: RW.title, fish,
    // (T2144) the one colour of runs with no season's name tells nothing apart: no key
    key: SEASONS.filter((s) => used.has(s) && !(s === "other" && used.size === 1)).map((s) => ({ season: s, words: RW.season[s], token: SEASON_TOKEN[s] })),
    monthLetters: RW.monthLetters,
    day: { pentad: p, words: pentadLabel(p), x: p / PENTADS, month, inMonth: (p - MONTH_PENTADS[month]!) / pentadsOfMonth(month) },
    caption: RW.caption, riverEntry: vm.riverEntry, countsNote: vm.countsNote, credit: vm.credit,
  };
}

/** A fish's "in the water now" mark: "● Running now" (the dot and its words). */
export const runsNowLine = (nowWords: string): string => `● ${nowWords}`;

/** A lane's "how" words, joined: "Spawning · Passing". */
export const runsHowLine = (how: readonly string[]): string => how.join(" · ");

/** A counts series read aloud: "Chinook: 2019 12, 2020 8" (its label, then each bar's label). */
export const runsSeriesLabel = (label: string, bars: readonly { readonly label: string }[]): string =>
  labelled(label, bars.map((b) => b.label).join(", "));
