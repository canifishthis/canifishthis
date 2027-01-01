/**
 * EXPECTED CHANGE (T52) — the words and the scale for the last horizon, "Change".
 *
 * Owner 2026-10-22: "even if it is a quick spike then drop we want to show this river will have a big change within the
 * CLEVER forecast (it could also use multiple forecasts)". The publisher reads every forecast day of every run for its
 * largest rise and fall over the next ten days (the feeds worker's `change.ts`) and carries, per station, the ratio to
 * today's flow CODED as a percentile-shaped number — Φ(log2(ratio) / scale) — so a section's expected change rides the
 * donor panels like every other horizon (weights, own-gauge lead, reserve, refusals). This file decodes that number and
 * says it; the thresholds are the publisher's (`CHANGE_POLICY`, generated), never typed here a second time.
 *
 * FLOW ONLY. A ratio of stages is not a ratio of water, and the owner's rule is never to mix the two: under Level the
 * Change chip is greyed "Flow only" and a tap moves to Flow (T130, `horizonChips` / `pickHorizon` in @app/ui).
 */
import { CHANGE_POLICY } from "./gauge-policy.generated";
import { confidenceSentence, monthAbbr, nearbyGauges, standing, weekdayAbbr } from "./flow";
import { daysInTen, standingHeadline } from "./standing";
import { normCdf, probit } from "./trust";

export { CHANGE_POLICY };

/** (T2169) The app's own forecast. Not one of the publisher's mix (`CHANGE_POLICY.order`): it is read only where the feed gives it. */
export const OWN_MODEL = "RIFFLE";
/** (T895) A flow forecast model the publisher runs (`CHANGE_POLICY.order`), and the app's own (T2169): each has its own colour token and dash. */
export type ForecastModel = (typeof CHANGE_POLICY.order)[number] | typeof OWN_MODEL;
export const FORECAST_MODELS: readonly ForecastModel[] = [...CHANGE_POLICY.order, OWN_MODEL];
/** (T377, T895; moved from @app/ui chart.ts, T908) each model's own dash, keyed by the model: its trace, its ribbon's edge, its switch. */
export const FORECAST_DASH: Readonly<Record<ForecastModel, string>> = { CLEVER: "7,4", COFFEE: "0.1,4", ELF: "9,3.5,0.1,3.5", RIFFLE: "12,3" };
export const OTHER_MODEL_DASH = "3,3";
export const forecastDash = (model: string): string => (Object.hasOwn(FORECAST_DASH, model) ? FORECAST_DASH[model as ForecastModel] : OTHER_MODEL_DASH);

/* (T377, T398; moved from @app/ui panel/change.ts, T908: the gauge page's script runs it too) */
/**
 * (T377) WHICH MODELS THE CHART DRAWS: `model` the chosen one (null: the freshest run, the default) — its ribbon, its
 * notes — `also` the others drawn beside it, in the order picked, and `on` the forecast switch (`forecastDrawn`).
 */
export interface ModelPick { readonly model: string | null; readonly also: readonly string[]; readonly on: boolean | null }
export const NO_MODEL_PICK: ModelPick = { model: null, also: [], on: null };

/**
 * A TAP ON A MODEL'S LEGEND ENTRY (T377: several at once, each entry a switch). `drawn` is the model the chart draws
 * now (the pick, or the default's freshest run) and `drawing` whether any forecast is. With none drawn the tap draws
 * that one alone; on one not drawn it joins the others (the chosen one pinned, so the default never shifts under it);
 * on one drawn beside the chosen it goes; on the chosen one the next drawn takes its place — the last one off is
 * "Real-time only" (T398's measured line alone).
 */
export function pickModel(p: ModelPick, m: string, drawn: string | null, drawing: boolean): ModelPick {
  if (!drawing) return { model: m, also: [], on: true };
  if (m === drawn) return p.also.length ? { model: p.also[0]!, also: p.also.slice(1), on: true } : { ...p, also: [], on: false };
  if (p.also.includes(m)) return { ...p, also: p.also.filter((x) => x !== m) };
  return { model: drawn ?? p.model, also: [...p.also, m], on: true };
}

