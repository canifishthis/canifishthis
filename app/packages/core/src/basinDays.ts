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
import { DAY_HORIZONS, HORIZON_LABELS, horizonChipLabel, horizonDateChip, horizonDay, type DayHorizon, type Horizon } from "./conditions";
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
 * THE LIST: one row per day the water card lists (`ROW_HORIZONS`: Now .. +7, never Change; T1189 second review: the one horizon
 * state never holds a day with no tile, so no control offers one, this card's list included; PROPOSAL: it loses +8 .. +10), in order.
 * Under LEVEL only Now (Level has no forecast: the map answers as Now). `standings` holds the group's value for each day it has one
 * (a day missing from it, or null, is a day no gauge in the group reads). `on` is the horizon shown.
 */
export function basinDaysVM(name: string, standings: ReadonlyMap<DayHorizon, number | null>, on: Horizon,
                            quantity: "discharge" | "level", now: Date): BasinDaysVM {
  const days = (quantity === "level" ? ROW_HORIZONS.filter((d) => d === 0) : ROW_HORIZONS).map((d): BasinDayVM => {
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
 * (T1189, second review C; PROPOSAL) THE DAYS A WATER'S LIST AND THE PANEL'S CHIPS OFFER: Now and the row's seven (`FORECAST_ROW_DAYS`).
 * Change is not a day: the water card's day list never has it (T1284, owner 2026-11-28).
 */
export const ROW_HORIZONS: readonly DayHorizon[] = DAY_HORIZONS.filter((d) => d <= FORECAST_ROW_DAYS);
/**
 * (T1284, owner 2026-11-28: "we still have a way to see the change visually with the delta colouring of streams") THE HORIZONS THE
 * CONDITIONS MAP CAN BE ASKED FOR: the row's days, then Change (the foot's last cell). The one horizon state must never hold a
 * value with no control, so `mapHorizon` turns any other value (a link, a kept state: +8..+10) into Now.
 */
export const MAP_HORIZONS: readonly Horizon[] = [...ROW_HORIZONS, "change"];
export const mapHorizon = (h: Horizon): Horizon => (MAP_HORIZONS.includes(h) ? h : 0);

/**
 * (PROPOSAL: sentence rules) THE SENTENCE'S RULES, true by construction: it reads the GROUP'S Now (the tile the angler sees)
 * and the SURE RUN (the sure days from day 1 up to the first day that is not sure; a pale or missing day ends the reading).
 * Now plus the run are cut into RUNS of one band (a day 1 in Now's band continues Now's run) and every run is named, so no
 * day is claimed wrongly and no extreme can hide.
 *   NO_NOW      no reading now                                  "Cowichan: no reading now"
 *   NO_SURE     no sure day first: pale or other-gauge days    "high now, forecast from few gauges", else "high now, no forecast"
 *   HOLDS       one run (nothing changes)                       "high all week" (the run reaches day 7), else "high until the end of Wed"
 *   CHANGES     two to four runs (1-3 changes): every later run in order, "<band> from <day>"; a run of one day that is
 *               not the last reads "<band> on <day>"
 *                                                               "normal now, very high from Sun, normal from Wed"
 *                                                               "very low now, low on Sun, very high on Mon, low from Tue"
 *   UP_AND_DOWN five or more runs (4+ changes): no per-day claim, both ends of the range named, over the sure run's days
 *                                                               "high now, then goes up and down between low and very high"
 *   BOUND       a sure run that stops before day 7 closes the sentence: the last CHANGES clause "from Sun until the end of Tue" (or
 *               "on Tue" when its run is that one day), UP_AND_DOWN " until the end of Tue"; so a pale tail is never read as the week
 * The arrows and tiles of the days after Now are read against the steady gauges' own Now (`forecastGroup`); day 1 has no
 * arrow when that Now is in another band than the group's. Pinned exhaustively in `forecastSentence.exhaustive.test.ts`.
 */

/** (T1189) a day's arrow rule: SAME_BAND, a day is "same" as the one before when it is in the same band; else up or down by band. */
export type Trend = "up" | "down" | "same";

/** "now": the Now tile; "sure": drawn in full; "unsure": pale (few gauges forecast it); "missing": the steady gauges have none. */
export type TileState = "now" | "sure" | "unsure" | "missing";

export const FORECAST_ROW_WORDS = {
  noNow: (name: string) => `${name}: no reading now`,
  noNowTile: "no reading now",
  /** the gauge feed itself is not here (offline): said apart from "no reading now" */
  offline: (name: string) => `${name}: no gauge feed to read`,
  noForecast: "no forecast",
  /** the explicit line over days with no forecast anywhere, by quantity (Level has none in the feed, Temp none and no group) */
  noForecastFor: { discharge: "No forecast for flow", level: "No forecast for level", temperature: "No forecast for temperature" },
  /** the line when gauges forecast, but none of the ones that report now and tomorrow */
  noSteadyFor: { discharge: "Too few gauges forecast flow here", level: "Too few gauges forecast level here" },
  /** (T1283, PROPOSAL: plain words for a reader with English as a second language: "until the end of Wed" for "through Wed", "goes up and down") */
  now: "now", allWeek: "all week", through: (day: string) => `until the end of ${day}`, from: (word: string, day: string) => `${word} from ${day}`,
  /** a last clause that starts on the run's last day: "normal on Sun", not "normal from Sun until the end of Sun" */
  on: (word: string, day: string) => `${word} on ${day}`,
  upAndDown: "then goes up and down",
  between: (lo: string, hi: string) => `between ${lo} and ${hi}`,
  /** a tile no gauge forecasts / only gauges that do not report now and tomorrow forecast */
  missingTile: "no gauge forecasts this day",
  missingElsewhereTile: "only other gauges forecast this day",
  /** (PROPOSAL: wording) no gauge reads now AND tomorrow, so every forecast is from a gauge with no reading today */
  missingNoSteadyTile: "only gauges with no reading today forecast this day",
  /** forecast, but only by gauges whose record is too short to weigh */
  missingShortRecordTile: "only gauges with too short a record forecast this day",
  tempTitle: "Water temperature now",
  /** what an empty tile (a day nobody forecasts, or no reading now) shows in place of an arrow */
  emptyTile: "–",
  /** (PROPOSAL: wording; T1283 plain words) under the key: a tile wears the map's colour for its own percentile, so one band can read amber or blue; the swatches are each band's typical colour */
  keyNote: "Same colours as the map. Arrows show the band.",
} as const;

export interface ForecastTile {
  readonly day: DayHorizon;
  /** "Now", "Sun" (the weekday of `today` + day) */
  readonly chip: string;
  readonly state: TileState;
  /** band; null when `state` is "missing" (or Now has no reading) */
  readonly standing: Standing | null;
  readonly percentile: number | null;
  /** the band's short word ("Very high"), null with `standing` */
  readonly word: string | null;
  /** against the day before, only when that day is Now or sure (day 1: the steady gauges' own Now); else null */
  readonly trend: Trend | null;
  /** a missing day: gauges outside the steady set do forecast it */
  readonly elsewhere: boolean;
  /** a missing day: steady gauges forecast it but none has a record long enough to count */
  readonly unweighed: boolean;
  /** the tile aloud: "Sun: high, up from the day before, forecast from few gauges, showing" */
  readonly label: string;
  readonly on: boolean;
}

export interface ForecastRowVM {
  readonly quantity: "discharge" | "level";
  /** the gauge feed is not here at all (nothing to say, said apart from "no reading now") */
  readonly offline: boolean;
  readonly sentence: string;
  readonly tiles: readonly ForecastTile[];
  /** the key line, low to high, in words */
  readonly key: readonly { readonly standing: Standing; readonly word: string }[];
  /** the explicit line when no tile ahead can be read at all; else null */
  readonly note: string | null;
  /** the line when some day is pale: what a pale tile is; null otherwise */
  readonly paleKey: string | null;
  /** (T1284) the row's last cell, Change: only where a forecast can be read (Flow, with a day ahead); else null */
  readonly change: { readonly chip: string; readonly label: string; readonly on: boolean } | null;
}

const bandIndex = (s: Standing): number => BAND_SHORT_ORDER.indexOf(s as (typeof BAND_SHORT_ORDER)[number]);
const dayChip = (today: Date, d: number): string => (d === 0 ? "Now" : weekdayAbbr(horizonDay(today, d).getDay()));
const lower = (s: Standing): string => bandShort(s)!.toLowerCase();

/** The row's tiles and sentence for one group. `days` is `forecastGroup`'s (Now first), or null when the feed is not here. */
export function forecastRowVM(name: string, days: readonly GroupForecastDay[] | null, on: Horizon,
                              quantity: "discharge" | "level", today: Date): ForecastRowVM {
  const W = FORECAST_ROW_WORDS;
  const key = BAND_SHORT_ORDER.map((s) => ({ standing: s, word: bandShort(s)! }));
  if (days === null)
    return { quantity, offline: true, sentence: W.offline(name), tiles: [], key, note: null, paleKey: null, change: null };
  const num = (p: number | null | undefined): number | null => (typeof p === "number" && Number.isFinite(p) ? p : null);
  const start = num(days.find((x) => x.day === 0)?.steadyPercentile);
  const baseline = start === null ? null : standing(start);
  const tiles: ForecastTile[] = [];
  for (let d = 0; d <= FORECAST_ROW_DAYS; d++) {
    const g = days.find((x) => x.day === d);
    const p = num(g?.percentile);
    const band = p === null ? null : standing(p);
    const word = band === null ? null : bandShort(band);
    let state: TileState = "now";
    if (d > 0) {
      if (p === null) state = "missing";
      else {
        if (typeof g?.cover !== "number") throw new Error(`forecast row: day ${d} has a value but no coverage`);
        state = g.cover >= FORECAST_SURE_COVER ? "sure" : "unsure";
      }
    }
    // the arrow: against the day before, only when that day is Now / sure (a pale or missing day never sets one)
    // (day 1 reads the steady gauges' own Now, and says nothing when that is in another band than the group's)
    const before = d === 0 ? null : d === 1 ? (baseline === tiles[0]!.standing ? baseline : null)
      : tiles[d - 1]!.state === "sure" ? tiles[d - 1]!.standing : null;
    const trend: Trend | null = band === null || before === null ? null
      : bandIndex(band) === bandIndex(before) ? "same" : bandIndex(band) > bandIndex(before) ? "up" : "down";
    const unweighed = d > 0 && state === "missing" && g?.unweighed === true;
    const elsewhere = d > 0 && state === "missing" && !unweighed && g?.elsewhere === true;
    const chip = dayChip(today, d);
    const lit = d === on;
    const said = word === null ? (d === 0 ? W.noNowTile : unweighed ? W.missingShortRecordTile
                                 : elsewhere ? (baseline === null ? W.missingNoSteadyTile : W.missingElsewhereTile) : W.missingTile)
      : [word.toLowerCase(), trend ? `${trend === "same" ? "same as" : trend === "up" ? "up from" : "down from"} the day before` : null,
         state === "unsure" ? FORECAST_PALE_WORD : null].filter(Boolean).join(", ");
    tiles.push({ day: d as DayHorizon, chip, state, standing: band, percentile: p, word, trend, elsewhere, unweighed,
                 label: `${chip}: ${said}${lit ? ", showing" : ""}`, on: lit });
  }
  const ahead = tiles.slice(1);
  const readable = ahead.some((t) => t.state !== "missing");
  const outside = ahead.some((t) => t.elsewhere || t.unweighed);
  const note = readable ? null : outside ? W.noSteadyFor[quantity] : W.noForecastFor[quantity];
  return { quantity, offline: false, sentence: forecastSentence(name, tiles), tiles, note, key,
           paleKey: ahead.some((t) => t.state === "unsure") ? `Pale days: ${FORECAST_PALE_WORD}` : null,
           // Change is a Flow forecast: under Level (answers as Now) or with no forecast to read it would do nothing
           change: quantity === "discharge" && note === null
             ? { chip: HORIZON_LABELS.change.chip, label: horizonChipLabel("change", on === "change"), on: on === "change" } : null };
}

/** THE SENTENCE, by the rules above. Whole strings are pinned in `forecastRow.test.ts`. */
export function forecastSentence(name: string, tiles: readonly ForecastTile[]): string {
  const W = FORECAST_ROW_WORDS;
  const now = tiles[0]?.standing ?? null;
  if (now === null || now === "no-record") return W.noNow(name);
  const ahead = tiles.slice(1);
  const run: ForecastTile[] = [];
  for (const t of ahead) { if (t.state !== "sure") break; run.push(t); }
  if (!run.length) {
    const other = ahead.some((t) => t.state === "unsure" || t.elsewhere || t.unweighed);
    return `${name}: ${lower(now)} ${W.now}, ${other ? FORECAST_PALE_WORD : W.noForecast}`;
  }
  const last = run[run.length - 1]!;
  const bounded = last.day < FORECAST_ROW_DAYS;
  // the runs after Now's own: Now's run takes every day from day 1 that is in Now's band
  const runs: { band: Standing; from: ForecastTile; to: ForecastTile }[] = [];
  for (const t of run) {
    const cur = runs[runs.length - 1];
    if (cur && cur.band === t.standing) cur.to = t;
    else if (!cur && t.standing === now) continue;
    else runs.push({ band: t.standing!, from: t, to: t });
  }
  if (!runs.length) return `${name}: ${lower(now)} ${bounded ? W.through(last.chip) : W.allWeek}`;
  const head = `${name}: ${lower(now)} ${W.now}`;
  // 4+ changes (5+ runs counting Now's own): no per-day claim, only the range
  if (runs.length >= 4) {
    const ix = run.map((t) => bandIndex(t.standing!));
    const lo = BAND_SHORT_ORDER[Math.min(...ix)]!, hi = BAND_SHORT_ORDER[Math.max(...ix)]!;
    return `${head}, ${W.upAndDown} ${W.between(lower(lo), lower(hi))}${bounded ? ` ${W.through(last.chip)}` : ""}`;
  }
  const clauses = runs.map((r, i) => {
    const w = lower(r.band);
    if (i < runs.length - 1) return r.from === r.to ? W.on(w, r.from.chip) : W.from(w, r.from.chip);
    if (r.from === r.to && bounded) return W.on(w, r.from.chip);
    return `${W.from(w, r.from.chip)}${bounded ? ` ${W.through(r.to.chip)}` : ""}`;
  });
  return `${head}, ${clauses.join(", ")}`;
}

/** Temperature's foot: its three bands in words (the legend's), and that there is no forecast. No group sentence: the feed has none. */
export function temperatureFootVM(): { readonly title: string; readonly note: string; readonly key: readonly TempLegendRow[] } {
  return { title: FORECAST_ROW_WORDS.tempTitle, note: FORECAST_ROW_WORDS.noForecastFor.temperature, key: TEMP_LEGEND };
}
