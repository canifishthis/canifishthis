// T487: EACH GAUGE'S SHARE CARD, DRAWN IN THE GAUGE RUN (owner 2026-11-08: a preview card costs almost no worker compute —
// never drawn per request). The site's gauge pages (app/tools/seo/gauges.ts, /gauge/<station>/<slug>) name their card
// /gauge/<station>/card.png; the site's worker maps that URL to `feeds/cards/<station>.png` in this bucket and nothing
// else. A card the run has not drawn is answered with the site's fixed card AND marked under `private/cards-missing/`,
// which this run reads back into the owner's digest (no silent fallback).
//
//   which gauges   the site's own list, <SITE_ORIGIN>/gauge/stations.json (the stations that have a page, named as the
//                  page names them); unreachable → no card is drawn this run, and the run says so (an event)
//   when           a card is redrawn only when what it shows can have changed: its reading's time, standing and
//                  parameter in index.json, the forecast issue, the reading going stale, or a new day (the 7-day window)
//   what           the gauge's name, the reading (flow or level) with its standing for the date and its time (every word
//                  is core's: standing.ts, freshness.ts, change.ts, T622), the forecast in core's words for the
//                  station's expected change ("rises to 4× (Wed)"; the publisher's `change`), and a chart of
//                  the last 7 days (with the forecast run's dashes when one is current) over the NORMAL RANGE for each
//                  day: the climatology's median and 25th–75th (darker) / 10th–90th percentile band, the very envelope
//                  that words the standing (T511). No open / closed status: the card is conditions only.
//   climatology    feeds/live/clim.json, read ONCE per run (and only when a card is to be drawn), kept for the listed
//                  stations; a run without it draws cards without the band and says so (an event).
import { changeShortSure, OWN_MODEL, runOffered, type SourceChange } from "../../../../../packages/core/src/change";
import { CONDITIONS_WORDS } from "../../../../../packages/core/src/conditions";
import { PERCENTILE_KNOTS } from "../../../../../packages/core/src/gauge-policy.generated";
import { localDate, localStamp } from "../../../../../packages/core/src/day";
import { standing, type Band, type Standing } from "../../../../../packages/core/src/flow";
import { bcClockWords, bcDayWords, bcWeekdayAbbr, nextBcMidnight } from "../../../../../packages/core/src/day";
import { changeAhead } from "../../../../../packages/core/src/conditionsMap";
import { OUTLOOK_WORDS as W } from "../../../../../packages/core/src/outlookWords";
import { OUTER, rowOf, ROWS } from "../../../../../packages/core/src/standingRows";
import { readingHoles } from "../../../../../packages/core/src/readingHoles";
import { freshness, MAY_BE_OLD, readingCurrent } from "../../../../../packages/core/src/freshness";
import { bandShort, figure, figureIn, standingLong } from "../../../../../packages/core/src/standing";
import { tidalMean } from "../../../../../packages/core/src/gaugePage";
import { TIDAL_MEAN } from "../../../../../packages/core/src/tidal";
import { ICE_LINE } from "../../../../../packages/core/src/ice";
import { byWeekdays, forecastDueBy, STALE_AFTER } from "../../../../../packages/core/src/staleness";
import { ATTRIBUTION, onBcClock } from "../forecast";
import { bandFor } from "../publish";
import type { FeedEvent } from "../../events";
import type { Fetch, Store } from "../../io";
import { pool } from "../py";
import { StationShards } from "../shards";
import { Canvas, fillBand, fillUnder, hex, measure, png, stroke, text, wrap, type Pt, type Rgb } from "./raster";

export const CARD_W = 1200, CARD_H = 630;
/** bumped when the drawing changes without its inputs changing (every card is redrawn once) */
export const CARD_REV = 9;
export const CARDS_PREFIX = "feeds/cards/";
export const MISSING_PREFIX = "private/cards-missing/";
export const CARD_STATE = "private/feeds/cards/state.json";
export const CARD_CACHE = "public, max-age=900";
export const STATIONS_PATH = "/gauge/stations.json";
/** the picture's colours are the app's light theme (style.meta.json `themes.light`; a test holds them equal) */
export const CARD_COLOURS = {
  "color.ui.card": "#FFFFFF", "color.ui.ink": "#15181C", "color.ui.sub": "#555C62", "color.ui.faint": "#646B71", "color.ui.line": "#E5E6E1", "color.ui.tint": "#EEEFEB",
  "color.ui.rise": "#C02040", "color.ui.accent": "#5F26E0",
  "color.flow.f1": "#933208", "color.flow.f2": "#AD7107", "color.flow.f4": "#00656D", "color.flow.f5": "#4769FF", "color.flow.f7": "#122A8F",
} as const;
/** the flow's own colour by its word, lowest first */
const FLOW: Readonly<Record<Exclude<Standing, "no-record">, keyof typeof CARD_COLOURS>> = {
  "much-below": "color.flow.f1", below: "color.flow.f2", normal: "color.flow.f4", above: "color.flow.f5", "much-above": "color.flow.f7" };
const DAY = 86_400_000, WEEK = 7 * DAY;
const MODELS = ["CLEVER", "COFFEE", "ELF"];
/** how far ahead the share card's picture draws its run (the page's facts carry the whole run, T1039) */
const PICTURE_DAYS = 10;