/** (T398, T377) "Real-time only": every model off, the measured line alone. */
export const realtimeOnly = (p: ModelPick): ModelPick => ({ ...p, also: [], on: false });

/**
 * (T398) WHETHER THE CHART DRAWS A FORECAST AT ALL. The reader's switch wins: `false` is the measured line alone
 * ("Real-time only", offered on every gauge), `true` is a model drawn. Untouched (`null`), a forecast is drawn unless
 * ELF is the only model running here — ELF is the last resort (T144) and opt-in (owner 2026-11-05, Capilano: "if
 * only elf is available … it should just show real time data"). Runs not yet known (`null`) draw none, so an ELF-only
 * gauge never flashes its forecast before the runs arrive. (T2169) The app's own forecast is opt-in the same way, and the one picked for the
 * days (`picked`) is opted into.
 */
export function forecastDrawn(on: boolean | null, runs: readonly { model: string }[] | null, picked: string | null = null): boolean {
  if (on !== null) return on;
  if (!runs) return false;
  return runs.some((r) => r.model === picked) || !(runs.length > 0 && runs.every((r) => r.model === "ELF" || r.model === OWN_MODEL));
}

/**
 * (T1039) A RUN THE APP OFFERS in a quantity: its series has a finite middle value in that quantity (`level_mid` on a level
 * chart, `mid` on a flow chart). CLEVER publishes flow only, so it is not offered on a level chart; ELF publishes both. Age is
 * not part of it: a run past its working-day line (staleness.ts `byWeekdays`) is still offered, and said to be "likely out of
 * date" where its issue is shown. THE ONE RULE behind the chart's model list (data feed/http.ts `forecastFor`) and the gauge
 * page's facts (workers/feeds card.ts `cardModel`).
 */
export function runOffered(series: { readonly mid?: readonly (number | null)[] | null; readonly level_mid?: readonly (number | null)[] | null } | null | undefined,
                           parameter: "discharge" | "level"): boolean {
  const mid = parameter === "level" ? series?.level_mid : series?.mid;
  return (mid ?? []).some((v) => v !== null && Number.isFinite(v));
}

/** Is a run's model one the publisher names (and so one with a colour and a dash of its own)? */
export const isForecastModel = (m: string): m is ForecastModel => (FORECAST_MODELS as readonly string[]).includes(m);

/**
 * WITHIN THIS FACTOR EITHER WAY IS "LITTLE CHANGE" in words, and the legend's middle bracket. App-side only: the
 * publisher's thresholds say what is BIG (2x, half, a quarter of the record); this says what is not worth a word.
 */
export const STEADY_RATIO = 1.25;

/** The ratio the publisher coded, back out of the donor pathway's 0–1 number. */
export function changeRatio(coded: number): number {
  const p = Math.min(1 - CHANGE_POLICY.codeFloor, Math.max(CHANGE_POLICY.codeFloor, coded));
  return 2 ** (probit(p) * CHANGE_POLICY.scale);
}

/** A ratio as the publisher codes it — the inverse of `changeRatio`, for the scale's stops. */
export function codedChange(ratio: number): number {
  const p = normCdf(Math.log2(ratio) / CHANGE_POLICY.scale);
  return Math.min(1 - CHANGE_POLICY.codeFloor, Math.max(CHANGE_POLICY.codeFloor, p));
}

/**
 * THE SCALE'S STOPS, by the ratio each colour names: a big fall (a quarter, half), steady, a big rise (twice, four
 * times). The map's `standing` mode carries one stop at each (`layers.source.json`, offset into its own domain — see
 * `toRamp` in @app/ui), and a test holds the two equal.
 */
export const CHANGE_STOP_RATIOS: readonly number[] =
  [CHANGE_POLICY.fallRatio ** 2, CHANGE_POLICY.fallRatio, 1, CHANGE_POLICY.riseRatio, CHANGE_POLICY.riseRatio ** 2];

export type ChangeKind = "big-rise" | "rise" | "steady" | "fall" | "big-fall";

