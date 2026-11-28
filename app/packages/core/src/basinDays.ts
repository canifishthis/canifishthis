/**
 * (T377 item 1, owner idea T367 round 3 A2) THE FORECAST DAYS OF ONE WATERSHED GROUP: Now, then each forecast day the
 * horizon chips offer (`DAY_HORIZONS` — the chips without Change), each with the group's standing that day (the field's
 * value, `basinStandings` in @app/data) said in the app's own standing words (`standing` / `standingWord`, the bands the
 * map's ramp and its legend break at). A tap on a day shows that day: the horizon the map and the view are on.
 *
 * The group's name is AS SOURCED ("Chilliwack River"); the word around it is here. A day no gauge in the group reaches
 * says so — never a blank.
 */
import { standing, type Standing } from "./flow";
import { BAND_SHORT_ORDER, FORECAST_PALE_WORD, bandShort, bandWord } from "./standing";
import { DAY_HORIZONS, HORIZON_LABELS, horizonDateChip, type DayHorizon, type Horizon } from "./conditions";
import { FORECAST_SURE_COVER, type GroupForecastDay } from "./trust";
import { weekdayAbbr } from "./flow";
import { TEMP_LEGEND, type TempLegendRow } from "./temperature";

export const BASIN_DAYS_WORDS = {
  /** the card's title: the group's name as sourced, and the word around it */
  title: (name: string) => `${name} watershed`,
  /** under it: what each day's colour ranks, by quantity */
  scale: { discharge: "Flow vs. past years, by day", level: "Water level vs. past years, by day" },
  /** (T427) the title row's right end in the bottom bar: the chosen day and its standing, "Now · much below normal" */
  verdict: (chip: string, word: string) => `${chip} · ${word.toLowerCase()}`,
  /** a day no gauge in the group reaches */
  none: "No gauge reading",
  /** the card's foot when a day has no reading: what the dash means */
  noneKey: "— no gauge in this watershed reads that day",
  /** the group itself cannot be had */
  noGroup: { browse: "No watershed group is on the map", water: "This water is in no watershed group" },
  /** what is loading or failed, for core's part line (`partLine`) */
  part: "Watershed days",
  /** the row's name aloud */
  list: (name: string) => `${name} watershed, standing by day`,
  /**
   * (T872, owner 2026-11-18: "These section should be collapsed in conditions I think unless someone expands") THE FOLDED
   * CARD'S ONE LINE: the first day, then only the days the standing CHANGES ("Now: Normal · Much above normal from Wed 25
   * · No gauge reading from Sat 28"); one standing all the way is said as such; past `SUMMARY_CHANGES` changes the rest
   * are counted, never listed.
   */
  summary: {
    first: (chip: string, word: string) => `${chip}: ${word}`,
    from: (word: string, chip: string) => `${word} from ${chip}`,
    same: (chip: string) => `the same through ${chip}`,
    more: (n: number) => `${n} more ${n === 1 ? "change" : "changes"}`,
    join: " · ",
  },
  /** (T872) the fold's button aloud — its expanded / collapsed state is the button's own (`aria-expanded`) */
  toggle: (name: string, summary: string) => `${name} watershed, by day: ${summary}`,
} as const;

/** (T872) how many change points the folded line names before it counts the rest */
export const SUMMARY_CHANGES = 3;

/** One day of the list. */
export interface BasinDayVM {
  readonly day: DayHorizon;
  /** the chip's words: "Now", "Wed 5" (`horizonDateChip`, as the horizon chips say it) */
  readonly chip: string;
  /** the band (null: no gauge in the group reads this day) */
  readonly standing: Standing | null;
  /** the percentile 0–1, for the ramp's colour; null with `standing` */
  readonly percentile: number | null;
  /** the band in words ("Below normal") or `BASIN_DAYS_WORDS.none` */
  readonly word: string;
  /** the button's full name aloud: "Forecast 3 days ahead: below normal, showing" */
  readonly label: string;
  /** the day the map and view are on */
  readonly on: boolean;
}

