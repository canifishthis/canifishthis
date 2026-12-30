/**
 * (T530, on T487) A GAUGE'S PUBLIC PAGE: `/gauge/<station>/<slug>` on the site. The ONE place the slug and the path are
 * made: the SEO build (`tools/seo/gauges.ts`, which writes the page and `/gauge/stations.json`) and the app's Share on the
 * Conditions gauge card both call these, so the link the app sends is the address the site built.
 *
 * WHICH STATIONS HAVE A PAGE: `gaugePageStations` below: every station that serves at least one water with a page (its own
 * water, a lake it gauges, a section it is the gauge of, at any trust).
 */
import { STEADY_RATIO } from "./change";
import { SITE_ORIGIN } from "./share";
import { CONDITIONS_WORDS, FLOW_LEGEND } from "./conditions";
import { TIDAL_MEAN } from "./tidal";
import { figureIn } from "./standing";

/** "Chilliwack/Vedder River" -> "chilliwack-vedder-river"; "Écho Lake" -> "echo-lake". (T192: waters and gauges alike) */
export function slugOf(name: string): string {
  return name.normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase().replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** `/gauge/08MH001/chilliwack-vedder-river`: the station, then its name's slug ("gauge" when the name has none). */
export const gaugePath = (station: string, name: string): string => `/gauge/${station}/${slugOf(name) || "gauge"}`;

/** The page's address on the public site. */
export const gaugeUrl = (station: string, name: string, origin: string = SITE_ORIGIN): string => `${origin}${gaugePath(station, name)}`;

export type ServesTrust = "own" | "lake" | "good" | "fair" | "weak";
/** a station's flags in the release (`gauge.tidal`, `.backwater`, `.diversion`); absent on a release cut before them (read as not flagged) */
export interface GaugeFlags { readonly tidal: boolean; readonly backwater: boolean; readonly diversion: boolean }
export interface GaugeRow { readonly station: string; readonly name: string; readonly item: string | null; readonly lat: number | null; readonly lon: number | null; readonly flags?: GaugeFlags }
export interface ServeRow { readonly station: string; readonly item: string; readonly trust: ServesTrust }
/** a release's gauges and the waters each serves (`@app/data/release` `readGaugeRows`, from its conditions + core files) */
export interface GaugeRows { readonly gauges: readonly GaugeRow[]; readonly serves: readonly ServeRow[] }

/** The quantities a gauge's chart is drawn in (`gauge_clim`'s parameter) */
export type GaugeParameter = "discharge" | "level";

/**
 * (T1045) WHAT A GAUGE MEASURES, in the words a reader searches: from the parameters the release holds for the station
 * ("flow" for discharge, "level"); none known: "conditions" (never a quantity the release does not say it has). The one place the
 * gauge page's title, heading and the water page's link say it. The forecast is never in it: whether the River Forecast Centre
 * runs one for a gauge is live data, not the release's.
 */
export function gaugeSubject(parameters: readonly GaugeParameter[]): "level and flow" | "flow" | "level" | "conditions" {
  const flow = parameters.includes("discharge"), level = parameters.includes("level");
  return flow && level ? "level and flow" : flow ? "flow" : level ? "level" : "conditions";
}

export const TRUST_RANK: Record<ServesTrust, number> = { own: 0, lake: 1, good: 2, fair: 3, weak: 4 };

/** Each station's waters, each at its best trust (own, lake, good, fair, then weak). */
export function bestServes(rows: GaugeRows): Map<string, Map<string, ServesTrust>> {
  const best = new Map<string, Map<string, ServesTrust>>();
  for (const s of rows.serves) {
    const m = best.get(s.station) ?? new Map<string, ServesTrust>();
    const was = m.get(s.item);
    if (was === undefined || TRUST_RANK[s.trust] < TRUST_RANK[was]) m.set(s.item, s.trust);
    best.set(s.station, m);
  }
  return best;
}

/** The waters a station serves (any trust), best first: what the app asks "has a page?" of, one at a time. */
export const servedItems = (rows: GaugeRows, station: string): string[] =>
  [...(bestServes(rows).get(station) ?? [])].sort((a, b) => TRUST_RANK[a[1]] - TRUST_RANK[b[1]]).map(([item]) => item);

/**
 * WHICH STATIONS HAVE A PAGE: every gauge of the release that serves at least one water with a page (`hasPage`: the water's
 * page exists, `@app/data/regs` `waterHasPage`). The SEO build lists exactly these; the app offers Share for exactly these.
 */
export function gaugePageStations(rows: GaugeRows, hasPage: (item: string) => boolean): Set<string> {
  const out = new Set<string>();
  const best = bestServes(rows);
  for (const g of rows.gauges) for (const item of best.get(g.station)?.keys() ?? []) if (hasPage(item)) { out.add(g.station); break; }
  return out;
}

/**
 * (T1194) THE GAUGE PAGE'S WORDS, the app's screen and (the shared piece) the site's page: one place (AGENTS 33), pinned as
 * finished strings. The page says what the release and the feed say and decides nothing new: it is not a second lead (a
 * water's card is unchanged), and a gauge that serves no water says so.
 */
export const GAUGE_PAGE_WORDS = {
  /** what a water opened off the page names its ‹ ("Gauge") */
  backName: "Gauge",
  /** the header's ‹ on the page itself, and its name for a screen reader */
  back: "Back to Conditions",
  stationLine: (station: string): string => `Station ${station}`,
  servesHeading: "Waters that use this gauge",
  /** the waiting lines: the screen's release facts, and the live reading */
  loading: "Loading this gauge",
  reading: "Reading the gauge",
  /** the app's foot: this gauge's page on the website (the website's own foot says "Open … in the web app") */
  openOnSite: "Open on the website",
  /** a gauge serving no water: the page opens and says so (owner 2026-11-26: "yes as long as they have up to date data") */
  notMatched: "This gauge is not linked to any water.",
  /** a station the release does not hold (a stale link): shown, never the map and never a neighbour */
  unknown: (station: string): string => `This version of the data has no gauge ${station}.`,
  /** the release could not be read for this gauge */
  releaseFailed: "This gauge's details could not be loaded.",
  /** the live reading could not be loaded: said where the reading goes; no figure, standing or colour is guessed */
  feedFailed: "The live reading could not be loaded.",
  /** no current reading: when it last reported, said plainly (a deep link to a quiet gauge) */
  noReading: (lastReported: string): string => `No current reading. ${lastReported}`,
  /** each served water's trust, in a word (`weak` is a rough guide) */
  trust: { own: "On this water", lake: "On this lake", good: "Good match", fair: "Fair match", weak: "Rough guide" } as Readonly<Record<ServesTrust, string>>,
  open: (water: string): string => `Open ${water}, conditions`,
  /** the colour bar's mark, aloud: where THIS GAUGE stands (the bar marks a gauge here, not reaches); `near` is core's `FLOW_LEGEND.near` */
  barMark: (near: string): string => `This gauge: ${near}`,
  /** what the measured line has done over about a day, beside the big reading (`gaugeTrend`) */
  trend: { rise: "rising", steady: "steady", fall: "falling" } as const,
  /** the waters list folds past `GAUGE_SERVES_SHOWN` */
  more: (n: number): string => `Show ${n} more`,
  fewer: "Show fewer",
  /** (T1343 review) the page is about ONE gauge, so its notes say "this gauge" — never the water card's "One of these
   *  gauges" (`TIDAL_NOTE`, `BACKWATER_NOTE`, `DIVERSION_NOTE`) */
  tidal: "The tide reaches this gauge. The level here goes up and down with the tide. Water pushed back from "
    + "downstream also moves the level. The level is not only from this river.",
  backwater: "This gauge is where a lake meets the river. The level here goes up and down with the lake, as well as "
    + "with this river.",
  diversion: "This gauge is on a canal. The canal takes water out of the river. The gauge shows the water in the "
    + "canal, not all of the river.",
} as const;

/** How many served waters show before the list folds (the best trust first). */
export const GAUGE_SERVES_SHOWN = 8;

/**
 * THE NOTES a station's flags put on its page, as a water card says them about a gauge (`tidalNote`, `backwaterNote`,
 * `diversionNote`): the tide and a lake's backwater on LEVEL only (Flow never mixes in a stage), a diversion on both.
 */
export function gaugeNotes(flags: { readonly tidal: boolean; readonly backwater: boolean; readonly diversion: boolean },
                           quantity: GaugeParameter | null): string[] {
  const out: string[] = [];
  if (flags.tidal && quantity === "level") out.push(GAUGE_PAGE_WORDS.tidal);
  if (flags.backwater && quantity === "level") out.push(GAUGE_PAGE_WORDS.backwater);
  if (flags.diversion) out.push(GAUGE_PAGE_WORDS.diversion);
  return out;
}

/** The trend's window: the reading against the one about a day before it. */
export const TREND_WINDOW_MS = 24 * 3_600_000;

/**
 * (T908, restored T1194) WHAT THE MEASURED LINE HAS DONE over about a day, by the same "little change" factor (`STEADY_RATIO`) the
 * forecast uses: a ratio of two FLOWS. Null when there is nothing to compare (no earlier flow above zero, no reading).
 */
export function observedTrend(before: number, now: number): keyof typeof GAUGE_PAGE_WORDS.trend | null {
  if (!(before > 0) || !(now >= 0)) return null;
  const r = now / before;
  return r >= STEADY_RATIO ? "rise" : r <= 1 / STEADY_RATIO ? "fall" : "steady";
}

/**
 * (T1865, owner 2026-12-24) The second look back. After a storm that rises and falls inside a day the reading is above yesterday's while the
 * water drops fast, and the page said "rising" beside a falling line.
 */
export const TREND_NOW_MS = 6 * 3_600_000;

/** How far from the look-back mark the look-back value may stand, and how far from the line's end the latest value may: past it the line has a gap there. */
export const TREND_SLACK_MS = 3 * 3_600_000;

/**
 * THE TWO ENDS OF A MEASURED LINE (`at` ISO stamps, `values` aligned, a null a gap): its latest value, and the latest value at least
 * `windowMs` before it. Null where the line does not reach back that far, or either end sits in a gap (the latest value more than
 * `TREND_SLACK_MS` before the line's own end; the look-back value more than that before the mark): never a guess across a gap.
 */
function lookBack(at: readonly string[], values: readonly (number | null)[], windowMs: number): { before: number; now: number } | null {
  const has = (i: number) => values[i] !== null && values[i] !== undefined;
  let last = -1;
  for (let i = values.length - 1; i >= 0; i--) if (has(i)) { last = i; break; }
  if (last < 0) return null;
  const t = Date.parse(at[last] ?? ""), end = Date.parse(at[at.length - 1] ?? "");
  if (!Number.isFinite(t) || !Number.isFinite(end) || end - t > TREND_SLACK_MS) return null;
  for (let j = last - 1; j >= 0; j--) {
    const tj = Date.parse(at[j] ?? "");
    if (Number.isFinite(tj) && t - tj >= windowMs && has(j)) return t - tj - windowMs > TREND_SLACK_MS ? null : { before: values[j]!, now: values[last]! };
  }
  return null;
}

/** (T1865) Water this far off its own top (or low) of the last six hours has turned: neither "rising" nor "falling" by the day before is true of it. */
export const TURN_RATIO = 1.1;

type Trend = keyof typeof GAUGE_PAGE_WORDS.trend | null;

/**
 * (T1865) THE WORD FOR A MEASURED LINE: what it did over the day, only where the last six hours do not speak against it. Six steady hours leave
 * the day's word; "steady" over a day that ends in a rise or a fall is no word, as is "rising" on water that now drops: from six hours ago, or
 * from the top it had since (`turned`: is the second value off the first?).
 */
function trendOf(at: readonly string[], values: readonly (number | null)[], word: (before: number, now: number) => Trend, turned: (a: number, b: number) => boolean,
                 ends: readonly (number | null)[] = values): Trend {
  const [day, late] = [TREND_WINDOW_MS, TREND_NOW_MS].map((ms) => { const e = lookBack(at, ends, ms); return e ? word(e.before, e.now) : null; });
  if (!day || !late || (late !== "steady" && late !== day)) return null;
  const end = values.reduce<number>((l, v, i) => (v !== null && v !== undefined ? i : l), -1), t = Date.parse(at[end]!), now = values[end]!;
  // the calm line is an hour and a half behind: water that jumped since is not "steady", and one reading does not yet say more
  if (day === "steady" && ends !== values && Math.abs(now - ends[end]!) > CALM_OFF_M) return null;
  const since = values.filter((v, i): v is number => typeof v === "number" && i <= end && t - Date.parse(at[i]!) <= TREND_NOW_MS);
  return (day === "rise" && turned(Math.max(...since), now)) || (day === "fall" && turned(now, Math.min(...since))) ? null : day;
}

/** THE TREND OF A MEASURED FLOW LINE, by the "little change" ratio (`observedTrend`), over a day and six hours (`trendOf`). Never across a gap. */
export function gaugeTrend(at: readonly string[], values: readonly (number | null)[]): keyof typeof GAUGE_PAGE_WORDS.trend | null {
  return trendOf(at, values, observedTrend, (a, b) => a > b * TURN_RATIO);
}

/**
 * (owner 2026-11-27: "Yes, on Level too") THE TREND OF A MEASURED LEVEL LINE: the CHANGE in the stage over the same day and six hours, not a ratio (a
 * ratio of stages is not a ratio of water). Within `LEVEL_DEADBAND_M` either way is "steady": the deadband is 2 cm, chosen from the
 * feed's own levels (2026-10-28, 424 stations): a station's 30-minute reading moves a median 1 mm (p90 4 mm), so sensor noise stays far
 * inside it; its 24 h change is a median 1 cm and 2.2 cm at the 75th percentile, so a lake reads "steady" and a river that moved more than
 * 2 cm in the day says which way. Never across a gap. Tidal water has no trend word (`gaugeReadingVM`): its level swings metres with the tide.
 */
export const LEVEL_DEADBAND_M = 0.02;
/** (T2103) The hours before a reading that say, with it, where the level stands: their middle value (`calm`). */
export const CALM_MS = 3 * 3600_000;
/** A reading this far off its calm level is more than a lake's shaking (3 cm on Kalamalka Lake). */
export const CALM_OFF_M = 0.05;
/** EACH LEVEL AS THE MIDDLE OF ITS LAST THREE HOURS: Kalamalka Lake's reading shakes by 3 cm from one half hour to the next, and one reading
 *  against one other said "Rising" and "Falling" in turn on a still lake. */
function calm(at: readonly string[], values: readonly (number | null)[]): (number | null)[] {
  const t = at.map((x) => Date.parse(x));
  return values.map((v, i) => {
    if (v === null || v === undefined) return null;
    const near: number[] = [];
    for (let j = i; j >= 0 && !(t[i]! - t[j]! > CALM_MS); j--) if (typeof values[j] === "number") near.push(values[j]!);
    near.sort((a, b) => a - b);
    return (near[(near.length - 1) >> 1]! + near[near.length >> 1]!) / 2;
  });
}
export function gaugeLevelTrend(at: readonly string[], values: readonly (number | null)[]): keyof typeof GAUGE_PAGE_WORDS.trend | null {
  return trendOf(at, values, (before, now) => {
    const d = now - before;
    return d > LEVEL_DEADBAND_M ? "rise" : d < -LEVEL_DEADBAND_M ? "fall" : "steady";
  }, (a, b) => a - b > LEVEL_DEADBAND_M, calm(at, values));
}

/** (T2103) The one trend of a measured line, for the gauge's page and the river's: Flow by the ratio, Level by the change in the stage; tidal water has none on Level. */
export const measuredTrend = (quantity: "level" | "discharge", tidal: boolean, m: { readonly at: readonly string[]; readonly values: readonly (number | null)[] }): Trend =>
  quantity === "discharge" ? gaugeTrend(m.at, m.values) : tidal ? null : gaugeLevelTrend(m.at, m.values);

/**
 * (T2144) THE LEVEL A TIDAL GAUGE IS RANKED BY: the average of its last tidal day, the feed's own rule (workers/feeds publish.ts `tidalMean`,
 * held equal by `tools/tidal-mean.test.ts`). Null: the readings do not cover one day.
 */
export function tidalMean(at: readonly string[], values: readonly (number | null)[]): number | null {
  const H = 3_600_000, rows = at.flatMap((t, i) => (typeof values[i] === "number" ? [[Date.parse(t), values[i]!] as const] : []));
  const end = rows.at(-1)?.[0];
  if (end === undefined) return null;
  const day = rows.filter(([t]) => end - t <= 24.84 * H);
  if (day.length < 16 || end - day[0]![0] < 23 * H || day.some(([t], i) => i > 0 && t - day[i - 1]![0] > 3 * H)) return null;
  return day.reduce((n, [, v]) => n + v, 0) / day.length;
}

/** (T2144) That average said, in the alerts' own words; null: none, or the gauge shows its flow. */
export function tidalMeanLine(quantity: "level" | "discharge", m: { readonly at: readonly string[]; readonly values: readonly (number | null)[] }): string | null {
  const mean = quantity === "level" ? tidalMean(m.at, m.values) : null;
  return mean === null ? null : TIDAL_MEAN(figureIn(mean, "level"), CONDITIONS_WORDS.unit.level);
}

/** The flow bar's aloud description: its scale (title, ends, middle) then the gauge's mark: "Flow vs. past years, this date: colours from low to high; normal is the middle half of past years. This gauge: near normal". */
export const flowBarDescribe = (quantity: "level" | "discharge", mid: string, at: number): string =>
  `${FLOW_LEGEND.scale(FLOW_LEGEND.title[quantity], FLOW_LEGEND.low, FLOW_LEGEND.high, mid)}. ${GAUGE_PAGE_WORDS.barMark(FLOW_LEGEND.near(at))}`;