type Row = [string, number | null, number | null];
interface Series { at?: string[]; mid?: (number | null)[]; level_mid?: (number | null)[] }
/** the slice of a published station file (feeds/live/<station>.json, app/packages/data feed/http.ts StationFile) a card reads */
export interface CardStation {
  station: string;
  /** when the feed wrote this file: the age of OUR copy, which is what the app judges a reading's staleness by (T622 G7) */
  fetchedAt?: string | null;
  now?: { discharge: number | null; level: number | null; at: string | null; percentile: number | null; parameter?: "discharge" | "level"; ice?: true } | null;
  recent?: Row[];
  daily?: Row[];
  forecasts?: Record<string, { model?: string; issuedAt?: string; horizonDays?: number; series?: Series | null }> | null;
  /** the station's expected change (the publisher's `change_source`): the forecast is worded from it, by core (T622 G9) */
  change?: SourceChange | null;
}

export interface CardModel {
  station: string;
  name: string;
  /** when the card was drawn (the chart's right edge, unless a forecast runs on) */
  now: number;
  parameter: "discharge" | "level" | null;
  unit: "m³/s" | "m" | null;
  /** the reading, or null: no reading at all */
  reading: number | null;
  /** "22.2 m³/s" */
  value: string | null;
  standing: string | null;
  /** the reading's instant (epoch ms) and its time as the app says it (core `localStamp`: "2026-11-07 at 14:20 PT") */
  atMs: number | null;
  at: string | null;
  /** (T622 G7) when the feed last wrote the station's file (ISO), or null: the age of our copy */
  fetchedAt: string | null;
  /** past core's `freshness` of OUR copy (the app's rule), or its age unknown, or no reading at all */
  stale: boolean;
  /** [epoch ms, value], the last 7 days */
  week: [number, number][];
  /** (T2003) the index of the first reading in `week`: daily averages stand before it */
  weekReadings: number;
  /** the run drawn: the station's own first model with a current run (T347 working-day line, `dueBy`) */
  forecast: { model: string; issuedAt: string; issued: string; dueBy: number; points: [number, number][] } | null;
  /** (T908, T1039) EVERY run the app offers in the card's quantity (core `runOffered`; old ones too, judged by `dueBy` where
   *  said), whole, in the station's own order: the page's forecast options. `forecast` is the picture's, not necessarily the first */
  forecasts: { model: string; issuedAt: string; issued: string; dueBy: number; horizonDays: number; points: [number, number][] }[];
  /** (T908) the reading's rank 0-1 (the feed's `percentile`, what `standing` was worded from), for the page's colour bar; null: none */
  percentile: number | null;
  /** (T2213) a level the tide moves: the average of 25 hours, which the word is about; null: any other gauge */
  average: number | null;
  /** a run exists but is past its working-day line (T347): said, not drawn */
  forecastOld: { model: string; issued: string } | null;
  /** the drawn forecast in core's words for the station's expected change ("rises to 4× (Wed)", "little change"); null = no change published */
  change: string | null;
  /** (T2196) a big change coming, by the app's own rule (core `changeAhead`): which way, how high and the day; null: none, or nobody can say */
  big: { up: boolean; to: Standing; day: string } | null;
  /** (T2196) what holds the water back above the gauge, and the day a big rise is likely by */
  dam: { kind: "dam" | "weir"; by: string | null } | null;
  /** the climatology's normal range over the chart's window, a point a day: [epoch ms, p10, p25, p50, p75, p90]; null = none for this gauge */
  normal: [number, number, number, number, number, number][] | null;
}

/** a station's climatology envelope (clim.json `stations[<station>]`): 73 pentads x PERCENTILE_KNOTS a parameter */
export type Bands = Record<string, Record<string, Array<number | null>> | undefined>;

/** "Wed" within six days, "Nov 14" beyond is gone with the series-reading words: the forecast is worded by core's `changeShort` (T622 G9) */

/** the normal range a day from `t0` to `t1` from the climatology (the same `bandFor` that words the standing); null when none */
export function normalRange(bands: Record<string, Array<number | null>> | undefined | null, t0: number, t1: number): CardModel["normal"] {
  if (!bands) return null;
  const out: NonNullable<CardModel["normal"]> = [];
  for (let t = t0; ; t += DAY) {
    const at = Math.min(t, t1), b = bandFor(bands, at);
    if (b && b.length >= PERCENTILE_KNOTS.length && b.every((x) => typeof x === "number")) out.push([at, b[0]!, b[1]!, b[2]!, b[3]!, b[4]!]);
    if (at >= t1) break;
  }
  return out.length >= 2 ? out : null;
}

export { figure };

/** (T551, T622 G24) B.C.'s clock from core -- the app's own, not the runtime's tz data -- said as the app says it */
export const pacific = localStamp;
const dayOf = localDate;

/** (T2196) the index row's big change, read as the app reads it (`rowAhead`): the days ahead by their B.C. date, the forecast's largest move over today's flow */
export function bigOf(row: IndexEntry | null | undefined, now: number): CardModel["big"] {
  const c = row?.change;
  if (!row || !c || typeof c.ratio !== "number" || c.lowWater) return null;   // (T2213) the low-water forecast alone can't tell a rise, here as in `rowAhead`
  const noon = Date.parse(`${localDate(now)}T12:00:00Z`), isos = Array.from({ length: 7 }, (_, k) => new Date(noon + (k + 1) * DAY).toISOString().slice(0, 10));
  const i = isos.indexOf(c.day), day = i >= 0 ? i + 1 : c.day > isos[6]! ? isos.length + 1 : 0;
  const big = changeAhead({ now: row.percentile ?? null, ahead: isos.map((_, k) => row.ahead?.[String(k + 1)]?.discharge ?? null), moves: isos.map((_, k) => row.ahead?.[String(k + 1)]?.move ?? null),
                            change: { ratio: c.ratio, day, percentile: c.percentile ?? null }, warnedBy: null });
  return big && big.percentile !== null && isos[big.day - 1] ? { up: big.dir === "up", to: standing(big.percentile), day: isos[big.day - 1]! } : null;
}