export interface BasinDaysVM {
  readonly title: string;
  readonly scale: string;
  /** (T427) the day shown, in words ("Now · much below normal"); null when no day is lit (Change) */
  readonly verdict: string | null;
  readonly list: string;
  /** (T872) the folded card's one line: the first day, then each day the standing changes (`basinDaysSummary`) */
  readonly summary: string;
  /** (T872) the fold's button aloud: the name and the summary */
  readonly toggle: string;
  readonly days: readonly BasinDayVM[];
  /** a key for the dash, when a day has none; null otherwise */
  readonly noneKey: string | null;
}


/**
 * THE LIST: one row per day horizon, in order. `standings` holds the group's value for each day it has one (a day
 * missing from it, or null, is a day no gauge in the group reads). `on` is the horizon shown: Change lights no day.
 */
export function basinDaysVM(name: string, standings: ReadonlyMap<DayHorizon, number | null>, on: Horizon,
                            quantity: "discharge" | "level", now: Date): BasinDaysVM {
  const days = DAY_HORIZONS.map((d): BasinDayVM => {
    const p = standings.get(d);
    const has = typeof p === "number" && Number.isFinite(p);
    const s = has ? standing(p) : null;
    const word = s ? bandWord(s) : BASIN_DAYS_WORDS.none;
    const lit = d === on;
    return { day: d, chip: horizonDateChip(d, now), standing: s, percentile: has ? p : null, word,
             label: `${HORIZON_LABELS[d].accessible}: ${word.toLowerCase()}${lit ? ", showing" : ""}`, on: lit };
  });
  const lit = days.find((d) => d.on);
  const summary = basinDaysSummary(days);
  return { title: BASIN_DAYS_WORDS.title(name), scale: BASIN_DAYS_WORDS.scale[quantity],
           verdict: lit ? BASIN_DAYS_WORDS.verdict(lit.chip, lit.word) : null,
           list: BASIN_DAYS_WORDS.list(name), summary, toggle: BASIN_DAYS_WORDS.toggle(name, summary), days,
           noneKey: days.some((d) => d.standing === null) ? BASIN_DAYS_WORDS.noneKey : null };
}

/**
 * (T872) THE FOLDED LINE: the days as RUNS of one word (a band, or no reading — a day no gauge reads is a change like any
 * other, never skipped). The first run is said with its day ("Now: Normal"); each later run by the day it starts
 * ("Much above normal from Wed 25"); a single run says it holds to the last day; past `SUMMARY_CHANGES` changes the rest
 * are counted.
 */
export function basinDaysSummary(days: readonly Pick<BasinDayVM, "chip" | "word">[]): string {
  const W = BASIN_DAYS_WORDS.summary;
  const first = days[0];
  if (!first) return "";
  const starts = days.filter((d, i) => i > 0 && d.word !== days[i - 1]!.word);
  const parts = [W.first(first.chip, first.word)];
  if (starts.length === 0) {
    const last = days[days.length - 1]!;
    if (last !== first) parts.push(W.same(last.chip));
  } else {
    for (const d of starts.slice(0, SUMMARY_CHANGES)) parts.push(W.from(d.word, d.chip));
    if (starts.length > SUMMARY_CHANGES) parts.push(W.more(starts.length - SUMMARY_CHANGES));
  }
  return parts.join(W.join);
}

/* ------------------------------------------------------------------------------------------------------------------- *
 * (T1189) THE FORECAST ROW, "C: forecast row": one sentence, one tile per day (Now + 7), a key in words. Core words it;
 * the screen draws it and decides nothing (AGENTS 25, 33). `today` is passed in: nothing here reads the clock.
 * ------------------------------------------------------------------------------------------------------------------- */

/** (PROPOSAL: days shown) Forecast days after Now in the row: 7, so Now + 7 = 8 tiles (the feed's days 1-8 carry values; 9-10 none). */
export const FORECAST_ROW_DAYS = 7;