export function changeKind(ratio: number): ChangeKind {
  if (ratio >= CHANGE_POLICY.riseRatio) return "big-rise";
  if (ratio >= STEADY_RATIO) return "rise";
  if (ratio <= CHANGE_POLICY.fallRatio) return "big-fall";
  if (ratio <= 1 / STEADY_RATIO) return "fall";
  return "steady";
}

/** Whether a ratio to today is said as a rise ("Rising", "A big rise expected"). */
export const rises = (ratio: number): boolean => ratio >= STEADY_RATIO;

const HEADLINE: Record<ChangeKind, string> = {
  "big-rise": "A big rise expected",
  rise: "Rising",
  steady: "Little change expected",
  fall: "Falling",
  "big-fall": "A big fall expected",
};

/** The headline for a section's expected change. */
export function changeHeadline(ratio: number): string {
  return HEADLINE[changeKind(ratio)];
}

export const round5 = (n: number) => Math.round(n / 5) * 5;

/** "3×" — whole numbers to 20, then fives, and past a hundredfold no figure the model's own bounds would support. */
function times(r: number): string {
  return `${r < 20 ? Math.round(r) : round5(r)}×`;
}

/**
 * (T1956, Dawson 2026-12-25, isbug-r61-night-1) A forecast kept since an earlier day compares with THAT day, never with today: "on 25 Dec".
 * Null while it is today's own, and where the day is not known. Days as "YYYY-MM-DD".
 */
export function comparedDay(from: string | null | undefined, today?: string): string | null {
  if (!from || from === today) return null;
  const [, m, d] = from.split("-").map(Number) as [number, number, number];
  return `on ${d} ${monthAbbr(m - 1)}`;
}

/**
 * A ratio to today's flow, in words: "about 3× today's flow", "about 40% more than today's flow", "about 60% of
 * today's flow", "about today's flow". `than` (`comparedDay`): of an older forecast, "about 60% of the flow on 25 Dec".
 */
export function ratioWords(r: number, than: string | null = null): string {
  const flow = than ? `the flow ${than}` : "today's flow";
  if (r >= 100) return `more than 100 times ${flow}`;
  if (r >= CHANGE_POLICY.riseRatio) return `about ${times(r)} ${flow}`;
  if (r >= STEADY_RATIO) return `about ${round5((r - 1) * 100)}% more than ${flow}`;
  if (r > 1 / STEADY_RATIO) return `about ${flow}`;
  if (r < 0.025) return `almost none of ${flow}`;   // (T1684) a forecast of no water said "about 5%"
  return `about ${round5(r * 100)}% of ${flow}`;
}

/** "0.6×", "1.3×", "3×" — the short form, for a range. */
export function ratioShort(r: number): string {
  if (r >= 100) return "100×+";
  if (r < 0.05) return "under 0.1×";
  return r >= 2 ? `${Math.round(r)}×` : `${(Math.round(r * 10) / 10).toFixed(1)}×`;
}

/**
 * A gauge dot's label under Change (T126: the dots follow the horizon): the station's own ratio to today's flow, short —
 * "3× today", "0.5× today", "1.0× today". The colour already says rising or falling; the label says how much, in the
 * same short form the panel's ranges use. Pass the station's own `ratio` (the index row's `change.ratio`): the coded
 * number the colour rides is clamped (`codeFloor`), so decoded it tops out near 36×. `than` (`comparedDay`): "0.3× 25 Dec".
 */
export function changeDotLabel(ratio: number, lowWater = false, than: string | null = null): string {
  return `${ratioShort(ratio)} ${than ? than.replace("on ", "") : "today"}${lowWater ? ` · ${CHANGE_LOW_WATER_MARK}` : ""}`;
}

/**
 * THE LOW-WATER CAVEAT ON THE MAP (T157; T144 left it on the panel only): a gauge whose change is ELF's alone colours the
 * Change map like any other, so its dot carries this mark and the legend under Change says what it means.
 */
export const CHANGE_LOW_WATER_MARK = "low-water model";


export const isoDayNumber = (iso: string): number => {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d) / 86_400_000;
};

/**
 * A forecast day as a reader names it from `today` (both "YYYY-MM-DD", calendar days, never instants): "today",
 * "tomorrow", "Sat" within the week, "Sat 31 Oct" a week or more out (a weekday alone would be last week's or next).
 */