/** what a card shows, from the station's file (null: the feed has no file for it) */
export function cardModel(station: string, name: string, f: CardStation | null, now: number, clim?: Bands | null, row?: IndexEntry | null): CardModel {
  const dam = row?.dam ? { kind: row.dam.kind, by: row.warning?.by ?? null } : null;
  const nowRow = f?.now ?? null;
  const parameter = nowRow?.parameter ?? (nowRow?.discharge != null ? "discharge" : nowRow?.level != null ? "level" : null);
  const col = parameter === "level" ? 1 : 2;
  const v = parameter ? (parameter === "level" ? nowRow?.level : nowRow?.discharge) ?? null : null;
  const t = nowRow?.at ? Date.parse(nowRow.at) : NaN;
  const copyAt = f?.fetchedAt ? Date.parse(f.fetchedAt) : null;
  const week: [number, number][] = [];
  let weekReadings = 0;
  if (parameter) {
    const recent = (f?.recent ?? []).map((r) => [Date.parse(r[0]), r[col]] as const).filter((r): r is readonly [number, number] => Number.isFinite(r[0]) && typeof r[1] === "number");
    const first = recent.length ? recent[0]![0] : Infinity;
    for (const r of f?.daily ?? []) {
      const d = Date.parse(`${r[0]}T12:00:00-08:00`), x = r[col];
      if (Number.isFinite(d) && typeof x === "number" && d < first && d >= now - WEEK) week.push([d, x]);
    }
    weekReadings = week.length;
    for (const r of recent) if (r[0] >= now - WEEK && r[0] <= now) week.push([r[0], r[1]]);
  }
  let forecast: CardModel["forecast"] = null, forecastOld: CardModel["forecastOld"] = null;
  const forecasts: CardModel["forecasts"] = [];
  if (parameter && f?.forecasts) {
    const order = [...(f.change?.models ?? []), ...MODELS, ...Object.keys(f.forecasts).sort()].filter((m, i, a) => a.indexOf(m) === i);
    const from = week.length ? week[week.length - 1]![0] : now;
    for (const m of order) {
      const run = f.forecasts[m];
      const s = run?.series;
      // (T1039, owner 2026-11-23) THE PAGE'S RUNS ARE THE ONES THE APP OFFERS (core `runOffered`): in the card's quantity, old
      // or not (a run past its working-day line is offered and said "likely out of date" by its `dueBy`, as the app says it)
      if (!run || !s?.at || !runOffered(s, parameter)) continue;
      // (T1854) B.C.'s own clock: the feed writes the zone, a file from before that has none
      const issued = run.issuedAt ? Date.parse(onBcClock(run.issuedAt)!) : NaN;
      if (!Number.isFinite(issued)) continue;
      const mid = parameter === "level" ? s.level_mid : s.mid;
      // the whole run from the last measured point on (T1039: never cut at 10 days; ELF runs 30 to 60)
      const points = s.at.map((a, i) => [Date.parse(a.length === 10 ? `${a}T12:00:00-08:00` : a), mid?.[i]] as const)
        .filter((p): p is readonly [number, number] => Number.isFinite(p[0]) && typeof p[1] === "number" && Number.isFinite(p[1]) && p[0] >= from)
        .map((p) => [p[0], p[1]] as [number, number]);
      if (!points.length) continue;
      const run1 = { model: m, issuedAt: new Date(issued).toISOString(), issued: pacific(issued), dueBy: forecastDueBy(issued) };
      forecasts.push({ ...run1, points,
                       horizonDays: run.horizonDays ?? Math.max(1, Math.round((points[points.length - 1]![0] - now) / DAY)) });
      // THE SHARE CARD'S PICTURE (unchanged): its first current flow run, cut at 10 days; an old one is said, not drawn
      // (T2213) nor where a dam's releases can't be told, by the page's own rule (`useGaugeOutlook`): below any other dam the run is drawn, and the foot names the dam
      // and never one a reader has to ask for (core `forecastDrawn`): the low-water one and our own
      if (parameter !== "discharge" || forecast || row?.dam?.warns === "no" || m === "ELF" || m === OWN_MODEL) continue;
      const drawn = points.filter((p) => p[0] <= now + PICTURE_DAYS * DAY);
      if (!drawn.length) continue;
      if (byWeekdays(issued, now) === "stale") { forecastOld ??= { model: m, issued: pacific(issued) }; continue; }
      forecast = { ...run1, points: drawn }; forecastOld = null;
    }
  }
  const unit = parameter === null ? null : parameter === "level" ? "m" : "m³/s";
  const current = v !== null && readingCurrent(nowRow?.at, now), rank = current ? nowRow?.percentile ?? null : null;
  // (T2213) as on the gauge's page: a level the tide moves stands by its average of 25 hours, and each tide crosses all five steps, so it has a plain
  // scale; so has a level that can't be told high or low
  const tidal = parameter === "level" && row?.tidal === true, recent = tidal ? f?.recent ?? [] : [];
  const average = tidal && rank !== null ? tidalMean(recent.map((r) => r[0]), recent.map((r) => r[1])) : null;
  const plain = tidal || (parameter === "level" && current && rank === null && !nowRow?.ice);
  const last = forecast ? forecast.points[forecast.points.length - 1]![0] : now;
  return {
    station, name, now, parameter,
    unit,
    reading: v,
    value: v === null ? null : `${figureIn(v, parameter ?? "discharge")} ${parameter === "level" ? "m" : "m³/s"}`,
    // the app's own line for a reading's standing (G28: the same words for "no record" too)
    // (T550) a reading past core's age line (`readingCurrent`) is not today's: no standing, the card's age line says when
    standing: !current ? null : nowRow?.ice ? ICE_LINE : standingLong(nowRow?.percentile ?? null, nowRow?.percentile == null ? null : standing(nowRow.percentile)),
    atMs: Number.isFinite(t) ? t : null,
    at: Number.isFinite(t) ? pacific(t) : null,
    fetchedAt: copyAt === null ? null : new Date(copyAt).toISOString(),
    stale: !Number.isFinite(t) || freshness(copyAt, now).state !== "live",
    week, weekReadings, forecast, forecasts, forecastOld,
    percentile: rank, average,
    // (T2118) where the app says that it is not sure of the forecast, the picture gives no "rises to 3×" either
    change: forecast && f?.change ? changeShortSure(f.change, localDate(now)) : null,
    big: parameter === "discharge" && forecast ? bigOf(row, now) : null, dam,
    normal: parameter && clim && !plain ? normalRange(clim[parameter], now - WEEK, Math.max(now, last)) : null,
  };
}