/**
 * (PROPOSAL: sentence rules) THE SENTENCE'S RULES, by name, in the order they are tried. Only SURE days are read (a pale
 * day, `FORECAST_PALE_WORD`, never speaks). "Band" is the five-step standing (very low .. very high).
 *   NO_NOW      no reading now                          "Harrison River: no reading now"
 *   NO_FORECAST no day ahead has a gauge forecast        "Cowichan: very high now, no forecast"
 *   ALL_PALE    days ahead exist, none is sure           "Harrison River: high now, forecast unsure"
 *   HOLDS       Now and every sure day in one band        "Cowichan: high all week" / "high through Thu"
 *   TWO_BANDS   two neighbouring bands, one side of normal  "Cowichan: high to very high all week"
 *   UP_AND_DOWN sure days both above and below normal    "Quamichan: high now, then up and down"
 *   THEN        else the middle sure day's band vs Now    "Chilliwack River: normal now, then low"
 * The span words: `ALL_WEEK_FROM` or later as the last sure day says "all week", an earlier one "through <day>".
 */
export const ALL_WEEK_FROM = 6;

/** (T1189) a day's arrow rule: SAME_BAND, a day is "same" as the day before when it is in the same band; else up or down by band. */
export type Trend = "up" | "down" | "same";

/** "now": the Now tile; "sure": drawn in full; "unsure": pale (few gauges forecast it); "missing": no gauge forecasts it. */
export type TileState = "now" | "sure" | "unsure" | "missing";

export const FORECAST_ROW_WORDS = {
  noNow: (name: string) => `${name}: no reading now`,
  noNowTile: "no reading now",
  noForecast: "no forecast",
  /** the explicit line over days with no forecast, by quantity (Level has none in the feed, Temp none and no group) */
  noForecastFor: { discharge: "No forecast for flow", level: "No forecast for level", temperature: "No forecast for temperature" },
  now: "now", allWeek: "all week", through: (day: string) => `through ${day}`, to: "to",
  then: (word: string) => `then ${word}`, upAndDown: "then up and down",
  missingTile: "no gauge forecasts this day",
  tempTitle: "Water temperature now",
} as const;

export interface ForecastTile {
  readonly day: DayHorizon;
  /** "Now", "Sun" (the weekday of `today` + day) */
  readonly chip: string;
  readonly state: TileState;
  /** band; null when `state` is "missing" (or the band has no record) */
  readonly standing: Standing | null;
  readonly percentile: number | null;
  /** the band's short word ("Very high"), null with `standing` */
  readonly word: string | null;
  /** against the day before (null: Now, or the day before has no band) */
  readonly trend: Trend | null;
  /** the tile aloud: "Sun: high, up from the day before, forecast unsure, showing" */
  readonly label: string;
  readonly on: boolean;
}

export interface ForecastRowVM {
  readonly quantity: "discharge" | "level";
  readonly sentence: string;
  readonly tiles: readonly ForecastTile[];
  /** the key line, low to high, in words */
  readonly key: readonly { readonly standing: Standing; readonly word: string }[];
  /** the explicit line when no day ahead has a forecast at all; else null */
  readonly note: string | null;
  /** the explicit line when some day is pale: what a pale tile is; null otherwise */
  readonly paleKey: string | null;
}

const bandIndex = (s: Standing): number => BAND_SHORT_ORDER.indexOf(s as (typeof BAND_SHORT_ORDER)[number]);
const dayChip = (today: Date, d: number): string =>
  d === 0 ? "Now" : weekdayAbbr(new Date(today.getFullYear(), today.getMonth(), today.getDate() + d, 12).getDay());

