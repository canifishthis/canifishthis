/**
 * "LIKE YOUR VISIT?" (T51, owner 2026-10-22): how alike each of the coming days looks to the day a spot was fished, as
 * a percentage — "when you view a spot … compare how it was at that time to the next 5 days … a percentage score of
 * similarity to when the spot was gone to."
 *
 * PURE, AND THE ONE PLACE THE FORMULA AND ITS WORDS LIVE. The app computes it from the spot's frozen record and the
 * live feed and forecast (no regulation logic is involved); `@app/data/spots` gathers the inputs, `@app/ui` arranges
 * them, the strip draws what this returns.
 *
 * THE SCORE. A weighted mean of per-factor likenesses over the factors known on BOTH days:
 *
 *   likeness(factor) = max(0, 1 − |then − that day| / SPAN[factor])         (1 = the same, 0 = a span or more apart)
 *   score            = Σ WEIGHT·likeness / Σ WEIGHT, over the factors with both values; shown as a whole per cent
 *
 * so an identical day is 100 %, and one factor moving alone lowers the score by exactly its weight's share of how far
 * it moved (flow 25 percentile points apart alone: 1 − 0.45 × 0.5 = 77.5 → 78 %). A factor unknown on either side is
 * left out and the rest re-normalise — and the day SAYS which were left out; it is never filled with a guess.
 *
 * FLOW WEIGHS MOST (the owner cares about flow) and is FLOW ONLY: the gauge's DISCHARGE percentile for the date, never
 * a level (decisions.md, "Gauges and flow"). A visit with no flow is scored on the weather alone, said as that
 * ("No flow then to compare"); a coming day no forecast reaches the same ("No flow forecast for this day").
 *
 * EVERY COMING DAY'S FLOW IS A FORECAST DAY (T171): the feed ranks each of the next ten days (`aheadDays`), the model
 * per day by the publisher's one rule (the first flood model, else ELF). A day ELF made is scored like any other and
 * SAYS so — the factor names the model and the day carries the low-water caveat (`CHANGE_LOW_WATER`, T144).
 */
import { daysShort } from "./standing";
import { bcNow } from "./clock";
import { shiftDay, spotDay, spotIsoDay, wallIso } from "./day";
import { agoWords } from "./freshness";
import { CHANGE_LOW_WATER, CHANGE_LOW_WATER_MARK, forecastDoubt } from "./change";
import { weatherFigure } from "./weatherFigure";
import { rainText, windText, type Units } from "./units";

/** The factors, in the order a day's working lists them. */
export type LikeFactorKey = "flow" | "rain" | "cloud" | "pressure" | "temp" | "wind";
export const LIKE_FACTORS: readonly LikeFactorKey[] = ["flow", "rain", "cloud", "pressure", "temp", "wind"];

/**
 * Each factor's weight; they sum to 1. THREE TIERS (owner 2026-10-29): the river's flow and the rain in the days before
 * count most and equally (0.25 each), then cloud cover and pressure (0.15 each), then the air's temperature and the
 * wind (0.10 each).
 */
export const LIKE_WEIGHTS: Readonly<Record<LikeFactorKey, number>> =
  { flow: 0.25, rain: 0.25, cloud: 0.15, pressure: 0.15, temp: 0.1, wind: 0.1 };

/**
 * How far apart a factor must be to count as not alike at all (likeness 0), in its own unit. Linear in between.
 *   flow   0.5   half the record apart (the 20th percentile against the 70th)
 *   temp   12    °C, the air at the visit's hour
 *   rain   15    mm, the rain over the LIKE_RAIN_DAYS days before
 *   wind   25    km/h, at the visit's hour
 *   cloud  100   % cover, at the visit's hour (clear against overcast)
 *   pressure 20  hPa, at the visit's hour
 */
export const LIKE_SPANS: Readonly<Record<LikeFactorKey, number>> =
  { flow: 0.5, temp: 12, rain: 15, wind: 25, cloud: 100, pressure: 20 };

/** The one-word read: at or above `verySimilar` (a fraction of 1), at or above `similar`, else different. */
export const LIKE_READS = { verySimilar: 0.85, similar: 0.65 } as const;

/** How many coming days the strip shows: today and the next four. */
export const LIKE_DAYS = 5;

/** The rain factor's window: the days before (the visit's own lead-up, or the coming day's). */
export const LIKE_RAIN_DAYS = 3;