/** the finest run of round figures (1, 2 or 5 x 10^k) inside [lo, hi] that is at most `n` of them (at least two when the range allows) */
export function niceTicks(lo: number, hi: number, n: number): number[] {
  const mag = 10 ** Math.floor(Math.log10((hi - lo) / n)) / 10;
  let out: number[] = [];
  for (const k of [1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500]) {
    const step = k * mag;
    out = [];
    for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v / step) * step || 0);
    if (out.length <= n) break;
  }
  return out;
}

/**
 * (T2080, isbug-share-zero-1: "The scale of a flow never goes below 0, and it stays close to the reading") THE LOWEST AND HIGHEST VALUE OF THE
 * PLOT, with a little room. A flow that did not change gets a tenth of itself each way (0 to 0.1 for a dry creek), a level a metre. Only a
 * gauge whose own readings are below 0 (the tide turns the river) has a scale below 0.
 */
export function rangeOf(vals: number[], parameter: CardModel["parameter"]): [number, number] {
  const least = Math.min(...vals), most = Math.max(...vals), flow = parameter === "discharge";
  let lo = least, hi = most;
  if (hi - lo < 1e-9) { const room = flow ? Math.abs(least) * 0.1 || 0.1 : 1; lo -= room; hi += room; }
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  return [flow && least >= 0 ? Math.max(0, lo) : lo, hi];
}

/** a scale's number as long as "0.0006" still leaves the words beside it their room */
const SHORT = 6;
/**
 * (T2051, Dawson 2026-12-26, isbug-share-scale-1: "Each line of the scale has its own number") THE SCALE'S LINES AND NUMBERS, with the decimals
 * its step needs: `figure` rounds a reading, and wrote 0.003, 0.0035 and 0.004 as "0.003", "0.004", "0.004". Two lines where three have long numbers.
 */
export function scaleOf(lo: number, hi: number, most: number): [number, string][] {
  let out: [number, string][] = [];
  for (let n = most; n >= 2; n--) {
    const at = niceTicks(lo, hi, n), step = at.length > 1 ? at[1]! - at[0]! : hi - lo;
    let d = 0;
    while (d < 9 && at.some((v) => Math.abs(Number(v.toFixed(d)) - v) > step / 1000)) d++;
    out = at.map((v) => [v, String(Number(v.toFixed(d))).includes("e") ? v.toFixed(d) : String(Number(v.toFixed(d)))]);
    if (out.every(([, w]) => w.length <= SHORT)) break;
  }
  return out;
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => Math.round(a[i]! + (b[i]! - a[i]!) * t)) as unknown as Rgb;

/** (T2003) the week's line, as runs of indexes into `week`: each ends where the app's own chart breaks (`readingHoles`); every reading is in one */
export function weekRuns(m: Pick<CardModel, "week" | "weekReadings">): number[][] {
  const hole = readingHoles(m.week.map((p) => p[0]), m.week.map((p) => p[1]), m.weekReadings);
  const runs: number[][] = [];
  for (let i = 0; i < m.week.length; i++) {
    if (i === 0 || hole(i - 1, i)) runs.push([i]); else runs[runs.length - 1]!.push(i);
  }
  return runs;
}

/** "Chilliwack River at Vedder Crossing" as the river, and where on it the gauge stands ("Gauge at Vedder Crossing"); a name with no such word stays whole */
export function nameParts(name: string): { river: string; where: string | null } {
  const m = /^(.+?) (at|above|below|near) (.+)$/i.exec(name);
  return m ? { river: m[1]!, where: `Gauge ${m[2]!.toLowerCase()} ${m[3]}` } : { river: name, where: null };
}

/** how far back the picture looks and how far ahead: the app's own days chart (ui `standingChart.ts`), and the last 3 days where nothing is ahead */
const BACK = 0.8 * DAY, LAST = 3 * DAY, AHEAD_DAYS = 6;