/** The row's days and sentence for one group. `days` is `forecastGroup`'s (Now first); a day missing from it is missing. */
export function forecastRowVM(name: string, days: readonly GroupForecastDay[], on: Horizon,
                              quantity: "discharge" | "level", today: Date): ForecastRowVM {
  const W = FORECAST_ROW_WORDS;
  const tiles: ForecastTile[] = [];
  for (let d = 0; d <= FORECAST_ROW_DAYS; d++) {
    const g = days.find((x) => x.day === d);
    const p = g && typeof g.percentile === "number" && Number.isFinite(g.percentile) ? g.percentile : null;
    const band = p === null ? null : standing(p);
    const word = band === null ? null : bandShort(band);
    const state: TileState = d === 0 ? "now" : p === null ? "missing" : (g?.cover ?? 0) >= FORECAST_SURE_COVER ? "sure" : "unsure";
    const prev = tiles[d - 1]?.standing ?? null;
    const trend: Trend | null = d === 0 || band === null || prev === null || bandIndex(band) < 0 || bandIndex(prev) < 0 ? null
      : bandIndex(band) === bandIndex(prev) ? "same" : bandIndex(band) > bandIndex(prev) ? "up" : "down";
    const chip = dayChip(today, d);
    const lit = d === on;
    const said = word === null ? (d === 0 ? W.noNowTile : W.missingTile)
      : [word.toLowerCase(), trend ? `${trend === "same" ? "same as" : trend === "up" ? "up from" : "down from"} the day before` : null,
         state === "unsure" ? FORECAST_PALE_WORD : null].filter(Boolean).join(", ");
    tiles.push({ day: d as DayHorizon, chip, state, standing: band, percentile: p, word, trend,
                 label: `${chip}: ${said}${lit ? ", showing" : ""}`, on: lit });
  }
  const ahead = tiles.slice(1);
  const note = ahead.every((t) => t.state === "missing") ? W.noForecastFor[quantity] : null;
  return { quantity, sentence: forecastSentence(name, tiles), tiles, note,
           key: BAND_SHORT_ORDER.map((s) => ({ standing: s, word: bandShort(s)! })),
           paleKey: ahead.some((t) => t.state === "unsure") ? `Pale days: ${FORECAST_PALE_WORD}` : null };
}

/** THE SENTENCE, by the rules named at `ALL_WEEK_FROM`. Whole strings are pinned in `basinDays.test.ts`. */
export function forecastSentence(name: string, tiles: readonly Pick<ForecastTile, "day" | "chip" | "state" | "standing" | "percentile">[]): string {
  const W = FORECAST_ROW_WORDS;
  const now = tiles[0]?.standing ?? null;
  if (now === null || now === "no-record") return W.noNow(name);
  const nowWord = bandShort(now)!.toLowerCase();
  const ahead = tiles.slice(1);
  const sure = ahead.filter((t) => t.state === "sure" && t.standing !== null && t.percentile !== null);
  if (!sure.length) {
    const any = ahead.some((t) => t.state === "unsure");
    return `${name}: ${nowWord} ${W.now}, ${any ? FORECAST_PALE_WORD : W.noForecast}`;
  }
  const last = sure[sure.length - 1]!;
  const span = last.day >= ALL_WEEK_FROM ? W.allWeek : W.through(last.chip);
  const idx = [now, ...sure.map((t) => t.standing!)].map(bandIndex);
  const lo = Math.min(...idx), hi = Math.max(...idx);
  const word = (i: number) => bandShort(BAND_SHORT_ORDER[i]!)!.toLowerCase();
  if (lo === hi) return `${name}: ${nowWord} ${span}`;
  const side = (i: number) => Math.sign(i - 2);
  if (side(lo) === side(hi) && side(lo) !== 0 && hi - lo === 1)
    return side(lo) > 0 ? `${name}: ${word(lo)} ${W.to} ${word(hi)} ${span}` : `${name}: ${word(hi)} ${W.to} ${word(lo)} ${span}`;
  const ah = sure.map((t) => bandIndex(t.standing!));
  if (ah.some((i) => side(i) > 0) && ah.some((i) => side(i) < 0)) return `${name}: ${nowWord} ${W.now}, ${W.upAndDown}`;
  const mid = [...sure].sort((a, b) => a.percentile! - b.percentile!)[Math.floor(sure.length / 2)]!;
  return mid.standing === now ? `${name}: ${nowWord} ${span}` : `${name}: ${nowWord} ${W.now}, ${W.then(bandShort(mid.standing!)!.toLowerCase())}`;
}

/** Temperature's foot: its three bands in words (the legend's), and that there is no forecast. No group sentence: the feed has none. */
export function temperatureFootVM(): { readonly title: string; readonly note: string; readonly key: readonly TempLegendRow[] } {
  return { title: FORECAST_ROW_WORDS.tempTitle, note: FORECAST_ROW_WORDS.noForecastFor.temperature, key: TEMP_LEGEND };
}