/** One day's conditions, every value nullable. The weather values are at the visit's own hour of day. */
export interface LikeConditions {
  /** The gauge's DISCHARGE percentile for the date, 0–1. Never a level. */
  flow: number | null;
  /** A coming day's: the model that forecast `flow` (T171), and whether it is the low-water model (ELF, T144). */
  flowModel?: string | null;
  flowLowWater?: boolean;
  /** (T2117) and whether the feed marks it as starting far from the gauge's reading (`far`) */
  flowFar?: boolean;
  /** or the two flood forecasts of the day as standing apart (`apart`) */
  flowApart?: boolean;
  tempC: number | null;
  /** Rain over the LIKE_RAIN_DAYS days before, mm. */
  rainMm: number | null;
  windKph: number | null;
  cloudPct: number | null;
  /** hPa, mean sea level, at the visit's hour. */
  pressureHpa?: number | null;
}

export type LikeRead = "very similar" | "similar" | "different";

export interface LikeFactor {
  key: LikeFactorKey;
  /** 0–1, or null when it was left out. */
  likeness: number | null;
  /** Its share of this day's score (its weight re-normalised over the factors scored), 0–1; 0 when left out. */
  share: number;
  /** The factor said whole: both values, how far apart, how alike, its share — or why it was left out. */
  line: string;
  /** (T284) The plain reason, short: "Air temperature: 4° cooler" / "Flow: the same"; null when it was left out. */
  plain: string | null;
}

export interface LikeDay {
  /** The LOCAL day, "2026-10-24". */
  date: string;
  /** 0–100, whole; null when no factor could be compared. */
  score: number | null;
  read: LikeRead | null;
  /** "weather" when flow could not be compared and the score is the weather's alone. */
  basis: "all" | "weather" | null;
  /** (T1989) this day has a flow to compare with: false on a day no river forecast reaches. */
  flowAhead: boolean;
  /** Why flow is not in it, when it is not ("No flow then to compare."), else null. */
  note: string | null;
  /** The low-water caveat when the day's flow is ELF's forecast (T171; `CHANGE_LOW_WATER`), else null. */
  caveat: string | null;
  /** (T2117) The day's flow is a forecast the app is not sure of, in the river page's own sentence (`forecastDoubt`); absent: no such doubt. */
  unsure?: string;
  factors: LikeFactor[];
}

const pct = (f: number) => `${Math.round(f * 100)}%`;

/** A factor's likeness: 1 identical, 0 a span or more apart. Exported so the arithmetic is pinned alone. */
export function likeness(key: LikeFactorKey, then: number, that: number): number {
  return Math.max(0, 1 - Math.abs(then - that) / LIKE_SPANS[key]);
}

export function likeRead(score01: number): LikeRead {
  return score01 >= LIKE_READS.verySimilar ? "very similar"
    : score01 >= LIKE_READS.similar ? "similar" : "different";
}

const READS: Readonly<Record<LikeRead, string>> =
  { "very similar": "Very similar", similar: "Similar", different: "Different" };
const LABELS: Readonly<Record<LikeFactorKey, string>> =
  { flow: "Flow", temp: "Air temperature", rain: "Rain in the 3 days before", wind: "Wind", cloud: "Cloud",
    pressure: "Pressure" };

export const LIKE_WORDS = {
  heading: "Days like your visit",
  intro: "This shows how similar each of the next 5 days is to the day you were here. River flow and rain in the "
    + "3 days before count most. Cloud and air pressure count next. Air temperature and wind count least.",
  /** The mark on the day that looks most like the visit (T284). */
  best: "Closest to your visit",
  visit: "Your visit",
  today: "Today",
  tomorrow: "Tomorrow",
  noFlowThen: "No flow to compare. The score uses weather only.",
  noFlowAhead: "No flow forecast for this day. The score uses weather only.",
  noScore: "Nothing to compare for this day.",
  /** (T819 item 9) a day's one line when no factor differs: every scored factor the same as at the visit */
  allSame: "Much the same as your visit",
  nothingThen: "This visit has no flow or weather saved. The app cannot compare this visit with the next days.",
  /** (T1317 E) a spot with no visit: nothing to compare the coming days with, and what would give it something */
  noVisit: "No visit is saved here yet. The app cannot compare the next days. Add a visit and rate it.",
  never: "The app has not loaded the forecast yet. The app loads the forecast when you are online.",
  weatherOnly: "weather only",
  /** The cell's mark on a day whose flow the low-water model forecast (T171). */
  lowWater: CHANGE_LOW_WATER_MARK,
  dash: "—",
  /** (T1989, owner 2026-12-25) which way flow and cloud differ, in plain words: never "points", which read as a per cent of the water */
  /** (T1989, owner q-words-133) flow is a rank among that date's years, never an amount: the words say "for the time of year" */
  moreWater: "More water for the time of year than on your visit",
  lessWater: "Less water for the time of year than on your visit",
  moreCloud: "More cloud than on your visit",
  lessCloud: "Less cloud than on your visit",
  reads: READS,
  labels: LABELS,
} as const;