export function changeDay(iso: string, today: string): string {
  const n = isoDayNumber(iso) - isoDayNumber(today);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  const [, m, d] = iso.split("-").map(Number) as [number, number, number];
  const wd = weekdayAbbr(new Date(isoDayNumber(iso) * 86_400_000).getUTCDay());
  return n > 1 && n < 7 ? wd : `${wd} ${d} ${monthAbbr(m - 1)}`;
}

const on = (iso: string, today: string) => {
  const w = changeDay(iso, today);
  return w === "today" || w === "tomorrow" ? w : `on ${w}`;
};
const by = (iso: string, today: string) => `by ${changeDay(iso, today)}`;

/** One end of a run's change, as the feed's station file carries it (`forecasts[model].change.peak` / `.trough`). */
export interface ChangeEnd {
  day: string;
  ratio: number;
  /** The model's own flow that day (m³/s), its highest for a peak, its lowest for a trough. */
  value: number;
  /** The day's percentile for the date (the model's flow rescaled to the gauge), where the station has a record. */
  percentile?: number;
  /** That percentile less today's, where both are known. */
  points?: number;
  /** The first day back within half of the move — a spike's end; null for a step. */
  back: string | null;
  /**
   * A station's combined change only (T144 review): the last day the models that made this end all speak — COFFEE's
   * fifth — when it is not back by then. Past it the line is the other model alone, so a drop there is a voice leaving,
   * not the river coming back; the words say the move is still on where that model stops.
   */
  until?: string;
  /** (T2113) `true` only: this end is on the forecast's last day, and by that day's end the water has turned: it is not "still falling" (or rising). */
  turned?: true;
}

/** A run's expected change (`forecasts[model].change`). */
export interface RunChange {
  dir: "rise" | "fall" | "both" | "steady";
  /** The model's own flow now (m³/s): every ratio is against this, never against the gauge. */
  base: number;
  peak: ChangeEnd;
  trough: ChangeEnd;
  /** `[day, lowest, highest]` per forecast day, in the model's own m³/s. */
  days: readonly (readonly [string, number, number])[];
}

/**
 * THE STATION'S CHANGE (T144, the feed's station-file `change`): which models make it is decided by the publisher
 * (`changeSource` in the feeds worker's change.ts) where the runs live — CLEVER and COFFEE combined day by day where
 * both reach (equal weights, the geometric mean of their ratios), else the one that does, else ELF marked `lowWater`.
 * Its days are ratios to today (`base` 1). This file only words it.
 */
export interface SourceChange extends RunChange {
  models: readonly string[];
  /** Only the low-water model (ELF) spoke: the words carry `CHANGE_LOW_WATER`. */
  lowWater: boolean;
  /** (T1841) `true` only: a model behind it stands far from the gauge's reading now, so the words say the app is not sure (`FORECAST_FAR`). */
  far?: true;
  /** (T1866) `true` only: the two flood forecasts speak against each other on the day it is told by (`FORECAST_APART`). */
  apart?: true;
  /** Each model's last day in the window: COFFEE runs five days, CLEVER ten. */
  reach: Readonly<Record<string, string>>;
}

/** Who the station's change is from, as its line opens: "CLEVER and COFFEE together", "CLEVER", "ELF". */
export function changeSourceName(models: readonly string[]): string {
  return models.length > 1 ? `${models.slice(0, -1).join(", ")} and ${models[models.length - 1]} together`
    : models[0] ?? "";
}

/** The station's change as the Change block's first line: "CLEVER and COFFEE together: rises to about 160× …". */
export function changeSourceLine(c: SourceChange, today: string, named = true, than: string | null = null): string {
  const stops = (day: string) => c.models.filter((m) => c.reach[m] === day).join(" and ");
  return changeLine(named ? changeSourceName(c.models) : null, c, today, stops, than);
}

/**
 * THE LOW-WATER CAVEAT (owner 2026-10-23: "maybe have a warning for it being a low water forecast"). ELF is an empirical
 * recession extrapolation with no weather in it (BC River Forecast Centre, ELF technical reference 2023: forecasts of a
 * rise "are not recommended … because the model has no meteorological data input"), so it is said whenever ELF alone
 * makes a station's change.
 */