/** the picture as a PNG (1200 x 630, indexed colour); `missing` = characters no face holds (drawn as "?") */
export async function drawCard(m: CardModel): Promise<{ png: Uint8Array; missing: string[] }> {
  const C = Object.fromEntries(Object.entries(CARD_COLOURS).map(([k, v]) => [k, hex(v)])) as Record<keyof typeof CARD_COLOURS, Rgb>;
  const card = C["color.ui.card"], ink = C["color.ui.ink"], sub = C["color.ui.sub"], line = C["color.ui.line"], rise = C["color.ui.rise"], water = C["color.ui.faint"];
  const cv = new Canvas(CARD_W, CARD_H, card);
  for (const c of Object.values(C)) cv.colour(c);   // theirs first: blended edges may fill the palette, and a late colour would be the nearest one
  const L = 54, R = CARD_W - 54;
  // the top right: the word and the number now, then what is coming
  const word = m.percentile === null ? null : standing(m.percentile), figures = m.average === null ? m.value : `${figureIn(m.average, "level")} m`, now0 = figures ? `${word ? `${bandShort(word)}, ` : ""}${figures}` : "No current reading";
  const coming = m.dam?.by ? W.bigRise(bcWeekdayAbbr(Date.parse(`${m.dam.by}T12:00:00-08:00`)))
    : m.big ? W.rising(m.big.up, m.big.to, bcWeekdayAbbr(Date.parse(`${m.big.day}T12:00:00-08:00`))) : null;
  const chips: [string, Rgb, Rgb][] = [[now0, word && word !== "no-record" ? C[FLOW[word]] : C["color.ui.tint"], word ? card : ink]];
  if (coming) chips.push([coming, mix(card, m.big && !m.big.up && !m.dam?.by ? ink : rise, 0.1), m.big && !m.big.up && !m.dam?.by ? ink : rise]);
  const chipW = Math.max(...chips.map(([w]) => measure("bold", w))) + 48;
  for (const [i, [words, ground, on]] of chips.entries()) {
    const y = 34 + i * 62;
    cv.fill(R - chipW, y, chipW, 54, ground);
    await text(cv, "bold", words, R - chipW + (chipW - measure("bold", words)) / 2, y + 38, on);
  }
  const { river, where } = nameParts(m.name), room = R - L - chipW - 32, title = wrap("title", river, room, 2);
  for (const [i, l] of title.entries()) await text(cv, "title", l, L, 82 + i * 56, ink);
  let low = 82 + (title.length - 1) * 56;
  if (where) { const w = wrap("small", where, room, 2); for (const [i, l] of w.entries()) await text(cv, "small", l, L, low + 42 + i * 34, sub); low += 42 + (w.length - 1) * 34; }

  // the chart: the last readings and the days ahead
  const fore = m.forecast?.points ?? [], held = m.week[m.week.length - 1]?.[0] ?? m.now;
  let end = held;
  for (let k = 0; k <= AHEAD_DAYS; k++) end = nextBcMidnight(end);
  const ahead = fore.filter((p) => p[0] > held && p[0] <= end), t0 = Math.max(held - (ahead.length ? BACK : LAST), m.week[m.weekReadings]?.[0] ?? 0), t1 = ahead.length ? ahead[ahead.length - 1]![0] : held + 0.2 * DAY;
  const past = m.week.map((p, i) => [p[0], p[1], i] as const).filter((p) => p[0] >= t0), vals = [...past.map((p) => p[1]), ...ahead.map((p) => p[1])];
  // the foot: when it was measured, and what a reader must know of this gauge
  const brand = "canifishthis.ca", year = m.atMs === null ? "" : localDate(m.atMs).slice(0, 4);
  await text(cv, "bold", brand, R - measure("bold", brand), CARD_H - 30, C["color.ui.accent"]);
  const why = m.dam ? (m.dam.kind === "weir" ? W.belowWeir : W.belowDam) : m.standing === ICE_LINE ? ICE_LINE
    : m.average !== null ? TIDAL_MEAN(figureIn(m.average, "level"), "m") : ahead.length ? "Dashed line: forecast." : m.forecastOld ? `Forecast ${CONDITIONS_WORDS.runOld}.` : `${W.noForecast}.`;
  const taken = m.atMs === null ? "The live feed has no reading for this gauge." : `${W.measuredAt(`${bcDayWords(m.atMs)}, ${year}, ${bcClockWords(m.atMs)}`)}${m.stale ? ` · ${MAY_BE_OLD}` : ""}`;
  const foot = wrap("small", m.atMs === null ? taken : `${taken}. ${why}`, R - L - measure("bold", brand) - 40, 2);
  for (const [i, l] of foot.entries()) await text(cv, "small", l, L, CARD_H - 30 - (foot.length - 1 - i) * 34, sub);
  const top = Math.max(low, 34 + chips.length * 62) + 62, base = CARD_H - 118 - (foot.length - 1) * 34;
  if (past.length) {
    const days = (m.normal ?? []).map((n) => [n[0], n.slice(1) as unknown as Band] as const);
    const near = days.reduce<(typeof days)[number] | null>((a, d) => (!a || Math.abs(d[0] - t0) < Math.abs(a[0] - t0) ? d : a), null), first = near?.[1] ?? null;
    // with a normal range: the five rows, as on the app's chart; without one the plain scale with its own numbers
    const plain = rangeOf(vals, m.parameter), bands = days.filter((d) => d[0] >= t0 - DAY && d[0] <= t1 + DAY);
    const floor = first ? Math.min(...vals, first[0] - OUTER * (first[1] - first[0]), ...bands.map((b) => b[1][0])) : plain[0];
    const most = first ? Math.max(...vals, first[4] + OUTER * (first[4] - first[3]), ...bands.map((b) => b[1][4])) : plain[1];
    const high = most + (first ? 0.08 * (most - floor) : 0);
    const y = (v: number) => base - (first ? rowOf(v, first, floor, high) / ROWS : (v - floor) / (high - floor || 1)) * (base - top);
    const names = (["much-above", "above", "normal", "below", "much-below"] as const), side = first ? Math.max(...names.map((n) => measure("small", bandShort(n)!))) + 40 : 130, x0 = L + side;
    const x = (t: number) => x0 + ((t - t0) / (t1 - t0 || 1)) * (R - x0), clamp = (px: number) => Math.max(x0, Math.min(R, px));
    if (first) {
      const row = (base - top) / ROWS;
      for (const [k, n] of names.entries()) {
        cv.fill(L, top + k * row + 3, 10, row - 6, C[FLOW[n]]);
        await text(cv, n === word ? "bold" : "small", bandShort(n)!, L + 24, top + (k + 0.5) * row + 10, n === word ? ink : sub);
      }
      const edge = (k: 0 | 1 | 3 | 4): Pt[] => bands.map((b) => [clamp(x(b[0])), y(b[1][k])] as Pt);
      fillBand(cv, edge(3), edge(1), top, base, C["color.flow.f4"], 0.15);
      const limits = new Float32Array(cv.w * cv.h);   // one mask for all that has one colour: a mask is as large as the picture
      for (const k of [0, 1, 3, 4] as const) stroke(cv, edge(k), 2, limits);
      cv.composite(limits, mix(card, water, 0.35));
    } else {
      if (m.unit) await text(cv, "small", m.unit, L, top - 14, sub);
      for (const [v, label] of scaleOf(floor, high, 3)) { cv.fill(x0, y(v), R - x0, 2, line); await text(cv, "small", label, x0 - 16 - measure("small", label), y(v) + 10, sub); }
    }
    // measured water is solid under a solid line; forecast water has stripes under a dashed one (so neither rests on colour alone)
    const ix = new Map(past.map((p) => [p[2], [x(p[0]), y(p[1])] as Pt]));
    const runs = weekRuns(m).map((r) => r.flatMap((i) => (ix.has(i) ? [ix.get(i)!] : []))).filter((r) => r.length);
    for (const r of runs) fillUnder(cv, r, base, water, 0.45);
    const at = [...ix.values()].pop()!, mask = new Float32Array(cv.w * cv.h);
    if (ahead.length) {
      const lead: Pt[] = [at, ...ahead.map((p) => [x(p[0]), y(p[1])] as Pt)];
      fillUnder(cv, lead, base, water, 0.34, (px, py) => (px + py) % 24 < 15);
      fillUnder(cv, lead, base, water, 0.12, (px, py) => (px + py) % 24 >= 15);
      stroke(cv, lead, 5, mask, [15, 10]);
    }
    for (const r of runs) stroke(cv, r.length > 1 ? r : [r[0]!, r[0]!], r.length > 1 ? 6 : 8, mask);
    stroke(cv, [at, at], 24, mask);
    cv.composite(mask, ink);
    cv.fill(at[0] - 1, top - 40, 3, base - top + 40, ink);
    cv.dot(at, 7, card);
    if (ahead.length) {
      const peak = ahead.reduce((a, p) => (p[1] > a[1] ? p : a));
      // the highest value, by name, where it is out of what is normal now
      if (first && peak[1] > first[3]) {
        const words = `${figureIn(peak[1], m.parameter ?? "discharge")} ${m.unit}`, w = measure("bold", words);
        await text(cv, "bold", words, Math.min(R - w, Math.max(at[0] + 170, x(peak[0]) - w / 2)), Math.max(top - 12, y(peak[1]) - 16), ink);
      }
    }
    cv.fill(x0, base, R - x0, 2, line);
    await text(cv, "bold", W.measured, at[0] - 14 - measure("bold", W.measured), top - 18, ink);
    if (ahead.length) await text(cv, "small", W.forecast, at[0] + 16, top - 18, sub);
    // the days under it: now, then each whole day at its noon; with nothing ahead, the days behind
    const nowL = Math.min(R - measure("bold", W.now), at[0] - measure("bold", W.now) / 2);
    let pen = ahead.length ? nowL + measure("bold", W.now) : x0;
    await text(cv, "bold", W.now, nowL, base + 38, ink);
    for (let d = nextBcMidnight(ahead.length ? held : t0); d + DAY / 2 < (ahead.length ? t1 : held); d = nextBcMidnight(d)) {
      const name = bcWeekdayAbbr(d + DAY / 2), w = measure("small", name), px = x(d + DAY / 2) - w / 2;
      if (px < pen + 12 || px + w > (ahead.length ? R : nowL - 12)) continue;
      await text(cv, "small", name, px, base + 38, sub); pen = px + w;
    }
  } else await text(cv, "small", "No readings in the last 7 days", L, (top + base) / 2, sub);
  return { png: await png(cv), missing: [...cv.missing] };
}