/** One value in its unit: "less than 6 of 10 days", "14°C", "2.5 mm", "8 km/h", "40%". */
function said(key: LikeFactorKey, v: number, u: Units): string {
  switch (key) {
    case "flow": return daysShort(v);
    case "temp": case "rain": case "wind": case "cloud": case "pressure": return weatherFigure(key, v, u);
  }
}

/** How far apart, in words that say which way: "More water for the time of year than on your visit", "5° cooler", "the same". */
function apart(key: LikeFactorKey, then: number, that: number, u: Units): string {
  const d = that - then;
  const n = (v: number) => Math.abs(v);
  switch (key) {
    case "flow": {
      const pts = Math.round(n(d) * 100);
      return pts === 0 ? "the same" : d > 0 ? LIKE_WORDS.moreWater : LIKE_WORDS.lessWater;
    }
    case "temp": {
      const deg = Math.round(n(d) * (u === "imperial" ? 9 / 5 : 1));   // a difference: °F are 9/5 of °C, no offset
      return deg === 0 ? "the same" : `${deg}° ${d > 0 ? "warmer" : "cooler"}`;
    }
    case "rain": {
      const r = rainText(n(d), u);
      return /^0(\.0+)? /.test(r) ? "the same" : `${r} ${d > 0 ? "wetter" : "drier"}`;
    }
    case "wind": {
      const k = windText(n(d), u);
      return /^0 /.test(k) ? "the same" : `${k} ${d > 0 ? "windier" : "calmer"}`;
    }
    case "pressure": {
      const h = Math.round(n(d));
      return h === 0 ? "the same" : `${h} hPa ${d > 0 ? "higher" : "lower"}`;
    }
    case "cloud": {
      const c = Math.round(n(d));
      return c === 0 ? "the same" : d > 0 ? LIKE_WORDS.moreCloud : LIKE_WORDS.lessCloud;
    }
  }
}

/**
 * One day against the visit. `today` says the day's flow is the gauge's reading NOW rather than a forecast; `hour` is
 * the visit's hour of day, "09:00", which the weather values are at.
 */