export const CHANGE_LOW_WATER = "ELF cannot predict a rise. ELF is a low-water model. ELF only continues the river's "
  + "recent fall. ELF does not use rain or snow melt.";

/** (T1903, owner 2026-12-24) In its place where ELF alone gives a rise: "ELF cannot predict a rise" stood under "Rising". */
const LOW_WATER_RISE = "ELF does not know about rain or snow melt, so the app is not sure of this rise.";
export const CHANGE_LOW_WATER_RISE = `This forecast comes from ELF alone. ${LOW_WATER_RISE}`;

/** The low-water caveat for a change of ELF's own, by the ratio it is told by. */
export const lowWaterCaveat = (ratio: number): string => (rises(ratio) ? CHANGE_LOW_WATER_RISE : CHANGE_LOW_WATER);

/** The same for a gauge's whole change: a rise that is told (`saidDir`), never one the page leaves out. */
export const lowWaterCaveatOf = (c: RunChange): string => lowWaterCaveat(/rise|both/.test(saidDir(c)) ? c.peak.ratio : c.trough.ratio);

const FORECAST_UNSURE = "The app is not sure of this forecast.";
/**
 * (T1841) A forecast that starts far from the gauge's reading (owner 2026-12-23 "mark", 2026-12-03 "Mark low-confidence (Recommended)"): said of a
 * gauge's own change, and of a spot's forecast where such gauges make half of it or more. In place of "The app is fairly sure", never beside it.
 */
export const FORECAST_FAR = forecastFar("today's reading");
/** (T1956) `than` (`comparedDay`): a forecast of an earlier day started far from that day's reading, not today's */
function forecastFar(reading: string): string { return `${FORECAST_UNSURE} It starts far from ${reading}.`; }

/** (T1866, owner 2026-12-24) The same where the two flood forecasts of the day speak against each other: the app said "fairly sure" there. */
export const FORECAST_APART = FORECAST_UNSURE;

/** The one line on how far a forecast may be trusted, from the two marks; null: neither. */
export const forecastDoubt = (m: { readonly far?: boolean; readonly apart?: boolean }, than: string | null = null): string | null =>
  m.far ? (than ? forecastFar(`the reading ${than}`) : FORECAST_FAR) : m.apart ? FORECAST_APART : null;

/** (T2118) The shared picture of a gauge, whose one line has no room for the doubt: "not sure" where the app doubts the forecast (`forecastDoubt`)
 *  or a rise is ELF's alone (it cannot predict one), else `changeShort`. */
export const changeShortSure = (c: SourceChange, today: string): string =>
  forecastDoubt(c) || (c.lowWater && /rise|both/.test(saidDir(c))) ? "not sure" : changeShort(c, today);

/**
 * THE SECTION'S LOW-WATER CAVEAT (T157; T144 said it only on the charted gauge's Change block): the gauges whose change
 * is ELF's alone among those COUNTED in this spot's answer, named, then `CHANGE_LOW_WATER`. "This change" when every
 * counted gauge is one, "Part of this change" otherwise. `rise` (T1903): this spot's answer is a rise. Null when none is.
 */
export function changeLowWaterNote(stations: readonly string[], all: boolean, rise = false): string | null {
  if (!stations.length) return null;
  if (rise && all) return CHANGE_LOW_WATER_RISE;
  const who = stations.length === 1 ? stations[0]!
    : `${stations.slice(0, -1).join(", ")} and ${stations[stations.length - 1]}`;
  // (T1903) other gauges hold up the rise too: what ELF does not know is said, not that ELF cannot see a rise
  if (rise) return `Part of this forecast comes from ELF alone (${who}). ELF does not know about rain or snow melt.`;
  return `${all ? "This change" : "Part of this change"} comes from ELF alone (${who}). ${CHANGE_LOW_WATER}`;
}

/**
 * Where a combined change becomes one model's alone: "COFFEE runs to Mon; after that, CLEVER alone." Null when every
 * model reaches the same last day, or one model speaks.
 */
