/**
 * THE WORDS FOR A GAUGE'S STANDING, AND ITS FIGURE — said once (T583; AGENTS 23, 33, 40).
 *
 * One standing ("the 20th percentile for the date") was worded five ways: "Low for the time of year", "Below normal · 20th
 * percentile for the date", "Reads 2 in 10", "p20th", and a rounded figure beside a different phrase on the public gauge
 * page. Every surface reads THIS module (card, rows, map dot, chart labels, alert page, spot, the public gauge page and
 * its share card, which import it from core), and `tools/one-standing-words.test.ts` fails if a standing phrase or a
 * percentile format is composed anywhere else.
 *
 * THE FORMS, all built from one band table (`BAND_WORDS`):
 *   band       "Below normal"                                     the band alone (legend, day strip, hover, colour keys)
 *   headline   "Below normal for the time of year"                the top of a screen, before any number
 *   short      "Lower than normal · less water than on 8 of 10 days"   a row, a chart label, an alert line
 *   long       the same "at this time of year"                    the gauge card's standing line
 *   reads      "Reads lower than normal · less water than on 8 of 10 days."   a donor's row
 *   daysInTen  "less water than on 8 of 10 days"                  the bare rank in a sentence (T598; T1840: easier words)
 *   daysShort  "less than 8 of 10 days"                           THE SHORT FORM, where the long one does not fit: a map dot label, a
 *                                                                 day's chip, a histogram tick
 *   inTen      "less water than on 8 of 10 days at this time of year"   the estimate's sentence
 *   place      "less than 9+ of 10 days"                          a day whose value is on or past the envelope's edge
 *   bandShort  "Very high"                                        (T1189) the forecast row's tile key: five words, `BAND_SHORT`
 *
 * (T1840, owner 2026-12-23: "everythign should be written as if esl is using it") the words were "higher than 7 days in 10 for this date".
 * He picked "More water than on 7 of 10 days at this time of year". A level is said the same way: a higher level is more water in the river.
 *
 * THE ROUNDING RULE (T598, one, here): a percentile p (0-1) at or under the middle becomes
 * n = round((1 - p) x 10), above it n = round(p x 10), half UP, so a rank and its mirror give the same n (25th and 75th
 * are both 8). THE ENDS: n = 10 (p under 0.05, or from 0.95) never prints "10 of 10 days": it says "less water than on almost every day on
 * record" / "more water than on almost every day on record" (short: "less than almost all days" / "more than almost all days"). A reading ON
 * the envelope's edge (p10 / p90 clamp) says "less than 9+ of 10 days" / "more than 9+ of 10 days". The word for the old rank is not
 * reader-facing anywhere (the gate refuses it).
 *
 * NOTHING HERE IS A SECOND OPINION: each takes the percentile the arithmetic produced (or the band `standing()` chose
 * from it) and only chooses words for it.
 */
import { LEVEL_DECIMALS } from "./gauge-policy.generated";
import { standing, type Standing } from "./flow";
import { bcFields } from "./day";

/** The six bands, once. `band` is the sentence-case word; `headline` is what the water is doing, in a screen's first line. */
const BAND_WORDS: Record<Standing, { band: string; headline: string }> = {
  "much-below": { band: "Far lower than normal", headline: "Far lower than normal for the time of year" },
  below:        { band: "Lower than normal",      headline: "Lower than normal for the time of year" },
  normal:       { band: "Normal",            headline: "Normal for the time of year" },
  above:        { band: "Higher than normal",      headline: "Higher than normal for the time of year" },
  "much-above": { band: "Far higher than normal", headline: "Far higher than normal for the time of year" },
  "no-record":  { band: "No record",         headline: "No record to compare against" },
};

/**
 * (T1189, PROPOSAL: the sheet's words, owner picked "C: forecast row") THE SHORT BAND WORDS of the Conditions forecast row's
 * tiles and key: Very low · Low · Normal · High · Very high. The same five bands as `BAND_WORDS`, said in one or two short
 * words so eight tiles and a key fit a phone. "No record" has no tile word of its own: it never reaches a tile.
 */
const BAND_SHORT: Record<Exclude<Standing, "no-record">, string> = {
  "much-below": "Very low", below: "Low", normal: "Normal", above: "High", "much-above": "Very high",
};

/** The forecast row's five tile words, low to high (the key line reads them in this order). */
export const BAND_SHORT_ORDER: readonly Exclude<Standing, "no-record">[] =
  ["much-below", "below", "normal", "above", "much-above"];

/** "Very high" — a band as a tile's word (T1189). A band with no record has no tile word: it is `null`, never a guess. */
export const bandShort = (s: Standing): string | null => (s === "no-record" ? null : BAND_SHORT[s]);

