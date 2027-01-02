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
import { BAND_SHORT_ORDER, FORECAST_PALE_KEY, FORECAST_PALE_WORD, bandShort, bandWord } from "./standing";
import { DAY_HORIZONS, HORIZON_LABELS, horizonChipLabel, horizonDateChip, horizonDay, type DayHorizon, type Horizon } from "./conditions";
import { FORECAST_SURE_COVER, type GroupForecastDay } from "./trust";
import { weekdayAbbr } from "./flow";
import { CHANGE_POLICY, changeHeadline, changeRatio } from "./change";
import { changeStopsShort } from "./changeWords";
import { wallIso } from "./day";
import { TEMP_LEGEND, type TempLegendRow } from "./temperature";
import type { Units } from "./units";

export const BASIN_DAYS_WORDS = {
  /** the card's title: the group's name as sourced, and the word around it */
  title: (name: string) => `${name} watershed`,
  /** under it: what each day's colour ranks, by quantity */
  scale: { discharge: "Flow compared with past years, by day", level: "Water level compared with past years, by day" },
  /** (T427) the title row's right end in the bottom bar: the chosen day and its standing, "Now · much below normal" */
  verdict: (chip: string, word: string) => `${chip} · ${word.toLowerCase()}`,
  /** (T1311, owner 2026-11-30: "Tap a day") the hint in the forecast row's key slot: each day tile is a button */
  tapDay: "Tap a day",
  /** now, where no gauge in the group reads */
  none: "No gauge reading",
  /** (T2022) now, where the phone could not ask since its saved readings were written: the page above says since when (T1950) */
  noSignal: "No signal",
  /** (T1935, Dawson 2026-12-25, r48-deploy-3) a coming day without an answer: a forecast ends there, no gauge "reads" next Tuesday */
  noneAhead: "No forecast",
  /** the card's foot: what the dash means, now and on a coming day */
  noneKey: "— no reading or forecast for that day",
  /** the group itself cannot be had */
  noGroup: { browse: "No watershed group is on the map", water: "This water is in no watershed group" },
  /** (T2005) the live readings could not be read: the gauge box's own words (`NO_ESTIMATE` "offline") */
  unread: (name: string) => `${name} watershed. The app could not get the live readings.`,
  /** what is loading or failed, for core's part line (`partLine`) */
  part: "Watershed days",
  /** the row's name aloud */
  list: (name: string) => `${name} watershed, compared with past years, by day`,
  /**
   * (T872, owner 2026-11-18: "These section should be collapsed in conditions I think unless someone expands") THE FOLDED
   * CARD'S ONE LINE: the first day, then only the days the standing CHANGES ("Now: Normal · Much above normal from Wed 25
   * · No forecast from Sat 28"); one standing all the way is said as such; past `SUMMARY_CHANGES` changes the rest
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

/** (T2125) Is a forecast day pale? One rule for the map's tiles and a watershed's list of days. */
export const forecastUnsure = (g: Pick<GroupForecastDay, "cover" | "doubt">): boolean => g.cover < FORECAST_SURE_COVER || g.doubt === true;
/** (T2125) the coming days whose forecast is unsure */
export const unsureDays = (days: readonly GroupForecastDay[]): ReadonlySet<DayHorizon> =>
  new Set(days.filter((g) => g.day > 0 && g.percentile !== null && forecastUnsure(g)).map((g) => g.day as DayHorizon));

/** One day of the list. */
export interface BasinDayVM {
  readonly day: DayHorizon;
  /** the chip's words: "Now", "Wed 5" (`horizonDateChip`, as the horizon chips say it) */
  readonly chip: string;
  /** the band (null: no gauge in the group reads this day) */
  readonly standing: Standing | null;
  /** the percentile 0–1, for the ramp's colour; null with `standing` */
  readonly percentile: number | null;
  /** (T2125) a coming day whose forecast is unsure */
  readonly unsure: boolean;
  /** the band in words ("Below normal", "Below normal, forecast unsure") or `BASIN_DAYS_WORDS.none` */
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
                            quantity: "discharge" | "level", now: Date, noSignal = false,
                            /** (T2125) the days whose forecast is unsure (`unsureDays`): said in the row's words, and pale as the map's tiles */
                            pale: ReadonlySet<DayHorizon> = new Set()): BasinDaysVM {
  const days = (quantity === "level" ? ROW_HORIZONS.filter((d) => d === 0) : ROW_HORIZONS).map((d): BasinDayVM => {
    const p = standings.get(d);
    const has = typeof p === "number" && Number.isFinite(p);
    const s = has ? standing(p) : null;
    const unsure = s !== null && pale.has(d);
    const word = s ? `${bandWord(s)}${unsure ? `, ${FORECAST_PALE_WORD}` : ""}` : d === 0 ? (noSignal ? BASIN_DAYS_WORDS.noSignal : BASIN_DAYS_WORDS.none) : BASIN_DAYS_WORDS.noneAhead;
    const lit = d === on;
    return { day: d, chip: horizonDateChip(d, now), standing: s, percentile: has ? p : null, unsure, word,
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
 * (T872) THE FOLDED LINE: the days as RUNS of one word (a band, or no answer — a day without one is a change like any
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
 *   NO_NOW      no reading now and no day with a forecast       "Cowichan: no reading now"
 *   ONLY_PALE   (T2103) no sure day first, a pale day ahead, and Now has no reading or only a small part's: "Cowichan: forecast unsure"
 *   NO_SURE     no sure day first: pale or short-record days   "high now, forecast unsure", else "high now, no forecast"
 *   NO_START    (T1863) sure days, but Now has no reading or only one from gauges of a small part of the group (its cover is under
 *               `FORECAST_SURE_COVER`): the days alone, by the rules below, never set against that Now
 *                                                               "very high from Sun", "goes up and down between low and high"
 *   HOLDS       one run (nothing changes)                       "high all week" (the run reaches day 7), else "high until the end of Wed"
 *   CHANGES     two to four runs (1-3 changes): every later run in order, "<band> from <day>"; a run of one day that is
 *               not the last reads "<band> on <day>"
 *                                                               "normal now, very high from Sun, normal from Wed"
 *                                                               "very low now, low on Sun, very high on Mon, low from Tue"
 *   UP_AND_DOWN five or more runs (4+ changes): no per-day claim, both ends of the range named, over the sure run's days
 *                                                               "high now, then goes up and down between low and very high"
 *   BOUND       a sure run that stops before day 7 closes the sentence: the last CHANGES clause "from Sun until the end of Tue" (or
 *               "on Tue" when its run is that one day), UP_AND_DOWN " until the end of Tue"; so a pale tail is never read as the week
 *   PALE        (T2103) a pale day after the sure run: the sentence ends with ", forecast unsure"
 *                                                               "normal until the end of Mon, forecast unsure"
 * Every day is the vote that colours the map's watersheds that day (`forecastGroup`). Pinned exhaustively in
 * `forecastSentence.exhaustive.test.ts`. A tile's ARROWS are its flow's move from the day before (`dayMove`), not its band.
 */

/**
 * (T1299, owner 2026-11-29: "The arrows in conditions forecast will actually mean rising or falling and 1 arrow for a bit and
 * 2 for a lot"; owner 2026-12-01: "make the decisions without asking questions", so these are Claude's, measured)
 * WHERE "A BIT" AND "A LOT" BEGIN: a day's flow over the day before (the feed's `move`, the worker's `dayMoves`), the same size
 * up and down (x1.1 is matched by /1.1, x1.5 by /1.5, so a fall of a third is "a lot" as a rise of a half is).
 *   between /1.1 and x1.1 (about +-10%)   about the same   a flat line
 *   x1.1 to x1.5 (+10% to +50%)          up a little      one arrow up     (and /1.1 to /1.5, -9% to -33%: one arrow down)
 *   x1.5 or more (+50%)                  up a lot         two arrows up    (/1.5 or less, -33%: two arrows down)
 * Measured (tickets/T1299): in HYDAT's daily flows 2005-2026 a usual day moves 3% (Fraser at Hope) to 10% (Elk above Campbell
 * Lake, Bings Creek), so +-10% holds most days of most rivers still; a day up by half is a freshet or a storm (0.2% of days at
 * Hope, 2.8% on the Vedder, 8% on a small creek). On staging's 367 forecast stations (2026-12-02) a forecast day past x1.5 or
 * /1.5 came on 1-13% of stations a day.
 */
export const MOVE_A_LITTLE = 1.1;
export const MOVE_A_LOT = 1.5;

/** (T1299) a day's flow move from the day before, as the tile draws it. */
export type Move = "upLot" | "up" | "same" | "down" | "downLot";

/** the feed writes a move to 4 decimals (the worker's `pyRound(move, 4)`): the down bounds are read at that spelling, so a fall of
 *  exactly a third (written 0.6667, above 1/1.5) is still "a lot" (T1299 review) */
const asWritten = (x: number): number => Math.round(x * 1e4) / 1e4;

/** The move a ratio is (`MOVE_A_LITTLE`, `MOVE_A_LOT`); null: no ratio. A bound is the bigger move (x1.5 is "a lot"). */
export function dayMove(ratio: number | null | undefined): Move | null {
  if (typeof ratio !== "number" || !Number.isFinite(ratio) || ratio <= 0) return null;
  if (ratio >= MOVE_A_LOT) return "upLot";
  if (ratio <= asWritten(1 / MOVE_A_LOT)) return "downLot";
  if (ratio >= MOVE_A_LITTLE) return "up";
  if (ratio <= asWritten(1 / MOVE_A_LITTLE)) return "down";
  return "same";
}

/** "now": the Now tile; "sure": drawn in full; "unsure": pale (few gauges forecast it, or (T2103) the app is not sure of the forecast: `GroupForecastDay.doubt`); "missing": no gauge has a forecast that counts. */
export type TileState = "now" | "sure" | "unsure" | "missing";

export const FORECAST_ROW_WORDS = {
  noNow: (name: string) => `${name}: no reading now`,
  noNowTile: "no reading now",
  /** (T2103, owner 2026-12-28 "A: One sentence") under Change: the change's headline, no row of days; `short`: the forecasts stop before the ten days */
  changeSaid: (name: string, headline: string) => `${name}: ${headline.charAt(0).toLowerCase()}${headline.slice(1)}`,
  /** a headline that names no time ("Rising") reads as now: the river page's own "Expected change" stands before it */
  changeAhead: (name: string, headline: string) => FORECAST_ROW_WORDS.changeSaid(`${name}, expected change`, headline),
  changeNote: (short: boolean) => `${short ? "" : `In the next ${CHANGE_POLICY.days} days. `}To see each day, tap Flow.`,
  /** (T2211) the gauge feed itself is not here: it is every river's readings, so no one river is named; said apart from "no reading now" */
  offline: "Could not load the river readings",
  noForecast: "no forecast",
  /** the explicit line over days with no forecast anywhere, by quantity (Level has none in the feed, Temp none and no group) */
  noForecastFor: { discharge: "No forecast for flow", level: "No forecast for level", temperature: "No forecast for temperature" },
  /** the line when gauges forecast, but none with a record long enough to count */
  tooFewFor: { discharge: "Too few gauges forecast flow here", level: "Too few gauges forecast level here" },
  /** (T1283, PROPOSAL: plain words for a reader with English as a second language: "until the end of Wed" for "through Wed", "goes up and down") */
  now: "now", allWeek: "all week", through: (day: string) => `until the end of ${day}`, from: (word: string, day: string) => `${word} from ${day}`,
  /** a last clause that starts on the run's last day: "normal on Sun", not "normal from Sun until the end of Sun" */
  on: (word: string, day: string) => `${word} on ${day}`,
  upAndDown: "goes up and down", then: (what: string) => `then ${what}`,
  between: (lo: string, hi: string) => `between ${lo} and ${hi}`,
  missingTile: "no gauge forecasts this day",
  /** forecast, but only by gauges whose record is too short to weigh */
  missingShortRecordTile: "only gauges with too few years of data forecast this day",
  tempTitle: "Water temperature now",
  /** what an empty tile (a day nobody forecasts, or no reading now) shows in place of an arrow */
  emptyTile: "–",
  /** (T1299; plain words for a reader with English as a second language) a tile's move, aloud, after its band word */
  move: {
    upLot: "flow up a lot from the day before", up: "flow up a little from the day before",
    same: "flow about the same as the day before",
    down: "flow down a little from the day before", downLot: "flow down a lot from the day before",
  } satisfies Record<Move, string>,
  /** (T1299) the arrows' key, one line under the band key: each pair of arrows and its words */
  moveKey: [
    { moves: ["up", "down"], word: "a little" },
    { moves: ["upLot", "downLot"], word: "a lot" },
    { moves: ["same"], word: "same" },
  ] as readonly { readonly moves: readonly Move[]; readonly word: string }[],
  /** (T1299) the arrow key's first words (the row is Flow's: the arrows are only ever flow) */
  moveKeyLead: "From the day before:",
} as const;

/**
 * (T1401, T1372 items 5 and 9; the owner's pick 2026-12-04, "A: arrows") THE FLOW-CHANGE LINE OF THE CONDITIONS KEY CARD: a lead, then
 * one whole phrase per move, arrow first, in the owner's words. Each phrase is drawn as ONE string (never an arrow and a word apart), so
 * a key never cuts it. Same moves as `FORECAST_ROW_WORDS.move` says aloud on a tile. (It replaces `moveKeyLead` and `moveKey`, which
 * the forecast row's own key line still reads until that line leaves the foot.)
 */
export const MOVE_KEY_WORDS = {
  lead: "Compared with yesterday:",
  moves: [
    { move: "up", word: "\u2191 more water" },
    { move: "upLot", word: "\u2191\u2191 much more" },
    { move: "down", word: "\u2193 less water" },
    { move: "downLot", word: "\u2193\u2193 much less" },
    { move: "same", word: "\u2013 same" },
  ] as readonly { readonly move: Move; readonly word: string }[],
} as const;

export interface ForecastTile {
  readonly day: DayHorizon;
  /** "Now", "Sun" (the weekday of `today` + day) */
  readonly chip: string;
  readonly state: TileState;
  /** (T2035) the word an empty tile says in place of its dash: a saved spot's closed day; absent: the dash */
  readonly said?: string;
  /** band; null when `state` is "missing" (or Now has no reading) */
  readonly standing: Standing | null;
  readonly percentile: number | null;
  /** the band's short word ("Very high"), null with `standing` */
  readonly word: string | null;
  /** (T1299) the flow's move from the day before (`dayMove`), drawn as the tile's arrows; null: Now, Level, or none known */
  readonly move: Move | null;
  /** a missing day: gauges forecast it but none has a record long enough to count */
  readonly unweighed: boolean;
  /** the tile aloud: "Sun: high, up from the day before, forecast unsure, showing" */
  readonly label: string;
  readonly on: boolean;
}

export interface ForecastRowVM {
  readonly quantity: "discharge" | "level";
  /** the gauge feed is not here at all (nothing to say, said apart from "no reading now") */
  readonly offline: boolean;
  readonly sentence: string;
  /** (T2103) under Change: the line under the sentence, and no tile is drawn (Change is one answer for all its days) */
  readonly changeNote?: string;
  readonly tiles: readonly ForecastTile[];
  /** the key line, low to high, in words */
  readonly key: readonly { readonly standing: Standing; readonly word: string }[];
  /** the explicit line when no tile ahead can be read at all; else null */
  readonly note: string | null;
  /** the line when some day is pale: what a pale tile is; null otherwise */
  readonly paleKey: string | null;
  /** (T1299) some tile carries a move: the arrows' key is shown */
  readonly moves: boolean;
  /** (T1299) this row can draw arrows (Conditions, Flow): the arrows' key line keeps its room even with no move; false elsewhere */
  readonly moveLine: boolean;
  /** (T1284) the row's last cell, Change: only where a forecast can be read (Flow, with a day ahead); else null */
  readonly change: { readonly chip: string; readonly label: string; readonly on: boolean } | null;
}

const bandIndex = (s: Standing): number => BAND_SHORT_ORDER.indexOf(s as (typeof BAND_SHORT_ORDER)[number]);
/** a day's short name: "Now", "Sat" */
export const dayChip = (today: Date, d: number): string => (d === 0 ? "Now" : weekdayAbbr(horizonDay(today, d).getDay()));
const lower = (s: Standing): string => bandShort(s)!.toLowerCase();

/** (T2103) A group's expected change (`basinChange` in @app/data): the map's own value, null where the map has none. */
export interface GroupChange {
  readonly percentile: number | null;
  /** the app is not sure of it, as of a pale day */
  readonly unsure: boolean;
  /** the last day a forecast of it reaches ("YYYY-MM-DD"); null: not said by the feed */
  readonly ends: string | null;
}

const changeSentence = (name: string, headline: string, unsure: boolean): string =>
  (/expected/.test(headline) ? FORECAST_ROW_WORDS.changeSaid : FORECAST_ROW_WORDS.changeAhead)(name, `${headline}${unsure ? `, ${FORECAST_PALE_WORD}` : ""}`);

/** The row's tiles and sentence for one group. `days` is `forecastGroup`'s (Now first), or null when the feed is not here. `change`: shown under Change. */
export function forecastRowVM(name: string, days: readonly GroupForecastDay[] | null, on: Horizon,
                              quantity: "discharge" | "level", today: Date, change: GroupChange | null = null): ForecastRowVM {
  const W = FORECAST_ROW_WORDS;
  const key = BAND_SHORT_ORDER.map((s) => ({ standing: s, word: bandShort(s)! }));
  if (days === null)
    return { quantity, offline: true, sentence: W.offline, tiles: [], key, note: null, paleKey: null, moves: false, moveLine: false,
             change: null };
  if (on === "change" && quantity === "discharge") {
    const p = change?.percentile ?? null;
    return { quantity, offline: false, tiles: [], key, note: null, paleKey: null, moves: false, moveLine: true,
             sentence: p === null ? W.changeSaid(name, W.noForecast) : changeSentence(name, changeHeadline(changeRatio(p)), change!.unsure),
             changeNote: W.changeNote(!!change?.ends && changeStopsShort(change.ends, wallIso(today))),
             change: { chip: HORIZON_LABELS.change.chip, label: horizonChipLabel("change", true), on: true } };
  }
  const num = (p: number | null | undefined): number | null => (typeof p === "number" && Number.isFinite(p) ? p : null);
  const tiles: ForecastTile[] = [];
  for (let d = 0; d <= FORECAST_ROW_DAYS; d++) {
    const g = days.find((x) => x.day === d);
    const p = num(g?.percentile);
    const band = p === null ? null : standing(p);
    const word = band === null ? null : bandShort(band);
    let state: TileState = "now";
    if (d > 0) {
      if (p === null) state = "missing";
      else state = forecastUnsure(g!) ? "unsure" : "sure";
    }
    // (T1299) the arrows: the group's flow move from the day before, on a day that has a band (a missing day draws none)
    const move = d === 0 || band === null || quantity !== "discharge" ? null : dayMove(g?.move);
    const unweighed = d > 0 && state === "missing" && g?.unweighed === true;
    const chip = dayChip(today, d);
    const lit = d === on;
    const said = word === null ? (d === 0 ? W.noNowTile : unweighed ? W.missingShortRecordTile : W.missingTile)
      : [word.toLowerCase(), move ? W.move[move] : null, state === "unsure" ? FORECAST_PALE_WORD : null].filter(Boolean).join(", ");
    tiles.push({ day: d as DayHorizon, chip, state, standing: band, percentile: p, word, move, unweighed,
                 label: `${chip}: ${said}${lit ? ", showing" : ""}`, on: lit });
  }
  const ahead = tiles.slice(1);
  const readable = ahead.some((t) => t.state !== "missing");
  const tooShort = ahead.some((t) => t.unweighed);
  const note = readable ? null : tooShort ? W.tooFewFor[quantity] : W.noForecastFor[quantity];
  return { quantity, offline: false, sentence: forecastSentence(name, tiles, (days.find((x) => x.day === 0)?.cover ?? 0) >= FORECAST_SURE_COVER), tiles, note, key,
           paleKey: ahead.some((t) => t.state === "unsure") ? FORECAST_PALE_KEY : null,
           moves: ahead.some((t) => t.move !== null), moveLine: quantity === "discharge",
           // Change is a Flow forecast: under Level (answers as Now) or with no forecast to read it would do nothing
           change: quantity === "discharge" && note === null
             ? { chip: HORIZON_LABELS.change.chip, label: horizonChipLabel("change", on === "change"), on: on === "change" } : null };
}

/**
 * THE SENTENCE, by the rules above. Whole strings are pinned in `forecastRow.test.ts`. `nowSure`: Now's gauges speak for enough of the
 * group to be the start of its week (`FORECAST_SURE_COVER`); if not, a creek's "low now" is never set against the big river's days.
 */
export function forecastSentence(name: string, tiles: readonly ForecastTile[], nowSure: boolean): string {
  const W = FORECAST_ROW_WORDS;
  const read = tiles[0]?.standing ?? null;
  const ahead = tiles.slice(1);
  const run: ForecastTile[] = [];
  for (const t of ahead) { if (t.state !== "sure") break; run.push(t); }
  const pale = ahead.some((t) => t.state === "unsure");
  if (!run.length) {
    const other = pale || ahead.some((t) => t.unweighed), silent = read === null || read === "no-record";
    // (T2103) a pale day is never hidden: not by a silent Now, nor by a small creek's Now that does not speak for the group
    if (silent ? pale : other && !nowSure) return `${name}: ${FORECAST_PALE_WORD}`;
    if (silent) return W.noNow(name);
    return `${name}: ${lower(read)} ${W.now}, ${other ? FORECAST_PALE_WORD : W.noForecast}`;
  }
  const now = !nowSure || read === "no-record" ? null : read;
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
  // (T2103) a pale day after the run may hold a flood: the sentence ends by saying that the app is not sure of what follows
  const end = pale ? [FORECAST_PALE_WORD] : [];
  if (!runs.length) return `${name}: ${[`${lower(now!)} ${bounded ? W.through(last.chip) : W.allWeek}`, ...end].join(", ")}`;
  const line = (...said: readonly string[]) => `${name}: ${[...(now === null ? [] : [`${lower(now)} ${W.now}`]), ...said, ...end].join(", ")}`;
  // 4+ changes (5+ runs counting Now's own): no per-day claim, only the range
  if (runs.length >= 4) {
    const ix = run.map((t) => bandIndex(t.standing!));
    const lo = BAND_SHORT_ORDER[Math.min(...ix)]!, hi = BAND_SHORT_ORDER[Math.max(...ix)]!;
    return line(`${now === null ? W.upAndDown : W.then(W.upAndDown)} ${W.between(lower(lo), lower(hi))}${bounded ? ` ${W.through(last.chip)}` : ""}`);
  }
  const clauses = runs.map((r, i) => {
    const w = lower(r.band);
    if (i < runs.length - 1) return r.from === r.to ? W.on(w, r.from.chip) : W.from(w, r.from.chip);
    if (r.from === r.to && bounded) return W.on(w, r.from.chip);
    return `${W.from(w, r.from.chip)}${bounded ? ` ${W.through(r.to.chip)}` : ""}`;
  });
  return line(...clauses);
}

/** Temperature's foot: its three bands in words (the legend's), and that there is no forecast. No group sentence: the feed has none. */
export function temperatureFootVM(units: Units = "metric"): { readonly title: string; readonly note: string; readonly key: readonly TempLegendRow[] } {
  return { title: FORECAST_ROW_WORDS.tempTitle, note: FORECAST_ROW_WORDS.noForecastFor.temperature, key: TEMP_LEGEND[units] };
}