/**
 * WHAT THE GAUGE PAGE SHOWS (`feeds/cards/<station>.json`, written with the PNG): the card's facts in full, so the page
 * reads one small file and says exactly what the card says — the words chosen here, from core (standing.ts, change.ts), and
 * the page's age line written in the browser from core's own functions (freshness.ts, inlined by tools/seo `clientScript`)
 * out of the instants given: when the reading was taken and when the feed wrote our copy.
 */
export const FACTS_FORMAT = "gauge-card/1";
export function cardFacts(m: CardModel, drawnAt: Date): Record<string, unknown> {
  return {
    format: FACTS_FORMAT, station: m.station, name: m.name, drawnAt: drawnAt.toISOString(),
    parameter: m.parameter, unit: m.unit, reading: m.reading, value: m.value, standing: m.standing,
    at: m.atMs === null ? null : new Date(m.atMs).toISOString(), atText: m.at, fetchedAt: m.fetchedAt, staleAfterMs: STALE_AFTER.feed.ms,
    runOld: CONDITIONS_WORDS.runOld, mayBeOld: MAY_BE_OLD,
    week: m.week.map(([t, v]) => [t, v]),
    forecast: m.forecast && { ...m.forecast, attribution: ATTRIBUTION },
    forecasts: m.forecasts.map((r) => ({ ...r, attribution: ATTRIBUTION })),
    percentile: m.percentile,
    forecastOld: m.forecastOld,
    change: m.change,
    normal: m.normal,
  };
}