export function likeDay(then: LikeConditions, that: LikeConditions & { date: string },
                        o: { today?: boolean; hour?: string; /** (T1458) the weather's words in °F, in, mph */ units?: Units } = {}): LikeDay {
  const u = o.units ?? "metric";
  const val = (c: LikeConditions, k: LikeFactorKey): number | null =>
    k === "flow" ? c.flow : k === "temp" ? c.tempC : k === "rain" ? c.rainMm : k === "wind" ? c.windKph
    : k === "pressure" ? c.pressureHpa ?? null : c.cloudPct;
  const known = LIKE_FACTORS.filter((k) => val(then, k) !== null && val(that, k) !== null);
  const total = known.reduce((s, k) => s + LIKE_WEIGHTS[k], 0);
  const at = o.hour ? ` at ${o.hour}` : "";
  const factors: LikeFactor[] = LIKE_FACTORS.map((k) => {
    const a = val(then, k), b = val(that, k);
    const label = LIKE_WORDS.labels[k];
    if (a === null || b === null) {
      const why = a === null
        ? (k === "flow" ? "no flow then to compare" : "not recorded at the visit")
        : (k === "flow" ? "no flow forecast for this day" : "no forecast for this day");
      return { key: k, likeness: null, share: 0, line: `${label}: ${why}. Not scored.`, plain: null };
    }
    const l = likeness(k, a, b);
    const share = LIKE_WEIGHTS[k] / total;
    // a low-water day names its model: "5th percentile forecast by ELF" (T171)
    const flowWhen = o.today ? "now" : that.flowLowWater ? `forecast by ${that.flowModel ?? "a low-water model"}` : "forecast";
    const when = k === "flow" ? flowWhen : k === "rain" ? "forecast" : `forecast${at}`;
    return { key: k, likeness: l, share, plain: `${label}: ${apart(k, a, b, u)}`,
             line: `${label}: ${said(k, a, u)} then, ${said(k, b, u)} ${when}. ${cap(apart(k, a, b, u))}: ${pct(l)} similar, `
               + `${pct(share)} of the score.` };
  });
  if (!known.length)
    return { date: that.date, score: null, read: null, basis: null, flowAhead: that.flow !== null, note: LIKE_WORDS.noScore, caveat: null, factors };
  const s01 = factors.reduce((s, f) => s + (f.likeness ?? 0) * f.share, 0);
  const flowIn = known.includes("flow");
  const doubt = flowIn && !o.today ? forecastDoubt({ far: that.flowFar, apart: that.flowApart }) : null;
  return {
    date: that.date, score: Math.round(s01 * 100), read: likeRead(s01),
    basis: flowIn ? "all" : "weather", flowAhead: that.flow !== null,
    note: flowIn ? null : then.flow === null ? LIKE_WORDS.noFlowThen : LIKE_WORDS.noFlowAhead,
    caveat: flowIn && !o.today && that.flowLowWater ? CHANGE_LOW_WATER : null,
    ...(doubt ? { unsure: doubt } : {}),
    factors,
  };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * (T819 item 9) A COMING DAY IN ONE LINE: the single biggest difference from the visit — the scored factor that costs
 * the day most of its score ((1 − likeness) × its share), said plainly ("Flow: Less water for the time of year than on your visit"); `allSame` when nothing
 * scored differs; null when nothing was scored. The full reasons stay behind the row's tap.
 */
export function likeBiggest(factors: readonly LikeFactor[]): string | null {
  const scored = factors.filter((f) => f.likeness !== null && f.plain !== null);
  if (!scored.length) return null;
  const cost = (f: LikeFactor) => (1 - f.likeness!) * f.share;
  const top = scored.reduce((a, b) => (cost(b) > cost(a) ? b : a));
  return cost(top) > 0 ? top.plain : LIKE_WORDS.allSame;
}

/** True when the visit holds nothing at all to compare with. */
export function likeNothingThen(then: LikeConditions): boolean {
  return LIKE_FACTORS.every((k) => (k === "flow" ? then.flow : k === "temp" ? then.tempC : k === "rain" ? then.rainMm
    : k === "wind" ? then.windKph : k === "pressure" ? then.pressureHpa ?? null : then.cloudPct) === null);
}

/** The LIKE_DAYS local days from `now`'s day: today first. */
export function likeDays(now: number): string[] {
  const d = bcNow(now);
  return Array.from({ length: LIKE_DAYS }, (_, i) => wallIso(shiftDay(d, i)));
}

/**
 * A coming day's head: "Today" / "Tomorrow" over its date, else the date alone — "Wed 18 Nov", the spots' one style
 * (T819 item 10, `spotIsoDay`); `sub` is empty then.
 */
export function likeDayHead(date: string, now: number): { top: string; sub: string } {
  const days = likeDays(now);
  const said = spotIsoDay(date, now);
  const near = date === days[0] ? LIKE_WORDS.today : date === days[1] ? LIKE_WORDS.tomorrow : null;
  return near ? { top: near, sub: said } : { top: said, sub: "" };
}

/** A coming day's head said in one: "Today, Thu 22 Oct", "Sat 24 Oct". */
export function likeDayHeadSaid(date: string, now: number): string {
  const h = likeDayHead(date, now);
  return h.sub ? `${h.top}, ${h.sub}` : h.top;
}

/** The visit's head: "Your visit" over its date, the year when it is not this year's: "Sun 30 Aug 2025" (T819). */
export function likeVisitHead(visitedAt: number, now: number): { top: string; sub: string } {
  return { top: LIKE_WORDS.visit, sub: spotDay(visitedAt, now) };
}

/** The cell's number: "82%", or a dash for no score. */
export const likeScoreText = (d: LikeDay): string => (d.score === null ? LIKE_WORDS.dash : `${d.score}%`);

/** The day said whole, for a screen reader and a test: "Today, 24 Oct: 82%, very similar to your visit." */
export function likeDayLabel(d: LikeDay, now: number): string {
  const head = likeDayHeadSaid(d.date, now);
  if (d.score === null || !d.read) return `${head}: ${LIKE_WORDS.noScore}`;
  const to = d.read === "different" ? "from" : "to";
  return `${head}: ${d.score}%, ${d.read} ${to} your visit${d.basis === "weather" ? ", on the weather only" : ""}.`;
}

/**
 * How old the forecast is: "Forecast checked 2h ago." — and, when the last try could not reach it, that this is the
 * last one fetched: "Offline: showing the forecast checked 5h ago." Null `fetchedAt`: never fetched.
 */
export function likeAgeLine(fetchedAt: number | null, now: number, offline: boolean): string {
  if (fetchedAt === null || !Number.isFinite(fetchedAt)) return LIKE_WORDS.never;
  const ago = agoWords(new Date(fetchedAt).toISOString(), now);
  return offline ? `Offline: showing the forecast checked ${ago}.` : `Forecast checked ${ago}.`;
}