export function changeReachNote(c: SourceChange, today: string): string | null {
  if (c.models.length < 2) return null;
  const ends = c.models.map((m) => ({ m, day: c.reach[m] })).filter((e): e is { m: string; day: string } => !!e.day);
  const last = Math.max(...ends.map((e) => isoDayNumber(e.day)));
  const short = ends.filter((e) => isoDayNumber(e.day) < last);
  if (!short.length) return null;
  const rest = ends.filter((e) => isoDayNumber(e.day) === last).map((e) => e.m);
  return `${short.map((e) => `${e.m} runs to ${changeDay(e.day, today)}`).join("; ")}; after that, `
    + `${rest.join(" and ")} alone.`;
}

/**
 * WHERE THE END SITS AGAINST NORMAL, whenever the station has a record: "(52nd percentile, about normal for the time of
 * year)". (T367, owner 2026-11-04: "what does it rise to percentile wise? like relative to normal") It was said only on a
 * big move; a 4× rise that lands at normal is worth knowing too.
 */
function forTheDate(e: ChangeEnd): string {
  if (e.percentile === undefined) return "";
  return ` (${daysInTen(e.percentile)}, ${standingHeadline(standing(e.percentile)).toLowerCase()})`;
}

/**
 * STILL MOVING WHERE THE FORECAST STOPS (T52 review): an extreme on the last day the run was read for is no step — the
 * forecast ends while it is still rising (or falling), so whether it holds is not something it says. The publisher calls
 * this shape `open`; here it is read off the run's own days.
 */
const LAST_SHOWN = { rise: "still rising on the last day shown", fall: "still falling on the last day shown" } as const;

/** Who stops on a day (`SourceChange.reach`), for an end that is still on where they do: "COFFEE". */
type Stops = (day: string) => string;

/** "still up when COFFEE's forecast ends" — an end not back by the day a joined model stops (`ChangeEnd.until`). */
const stillOn = (rise: boolean, until: string, stops: Stops) =>
  `still ${rise ? "up" : "down"} when ${stops(until)}'s forecast ends`;

function riseWords(e: ChangeEnd, today: string, last: string | undefined, tail = true, stops?: Stops, than: string | null = null): string {
  if (e.back) return `rises to ${ratioWords(e.ratio, than)} ${on(e.day, today)}${forTheDate(e)}, back down ${by(e.back, today)}`;
  const head = `rises to ${ratioWords(e.ratio, than)} ${by(e.day, today)}${forTheDate(e)}`;
  if (!tail) return head;
  if (e.until && stops) return `${head}, ${stillOn(true, e.until, stops)}`;
  if (e.turned) return head;
  return e.day === last ? `${head}, ${LAST_SHOWN.rise}` : `${head} and stays up`;
}

function fallWords(e: ChangeEnd, today: string, last: string | undefined, tail = true, stops?: Stops, than: string | null = null): string {
  if (e.back) return `falls to ${ratioWords(e.ratio, than)} ${on(e.day, today)}${forTheDate(e)}, back up ${by(e.back, today)}`;
  const head = `falls to ${ratioWords(e.ratio, than)} ${by(e.day, today)}${forTheDate(e)}`;
  if (tail && e.until && stops) return `${head}, ${stillOn(false, e.until, stops)}`;
  return tail && e.day === last && !e.turned ? `${head}, ${LAST_SHOWN.fall}` : head;
}

/**
 * (T1824) WHICH WAY A CHANGE IS SAID TO GO. The publisher calls a run `steady` until it moves by its own, wider limits; the page's headline
 * ("Rising", `changeKind`) starts sooner. So a steady run whose end farthest from today is past the headline's limit is said by that end:
 * one page said "Rising", and under it, of the same gauge, "Little change expected."
 */
export function saidDir(c: RunChange): RunChange["dir"] {
  if (c.dir !== "steady") return c.dir;
  const up = Math.log(c.peak.ratio) >= -Math.log(c.trough.ratio), kind = changeKind(up ? c.peak.ratio : c.trough.ratio);
  return kind === "steady" ? "steady" : up ? "rise" : "fall";
}