/**
 * (T1189, T1544) THE LABEL OF A PALE DAY, the one place it is typed. The owner's words (2026-12-12, T1544): "forecast
 * unsure", plain for a reader with English as a second language; "forecast from few gauges" (T1283) read as confusing.
 * What makes a day pale is unchanged: FEW OF THIS WATER'S GAUGES HAVE A FORECAST THAT DAY: the gauges that do carry under `FORECAST_SURE_COVER` of the group's weight
 * (`trust.ts`). Every sentence and label that names a pale day uses this constant and says nothing stronger.
 */
export const FORECAST_PALE_WORD = "forecast unsure";

/** (T1544) the line under the row that says what a pale tile means, the owner's words. */
export const FORECAST_PALE_KEY = "Pale days mean the forecast is unsure";

/** "Below normal" — the band alone. */
export const bandWord = (s: Standing): string => BAND_WORDS[s].band;

/** "Below normal for the time of year" — the top of a screen. */
export const standingHeadline = (s: Standing): string => BAND_WORDS[s].headline;

/**
 * THE ROUNDING RULE, once: of the ten days, how many does the reading beat, counted from the side it is on, rounded half
 * UP so a rank and its mirror say the same count (25th and 75th are both "8"). `count` 0-10; 0 and 10 are the ends.
 */
function side(p: number): { low: boolean; count: number } {
  const low = p <= 0.5;
  const q = low ? 1 - p : p;
  return { low, count: Math.floor(q * 10 + 0.5 + 1e-9) };
}

/** The words the rank is said against: the past years' days near this date. */
const SEASON = "at this time of year";

/** "less water than on 8 of 10 days" — a percentile (0–1) as a count out of ten, inside a sentence. Ends: see the header. */
export function daysInTen(p: number): string {
  const { low, count } = side(p);
  return `${low ? "less" : "more"} water than on ${count >= 10 ? "almost every day on record" : `${count} of 10 days`}`;
}

/** "less than 8 of 10 days" — THE SHORT FORM, for a map dot, a chip, a tick. */
export function daysShort(p: number): string {
  const { low, count } = side(p);
  return `${low ? "less" : "more"} than ${count >= 10 ? "almost all days" : `${count} of 10 days`}`;
}

/** "Less water than on 8 of 10 days" — (T1517) THE ESTIMATE CARD'S RANK ROW: the same fact as `daysInTen`, capitalised. */
export function daysRank(p: number): string {
  const { low, count } = side(p);
  return `${low ? "Less" : "More"} water than on ${count >= 10 ? "almost all days" : `${count} of 10 days`}`;
}

/** "higher than on 8 of 10 days for Nov 9": a reading (flow or level) against past years, as an alert's notice says it. `n` as the notice counts it. */
export const daysOn = (higher: boolean, n: number, day: string): string => `${higher ? "higher" : "lower"} than on ${n} of 10 days for ${day}`;

/** "with less water than on about 8 of 10 days" — a histogram tick's place on the scale, aloud (0–1). */
export function daysNear(p: number): string {
  const { low, count } = side(p);
  return `with ${low ? "less" : "more"} water than on ${count >= 10 ? "almost all days" : `about ${count} of 10 days`}`;
}

/**
 * The alert line's level, from a whole-number rank 10-90: "the middle level for this time of year" (T1343: the median, said plainly), else
 * "the level that 8 of 10 days are under at this time of year" ("over" for a low one).
 */
export function levelName(pct: number): string {
  if (pct === 50) return "the middle level for this time of year";
  const { low, count } = side(pct / 100);
  return `the level that ${count} of 10 days are ${low ? "over" : "under"} ${SEASON}`;
}

/** "10 to 90" — the whole-number scale a custom alert level is typed on, in a sentence. */
export const levelSpan = (lo: number, hi: number): string => `${lo} to ${hi}`;

/**
 * "Less water than on 7 to 9 of 10 days" — an estimate's interval (whole percents), said as the two counts it spans, held to 9
 * (never "10 of 10"). Both ends on one side share its word; an interval across the middle says both.
 */
export const daysRange = (lo: number, hi: number): string => {
  const a = side(lo / 100), b = side(hi / 100);
  const n = (s: { count: number }) => Math.min(9, s.count);
  const word = (s: { low: boolean }) => (s.low ? "less" : "more"), up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  if (a.low !== b.low) return `Between ${word(a)} water than on ${n(a)} of 10 days and ${word(b)} water than on ${n(b)} of 10 days`;
  const [x, y] = [n(a), n(b)].sort((u, v) => u - v);
  return `${up(word(a))} water than on ${x === y ? x : `${x} to ${y}`} of 10 days`;
};

/** An alert preset's chip: "Middle" (the middle level), else the short form for that level ("less than 8 of 10 days"). */
export const levelChip = (pct: number): string => (pct === 50 ? "Middle" : daysShort(pct / 100));