// ── the run ──────────────────────────────────────────────────────────────────────────────────────────────────────────
/** the slice of the R2 binding the card run uses (the real binding takes bytes as well as text) */
export interface CardBucket {
  get(key: string): Promise<{ text(): Promise<string> } | null>;
  put(key: string, body: string | Uint8Array, opts?: { httpMetadata?: { contentType?: string; cacheControl?: string } }): Promise<unknown>;
  delete(key: string): Promise<void>;
  list?(o: { prefix: string; cursor?: string; limit?: number }): Promise<{ objects: { key: string }[]; truncated: boolean; cursor?: string }>;
}
export interface IndexEntry {
  observedAt?: string | null; percentile?: number | null; parameter?: string | null;
  ahead?: Record<string, { discharge?: number | null; move?: number | null }> | null; change?: { ratio: number; day: string; percentile?: number | null; lowWater?: boolean } | null;
  tidal?: boolean; dam?: { kind: "dam" | "weir"; warns?: string } | null; warning?: { by: string } | null;
}
interface StationsFile { format: string; release: string; stations: { station: string; name: string; path: string }[] }
type State = Record<string, { s: string; t: string }>;

export interface CardRun {
  ok: boolean;
  listed: number;
  drawn: number;
  unchanged: number;
  failed: { station: string; error: string }[];
  /** stations whose name holds a letter no face has (drawn as "?") */
  missingGlyphs: Record<string, string[]>;
  /** why the climatology (normal range) could not be read this run: cards were drawn without the band */
  climate?: { error: string };
  error?: string;
  ms: number;
}

/** the pre-draw key: what the card shows can only have changed when this has */
export function cardSig(name: string, e: IndexEntry | undefined, forecastIssuedAt: string | null, now: number, indexAt: string | null = null): string {
  // (T622 G7) stale by the app's rule: OUR copy's age (the index's `fetchedAt`, written with the station files), not the reading's
  const t = e?.observedAt ? Date.parse(e.observedAt) : NaN;
  const stale = !Number.isFinite(t) || freshness(indexAt ? Date.parse(indexAt) : null, now).state !== "live";
  return JSON.stringify([CARD_REV, name, e?.observedAt ?? null, e?.percentile ?? null, e?.parameter ?? null, forecastIssuedAt, stale, dayOf(now), e?.change ? [e.change.day, standing(e.change.percentile ?? null)] : null, e?.dam?.kind ?? null, e?.warning?.by ?? null]);
}