/**
 * ONE MODEL'S EXPECTED CHANGE, as the panel says it, the model named first:
 *   "CLEVER: rises to about 23× today's flow on Mon (very high for the time of year), back down by Tue."
 *   "ELF: falls to about 60% of today's flow by Sun 1 Nov (low for the time of year)."
 *   "COFFEE: little change expected."
 * `today` is the reader's calendar day ("YYYY-MM-DD"); the run's days are the Centre's (Pacific).
 */
export function changeLine(model: string | null, c: RunChange, today: string, stops?: Stops, than: string | null = null): string {
  const dir = saidDir(c);
  const last = c.days.length ? c.days[c.days.length - 1]![0] : undefined;
  const said = dir === "rise" ? riseWords(c.peak, today, last, true, stops, than)
    : dir === "fall" ? fallWords(c.trough, today, last, true, stops, than)
    : dir === "both"
      ? (isoDayNumber(c.peak.day) <= isoDayNumber(c.trough.day)
        ? `${riseWords({ ...c.peak, back: null }, today, last, false, undefined, than)}, then ${fallWords(c.trough, today, last, true, stops, than)}`
        : `${fallWords({ ...c.trough, back: null }, today, last, false, undefined, than)}, then ${riseWords(c.peak, today, last, true, stops, than)}`)
      : "little change expected";
  // (T367) unnamed: the station's own line, the models behind it said once in the note under it (`changeModelsNote`)
  return model === null ? `${said[0]!.toUpperCase()}${said.slice(1)}.` : `${model}: ${said}.`;
}

/** (T367) One model's change in a few words for the note: "rises to 4× (Tue)", "falls to 0.6× (Sun 1 Nov)", "rises then falls", "falls, then rises to 9× (Tue)", "little change". */
export function changeShort(c: RunChange, today: string): string {
  const dir = saidDir(c);
  if (dir === "steady") return "little change";
  const end = dir === "fall" ? c.trough : c.peak;
  const to = `${ratioShort(end.ratio)} (${changeDay(end.day, today)})`;
  // (T1865) which comes first, as `changeLine` says it: a creek that drops and then floods never "rises then falls"
  if (dir === "both") return isoDayNumber(c.peak.day) <= isoDayNumber(c.trough.day) ? "rises then falls" : `falls, then rises to ${to}`;
  return `${dir === "rise" ? "rises to" : "falls to"} ${to}`;
}

/**
 * (T367, owner 2026-11-04: the model lines "could be simplified as a note") THE MODELS BEHIND A STATION'S CHANGE, in one
 * quiet line under it: "Models: CLEVER rises to 4× (Tue) · COFFEE little change". Null with fewer than two.
 */
export function changeModelsNote(parts: readonly { model: string; change: RunChange }[], today: string): string | null {
  if (parts.length < 2) return null;
  return `Models: ${parts.map((p) => `${p.model} ${changeShort(p.change, today)}`).join(" · ")}`;
}

/**
 * The section's expected change, in one sentence after the headline (`estimateSentence` under Change). `ends` (T380,
 * owner 2026-11-04): the section's percentile today and at the extreme, when both answer — "At its highest, from
 * less water than on 9 of 10 days today to about more water than on 9 of 10 days (about 3× today's flow) — …". Today's is a reading, the extreme's a forecast
 * ("about"); each for its own date, so a rise can end at a lower percentile in a season that climbs faster.
 */
export function changeSentence(ratio: number, plusMinus: number, donors: number,
                               ends?: { from: number; to: number }, far = false): string {
  const what = changeKind(ratio) === "steady"
    ? "Staying near today's flow"
    : ends && daysInTen(ends.from) === daysInTen(ends.to)
      // (T1851, owner 2026-12-24) the same words at both ends are said once
      ? `At its ${ratio >= 1 ? "highest" : "lowest"}, ${ratioWords(ratio)}, and still ${daysInTen(ends.to)}`
    : ends
      ? `At its ${ratio >= 1 ? "highest" : "lowest"}, from ${daysInTen(ends.from)} today to about `
        + `${daysInTen(ends.to)} (${ratioWords(ratio)})`
      : `At its ${ratio >= 1 ? "highest" : "lowest"}, ${ratioWords(ratio)}`;
  return `${what}. ${far ? "" : `${confidenceSentence(plusMinus, "forecast")} `}The forecast comes from ${nearbyGauges(donors)}.`;
}