/** "Lower than normal · less water than on 8 of 10 days" — a row, a chart label. Null when there is no percentile. */
export function standingShort(percentile: number | null, band: Standing | null = null): string | null {
  return percentile === null ? null : `${bandWord(band ?? standing(percentile))} · ${daysInTen(percentile)}`;
}

/** "Lower than normal · less water than on 8 of 10 days at this time of year" — the gauge card's line, or the admission there is nothing to rank by. */
export function standingLong(percentile: number | null, band: Standing | null = null): string {
  if (percentile === null) return "There is a reading, but no past years to compare it with.";
  return `${bandWord(band ?? standing(percentile))} · ${inTen(percentile)}`;
}

/** "Reads lower than normal · less water than on 8 of 10 days." — a donor's row. */
export function standingReads(percentile: number): string {
  const s = standingShort(percentile)!;
  return `Reads ${s[0]!.toLowerCase()}${s.slice(1)}.`;
}

/** Where a day's value sits: a percentile (0–1), or ON or past the envelope's edge (the feed clamps a value on p10 / p90 too). */
export type Place = "below" | "above" | number;

/** "less than 9+ of 10 days", "more than 8 of 10 days" — the chip under a day's value (short form). */
export const placeChip = (p: Place): string =>
  p === "below" ? "less than 9+ of 10 days" : p === "above" ? "more than 9+ of 10 days" : daysShort(p);

/** "less water than on at least 9 of 10 days at this time of year" — a day's place, in a sentence. */
export const placeSaid = (p: Place): string =>
  typeof p === "number" ? inTen(p) : `${p === "below" ? "less" : "more"} water than on at least 9 of 10 days ${SEASON}`;

/**
 * "less water than on 7 of 10 days at this time of year" — a percentile as a count out of ten, the estimate's sentence.
 *
 * OUT OF TEN AND NOT OUT OF A HUNDRED, because the underlying number is not good to a hundredth: the transfer error alone
 * is ±11.7 points at best. Ten is the precision the evidence supports and also the one people picture.
 */
export function inTen(percentile: number): string {
  return `${daysInTen(percentile)}${side(percentile).count >= 10 ? " for" : " at"} this time of year`;
}

/** A value as a reader reads it: three figures, no false precision. THE figure, for the app, the chart and the public page. */
export function figure(v: number): string {
  const a = Math.abs(v);
  if (a >= 100) return String(Math.round(v));
  if (a >= 10) return String(Math.round(v * 10) / 10);
  // (T2001) a creek at 0.0004 m³/s runs: under 0.01 one figure, as the chart's axis (T1842), never "0" (below a millionth it is)
  if (a >= 1e-6 && a < 0.01) return String(Number(v.toPrecision(1)));
  return String(Math.round(v * 100) / 100);
}

/**
 * (T830) A VALUE IN ITS QUANTITY, the one way any reading is written: a water LEVEL in metres to `LEVEL_DECIMALS` places,
 * always ("1.00", "0.85", "340.21"; Python's `record.LEVEL_DECIMALS`, owner 2026-11-17 09:57), and anything else (a flow)
 * as `figure`. A chart's axis ticks are round values and stay `figure` ("1.5", not "1.50").
 */
export function figureIn(v: number, quantity: string): string {
  if (quantity !== "level") return figure(v);
  const k = 10 ** LEVEL_DECIMALS;
  const s = (Math.round(v * k) / k).toFixed(LEVEL_DECIMALS);      // half up, as `figure` rounds (0.335 -> "0.34")
  return /^-0\.0*$/.test(s) ? s.slice(1) : s;
}

/** (T1867) How far apart one gauge's two ranks stand, of 1, before the page says that they differ. */
export const LEVEL_APART = 0.5;
/** (T1867) The months in which ice stands in rivers of the province: November to April. */
const ICE_MONTHS: readonly number[] = [11, 12, 1, 2, 3, 4];

/**
 * (T1867, owner 2026-12-24: "Yes, and say why") UNDER LEVEL, WHERE THE FLOW OF THE SAME GAUGE STANDS FAR FROM THE LEVEL: the Stikine on that day
 * had a level "far lower than normal" and a flow "far higher". In past winters ice lifted its level while less water ran. The words on ice
 * stand only in the months that have it. Null where the two agree, or the feed ranks only one.
 */
export function levelApartLine(ranks: { readonly discharge?: number; readonly level?: number } | undefined, at: string | null): string | null {
  if (ranks?.discharge === undefined || ranks.level === undefined || Math.abs(ranks.discharge - ranks.level) < LEVEL_APART) return null;
  const t = at ? Date.parse(at) : NaN;
  const winter = Number.isFinite(t) && ICE_MONTHS.includes(bcFields(t).month);
  const band = bandWord(standing(ranks.discharge));
  return `The flow at this gauge is ${band[0]!.toLowerCase()}${band.slice(1)}.${winter ? " In winter, ice can lift the water, so the level is hard to compare." : ""}`;
}