export async function runCards(o: { fetch: Fetch; feed: Store; bucket: CardBucket; siteOrigin: string | null | undefined; now: Date; limit?: number;
                                    log?: (s: string) => void }): Promise<CardRun> {
  const started = Date.now(), now = o.now.getTime();
  const res: CardRun = { ok: false, listed: 0, drawn: 0, unchanged: 0, failed: [], missingGlyphs: {}, ms: 0 };
  const done = () => ({ ...res, ms: Date.now() - started });
  if (!o.siteOrigin) { res.error = "SITE_ORIGIN is not set: the worker does not know the site's gauge list"; return done(); }
  let list: StationsFile;
  try {
    const r = await o.fetch(`${o.siteOrigin}${STATIONS_PATH}`, { headers: { "User-Agent": "BC-FishRegs-Cards/1.0" } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    list = await r.json();
    if (list.format !== "gauge-stations/1" || !Array.isArray(list.stations)) throw new Error(`not a gauge-stations/1 file`);
  } catch (e) {
    res.error = `${o.siteOrigin}${STATIONS_PATH}: ${e instanceof Error ? e.message : String(e)}`;
    return done();
  }
  const indexText = await o.feed.get("index.json");
  if (indexText === null) { res.error = "feeds/live/index.json is missing"; return done(); }
  const index = JSON.parse(indexText) as { fetchedAt?: string | null; forecastIssuedAt?: string | null; stations?: Record<string, IndexEntry> };
  let state: State = {};
  const st = await o.bucket.get(CARD_STATE);
  if (st) state = JSON.parse(await st.text()) as State;
  const stations = list.stations.slice(0, o.limit ?? Infinity);
  res.listed = stations.length;
  const at = o.now.toISOString();
  // the climatology, read once and only when a card is to be drawn; kept for the listed stations (the rest is dropped)
  let climP: Promise<Map<string, Bands> | null> | undefined;
  const climate = () => climP ??= (async () => {
    try {
      const t = await o.feed.get("clim.json");
      if (t === null) throw new Error("feeds/live/clim.json is missing");
      const all = (JSON.parse(t) as { stations?: Record<string, Bands> }).stations;
      if (!all || typeof all !== "object") throw new Error("clim.json has no stations");
      return new Map(stations.flatMap(({ station }) => (all[station] ? [[station, all[station]!] as const] : [])));
    } catch (e) {
      res.climate = { error: e instanceof Error ? e.message : String(e) };
      return null;
    }
  })();
  // (T1337) the station files live in shards (gauges/shards.ts): each shard is read once for the run, not once per card
  const shardsFor = new StationShards(o.feed);
  await pool(stations, 6, async ({ station, name }) => {
    const sig = cardSig(name, index.stations?.[station], index.forecastIssuedAt ?? null, now, index.fetchedAt ?? null);
    if (state[station]?.s === sig) { res.unchanged++; return; }
    try {
      const bands = (await climate())?.get(station) ?? null;
      const text = await shardsFor.station(station);
      const m = cardModel(station, name, text === null ? null : (JSON.parse(text) as CardStation), now, bands, index.stations?.[station]);
      const card = await drawCard(m);
      if (card.missing.length) res.missingGlyphs[station] = card.missing;
      await o.bucket.put(`${CARDS_PREFIX}${station}.png`, card.png, { httpMetadata: { contentType: "image/png", cacheControl: CARD_CACHE } });
      await o.bucket.put(`${CARDS_PREFIX}${station}.json`, JSON.stringify(cardFacts(m, o.now)), { httpMetadata: { contentType: "application/json", cacheControl: CARD_CACHE } });
      state[station] = { s: sig, t: at };
      res.drawn++;
    } catch (e) {
      res.failed.push({ station, error: e instanceof Error ? e.message : String(e) });
    }
  });
  await o.bucket.put(CARD_STATE, JSON.stringify(state), { httpMetadata: { contentType: "application/json" } });
  res.ok = true;
  o.log?.(`  cards: ${res.drawn} drawn, ${res.unchanged} unchanged, ${res.failed.length} failed of ${res.listed} (${Date.now() - started} ms)`);
  return done();
}

/** (T1650) at most this share of the listed cards failing in one run is news, more is the owner's to act on */
export const FEW_CARDS_SHARE = 0.1;

/** a missing card the site's worker answered with the site card (written by the site worker, tools/seo legacy.ts) */
interface Missing { station: string; first: string; last: string; count: number }

/**
 * The digest lines for the card run and the cards the site found missing: one per station per first-seen (a marker
 * whose card has since been drawn is cleared, so a card that goes missing again is told again).
 */
export async function cardEvents(bucket: CardBucket, run: CardRun | null, known: (key: string) => boolean, at: string): Promise<FeedEvent[]> {
  const out: FeedEvent[] = [];
  const day = at.slice(0, 10);
  if (run && !run.ok) out.push({ key: `card-run:${day}:${run.error}`, kind: "card", title: `Gauge share cards not drawn: ${run.error}`,
    text: `The gauge run could not draw the share cards: ${run.error}. The cards already on R2 stay, older each run; a gauge without one shows the site card.`, at });
  if (run?.failed.length) out.push({ key: `card-failed:${day}:${run.failed.map((f) => f.station).join(",")}`, kind: "card",
    // (T1650) a few: the next run tries them again. A large share is a fault of the drawing itself
    ...(run.failed.length <= run.listed * FEW_CARDS_SHARE ? { need: "fyi" as const } : {}),
    title: `${run.failed.length} gauge share card(s) failed to draw`, text: run.failed.map((f) => `${f.station}: ${f.error}`).join("\n"), at });
  if (run?.climate?.error) out.push({ key: `card-clim:${day}:${run.climate.error}`, kind: "card", title: `Gauge share cards drawn without the normal range: ${run.climate.error}`,
    text: `The gauge run could not read the climatology (${run.climate.error}), so this run's cards show the readings and forecast but no normal-range band.`, at });
  const glyphs = Object.entries(run?.missingGlyphs ?? {});
  if (glyphs.length) out.push({ key: `card-glyphs:${glyphs.map(([s, c]) => s + c.join("")).join(",")}`, kind: "card",
    title: `${glyphs.length} gauge card(s) hold a letter the card face lacks (drawn as "?")`,
    text: `${glyphs.map(([s, c]) => `${s}: ${c.join(" ")}`).join("\n")}\nAdd the letters to TEXT in app/workers/feeds/tools/card_glyphs.py and rerun it.`, at });
  if (!bucket.list) return out;
  let state: State = {};
  const st = await bucket.get(CARD_STATE);
  if (st) state = JSON.parse(await st.text()) as State;
  let cursor: string | undefined;
  const keys: string[] = [];
  do {
    const r = await bucket.list({ prefix: MISSING_PREFIX, cursor, limit: 1000 });
    keys.push(...r.objects.map((x) => x.key));
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor && keys.length < 5000);
  for (const k of keys) {
    const o = await bucket.get(k);
    if (!o) continue;
    const m = JSON.parse(await o.text()) as Missing;
    if (state[m.station] && state[m.station]!.t > m.last) { await bucket.delete(k); continue; }   // drawn since: cleared
    const key = `card-missing:${m.station}:${m.first}`;
    if (known(key)) continue;
    out.push({ key, kind: "card", need: "fyi", title: `Gauge card missing: ${m.station} (the site card was shown)`,
      text: `/gauge/${m.station}/card.png had no card on R2 (${CARDS_PREFIX}${m.station}.png); the site's fixed card was served. ` +
            `Seen ${m.count} time(s), first ${m.first}, last ${m.last}. The gauge run draws a card for every station in the site's ${STATIONS_PATH}.`, at });
  }
  return out;
}