/** What one donor expects, for its row (`donorReads` under Change). */
export function changeReads(ratio: number, than: string | null = null): string {
  return changeKind(ratio) === "steady" ? "Expects little change."
    : `Expects ${ratioWords(ratio, than)} at its ${ratio >= 1 ? "highest" : "lowest"}.`;
}

/** "Between 2× and 9× today's flow over the next 10 days" — the estimate's interval, decoded. */
export function changeRange(lo: number, hi: number): string {
  const a = ratioShort(changeRatio(lo)), b = ratioShort(changeRatio(hi));
  const span = a === b ? `About ${a}` : `Between ${a} and ${b}`;
  return `${span} today's flow over the next ${CHANGE_POLICY.days} days`;
}

/** The marked day under a model's line: its peak, or its lowest day when the run falls. */
export const CHANGE_MARK = { peak: "Peak", low: "Lowest" } as const;

/**
 * The words of a run's day line (`changeSpark` in @app/ui): the marked day ("Peak Mon", "Lowest Sun 1 Nov") and the
 * line's screen-reader name. `fall`: the line is each day's lowest and the mark the trough.
 */
export function changeSparkWords(fall: boolean, markDay: string, first: string, last: string,
                                 today: string, than: string | null = null): { mark: string; label: string } {
  return {
    mark: `${fall ? CHANGE_MARK.low : CHANGE_MARK.peak} ${changeDay(markDay, today)}`,
    label: `Each day's ${fall ? "lowest" : "highest"} forecast flow compared with ${than ? `the flow ${than}` : "today's"}, from ${changeDay(first, today)} `
      + `to ${changeDay(last, today)}`,
  };
}

const LEGEND_TITLE = `Expected change, next ${CHANGE_POLICY.days} days`;

/**
 * WHERE THE CHANGE COMES FROM ELF (T157): the low-water model's alone at some gauges (T144: no flood model reaches
 * them), which carries the river's recent fall forward and knows no rain. Said under the Change legend,
 * the meaning of the dots' `CHANGE_LOW_WATER_MARK`.
 */
const LEGEND_LOW_WATER = `"${CHANGE_LOW_WATER_MARK}": only ELF made this forecast. `
  + "ELF does not know about rain or snow melt, so the app is not sure of a rise.";

/** The Change legend's words; its middle bracket is "little change" (`STEADY_RATIO` either way). */
export const CHANGE_LEGEND = {
  title: LEGEND_TITLE,
  /** the bar's screen-reader name */
  describe: `${LEGEND_TITLE}: colours from falling to rising; steady is little change`,
  low: "Falling",
  mid: "Steady",
  high: "Rising",
  steady: [codedChange(1 / STEADY_RATIO), codedChange(STEADY_RATIO)] as const,
  lowWater: LEGEND_LOW_WATER,
} as const;

/** Where a gauge mark sits on the Change legend, for a screen reader: "near 3× today's flow". */
export function changeMarkWords(at: number): string {
  return `near ${ratioShort(changeRatio(at))} today's flow`;
}

/**
 * THE CAVEAT the owner's own words imply (a spike, "then drop"): each gauge is read for its own largest move, so the
 * gauges behind a spot may peak on different days. Said once, under the answer.
 */
const explainer = (span: string, day = "today") => `For each gauge, the app finds the biggest rise or fall in ${span}. `
  + `The app compares each day with that gauge's forecast for ${day}. The number for this spot combines the gauges, `
  + "like every estimate here. The gauges may peak on different days.";
/** `short`: the forecasts stop before the ten days (T1903). `than` (T1956): the day an older forecast compares with. */
export const changeExplainer = (short: boolean, than: string | null = null): string =>
  explainer(short || than ? "its forecast" : `the next ${CHANGE_POLICY.days} days`, than ? than.replace("on ", "") : undefined);
export const CHANGE_EXPLAINER = changeExplainer(false);
/** (T1903) the same where the forecasts stop before those days */
export const CHANGE_EXPLAINER_SHORT = changeExplainer(true);
