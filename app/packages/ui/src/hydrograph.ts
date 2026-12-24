/**
 * The hydrograph, as arithmetic.
 *
 * Every number a chart needs — scales, ticks, path strings — is computed here, and the
 * component only draws the shapes it is handed. That is AGENTS.md rule 25 doing real work:
 * the phone renders these paths with react-native-svg, desktop renders the SAME paths with
 * DOM SVG, and there is no second chart to drift.
 *
 * It is also why there is no charting library. v1 needed chart.js plus a date adapter plus
 * a zoom plugin for one chart; the hydrograph is the only chart in this app and it is an
 * unusual one — a percentile envelope, a log axis, two year traces, forecast ribbons.
 * Generic chart APIs fight all four.
 */
import { clampDomain, layoutDayMarks, nearestIndex, niceTicks, type Band, type DayMarkIn, type DayMarkKind, type DayMarkOut,
         type Domain } from "@app/core";

export interface Box {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
}

/** (T604) the day-mark labels' type size, which `layoutDayMarks` measures against and the chart draws at */
export const MARK_FONT = 10;

/** (T564) round-figure ticks are core's now (the gauge page draws its chart with the same function); kept exported here */
export { niceTicks };

/**
 * (T920, layout D) the value labels sit INSIDE the plot on its right (the renderer's), so the plot runs the card's width:
 * 4 px either side keeps a line's stroke whole; the 44 px top band (T1395: the zoom buttons are drawn 44 x 44) holds the unit, the read-out and the zoom buttons.
 */
export const DEFAULT_BOX: Box = {
  width: 320, height: 200, padLeft: 4, padRight: 4, padTop: 44, padBottom: 24,
};

export interface Tick {
  value: number;
  at: number;
  label: string;
  /** How the label hangs off `at`: an x label at either end of the plot hangs inward, so it is not cut. */
  anchor?: "start" | "middle" | "end";
}

export interface Envelope {
  /** Which band this is, so a drawer never guesses from its place in the list (one may be absent). */
  band: "wide" | "middle";
  /** Filled band between two percentile traces, as an SVG path. */
  d: string;
  from: number;
  to: number;
}

/**
 * The forecast, as shapes — drawn to the RIGHT of the observations on the same axis.
 *
 * A separate field rather than more points on `line`, because a prediction and a
 * measurement must never be one stroke. The band is the model's own min-to-max spread; the
 * line is the number the model is asked for (highest for a flood model, lowest for a
 * low-flow one), and `at` is where the observations stop and the model starts.
 */
export interface ForecastShape {
  /** (T895) the model's name, for its colour token and its dash; null when the caller did not say which model ran */
  key: string | null;
  /** The model's published bounds, as a filled ribbon. Empty when it published none. */
  band: string;
  /** The forecast trace itself — every step, never two points. */
  line: string;
  /** x of the boundary between what happened and what is expected. */
  at: number;
  /** The last forecast point, for a label at the end of the ribbon. */
  end: { x: number; y: number } | null;
}

/** (T377) Another model's run drawn beside the chosen one: its trace alone (no ribbon), from the last observation. */
export interface AlsoForecastShape {
  /** the model's name, for its legend entry and its dash */
  key: string;
  line: string;
  end: { x: number; y: number } | null;
}

export interface Hydrograph {
  box: Box;
  /** Observed values, in whatever quantity the series is about. */
  line: string;
  /**
   * Earlier years of the same record, on the same day index — one path each.
   *
   * NOT part of `envelopes`. A band is every year pooled and has no shape in time; these
   * are individual years, and the difference is the whole question a reader is asking when
   * they wonder whether last summer was like this one.
   */
  priorYears: readonly { year: number; d: string }[];
  /** x of today, for the rule that separates the record from the forecast. */
  todayX: number | null;
  /**
   * (T604) THE DAY MARKS, each rule with its label already placed (`layoutDayMarks`, one layout for web and phone): today,
   * the Conditions day asked (T567) and the regulations day (T582), those that are on the plot. Empty on Now/Change with
   * no regulations day.
   */
  marks: readonly DayMarkOut[];
  /** Nested percentile bands, widest first, so they can be drawn in order. */
  envelopes: readonly Envelope[];
  /** The median trace. */
  median: string;
  yTicks: readonly Tick[];
  xTicks: readonly Tick[];
  /** Where "now" sits, for the marker and the vertical rule. */
  now: { x: number; y: number } | null;
  /** The model run past today, or null outside every model's season. */
  forecast: ForecastShape | null;
  /** (T377) the other models drawn at once, each its trace alone; empty when one model (or none) is drawn. */
  alsoForecasts: readonly AlsoForecastShape[];
  /** True when the y scale is logarithmic — a whole year of flow spans two orders. */
  log: boolean;
  /** (T1043) What set the y range (`ScaleSource`). */
  scale: ScaleSource;

  /**
   * The chart's whole time extent (record + forecast) and the window on screen, epoch ms. Null when the series
   * carries no stamps (an index-laid chart cannot zoom).
   */
  full: Domain | null;
  view: Domain | null;
  /** The plot's rectangle — the data is clipped to it when the window is narrower than the record. */
  plot: { x: number; y: number; width: number; height: number };
  /** The sample nearest the asked-for instant (`BuildInput.probe`), placed; null when nothing is near. */
  probe: Probe | null;
  /** (T1684) The newest reading on screen, placed; null: none, or no clock. */
  newest: Probe | null;
  /** (T1684) The instants on screen that hold a value (readings, then the forecast's steps), in order: what the date bar steps along. */
  samples: readonly number[];
}

/** A sample under a finger or a pointer — a measurement or a forecast step, never a gap. */
export interface Probe {
  x: number;
  y: number;
  t: number;
  value: number;
  kind: "reading" | "forecast";
  /** The record's median for that sample's date, where there is a band. */
  median: number | null;
}

/** Within this many px of the plot's edge, an x label hangs inward rather than centring off the frame. */
const EDGE = 24;

/** (T1842) Under 0.01 only a log axis stands (`minSpan` keeps a straight one coarser): one figure, or 0.001 and 0.005 both read "0" and "0.01". */
const fmt = (v: number): string =>
  v > 0 && v < 0.01 ? String(Number(v.toPrecision(1))) : v >= 1000 ? `${Math.round(v / 100) / 10}k`
    : v >= 100 ? String(Math.round(v))
      : v >= 10 ? String(Math.round(v * 10) / 10)
        : String(Math.round(v * 100) / 100);

/** The finest step `fmt` can write at `v`'s size: two ticks closer than this read the same ("0.59", "0.59"). */
const fmtStep = (v: number): number => (v >= 1000 ? 100 : v >= 100 ? 1 : v >= 10 ? 0.1 : 0.01);

/** How many gridlines a linear axis asks `niceTicks` for. */
const Y_TICKS = 4;

/**
 * (T1043) THE SMALLEST LINEAR AXIS: `Y_TICKS` of `fmt`'s finest steps, widened about the middle (never below 0 where nothing drawn is). Capilano's
 * level moved 0.01 m in 72 h, so `niceTicks` stepped 0.005 and `fmt` wrote "0.59 0.59 0.6 0.6". Every station, either
 * quantity: a span this wide steps at least one `fmtStep`, so no two gridlines carry the same label. A flat record draws
 * as a near-flat line, which is what it is.
 */
export function minSpan(lo: number, hi: number): [number, number] {
  // the step at the top the axis will END at (widening can carry 9.99 past 10, where `fmt` writes tenths), and 1% over, so
  // `niceTicks`' span / count never lands a float's hair under one step and picks the decade below
  const step = Math.max(fmtStep(Math.abs(hi)), fmtStep(Math.abs(hi) + (Y_TICKS * fmtStep(Math.abs(hi))) / 2));
  const want = Y_TICKS * step * 1.01;
  if (hi - lo >= want) return [lo, hi];
  const mid = (lo + hi) / 2 - want / 2, from = lo < 0 ? mid : Math.max(0, mid);
  return [from, from + want];
}

/**
 * (T1043) THE YEAR'S RANGE, for a bandless 72 h chart's scale (`BuildInput.scaleTo`): the 5th to the 95th percentile of
 * everything the Year view draws as values (this year and the earlier years), so one storm day does not set the axis
 * (Capilano's level year runs 0.52 to 2.96 m; its 72 h moved 0.017 m). The chart always holds its own 72 h values and
 * today's reading as well (`buildHydrograph` widens to them). Null when the year holds no value at all.
 */
const YEAR_SCALE_PCT = [0.05, 0.95] as const;
export function yearScale(year: { values: readonly (number | null)[];
                                  priorYears?: readonly { values: readonly (number | null)[] }[] } | null):
  { lo: number; hi: number } | null {
  if (!year) return null;
  const all: number[] = [];
  for (const vs of [year.values, ...(year.priorYears ?? []).map((y) => y.values)])
    for (const v of vs) if (v !== null && Number.isFinite(v)) all.push(v);
  if (!all.length) return null;
  all.sort((a, b) => a - b);
  const at = (p: number) => all[Math.round(p * (all.length - 1))]!;
  return { lo: at(YEAR_SCALE_PCT[0]), hi: at(YEAR_SCALE_PCT[1]) };
}

/** (T1684) Two daily averages further apart than this have a day between them that nobody measured. */
const DAY_HOLE_MS = 36 * 3_600_000;

/** (T1684) How long a hole must be to break the line: three hours, or four of the station's own usual steps where it reports less often. */
function holeAfter(stamps: readonly number[], vals: readonly (number | null)[], from: number): number {
  const at = stamps.filter((_, i) => i >= from && vals[i] != null);
  const steps = at.slice(1).map((t, i) => t - at[i]!).sort((a, b) => a - b);
  return Math.max(GAP_MS, GAP_STEPS * (steps[Math.floor(steps.length / 2)] ?? 0));
}

/** Log ticks: every 1, 2, 5 within the decades the data spans. */
export function logTicks(lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) {
    for (const m of [1, 2, 5]) {
      const v = m * 10 ** e;
      if (v >= lo && v <= hi) out.push(v);
    }
  }
  return out;
}

/** The most numbers a log axis carries. */
const LOG_TICKS = 7;

/**
 * (T1684) A LOG AXIS'S NUMBERS, over its whole height: every second (or third) of the 1, 2, 5 steps where there are too many, never the
 * lowest few alone (a flood peak had no number beside it). A zoomed window that holds fewer than two of them is numbered evenly.
 */
export function logAxis(lo: number, hi: number): number[] {
  const all = logTicks(lo, hi);
  if (all.length < 2) {
    const said = new Set<string>();
    return niceTicks(lo, hi, Y_TICKS).filter((v) => v > 0 && !said.has(fmt(v)) && !!said.add(fmt(v)));
  }
  const every = Math.ceil(all.length / LOG_TICKS);
  // by threes the steps kept are the whole decades (1, 10, 100)
  const from = every % 3 === 0 ? Math.max(0, all.findIndex((v) => Number.isInteger(Math.round(Math.log10(v) * 1e6) / 1e6))) % every : 0;
  return all.filter((_, i) => i % every === from);
}

/** (T1684) The shortest hole in the readings that breaks the line, and how many of the station's usual steps it must be. */
const GAP_MS = 3 * 3_600_000, GAP_STEPS = 4;

export interface BuildInput {
  /** Observed values, evenly spaced. */
  values: readonly (number | null)[];
  /** Percentile bands aligned to `values`, or one band repeated for a short span. */
  bands: readonly (Band | null)[];
  /** Labels for the x axis, evenly spaced across the series. */
  xLabels: readonly string[];
  /** Index of "now" within `values`; -1 for none. */
  nowIndex?: number;
  /**
   * The reading to MARK, when it is not one of `values`.
   *
   * The seasonal chart has no observations at all — it is a year of envelope with today on
   * it — so the dot cannot be read out of the series. Supplying it explicitly is the
   * difference between marking today and marking the last element of an array of nulls.
   */
  nowValue?: number | null;
  /**
   * The model run, as a SERIES on its own time axis.
   *
   * `at` here are the same kind of stamps as the observations', so the two are laid out
   * against one clock rather than against each other's index — which is what lets an
   * hourly ten-day CLEVER run and a daily thirty-day ELF run share the frame with a
   * half-hourly observation series without either being stretched.
   *
   * Steps at or before the last observation are DROPPED, not drawn: both models publish
   * their own hindcast, and a model's opinion about yesterday laid over the measurement of
   * yesterday is two lines claiming the same thing.
   */
  forecast?: { key?: string | null;
               at: readonly string[];
               mid: readonly (number | null)[];
               lo: readonly (number | null)[];
               hi: readonly (number | null)[] } | null;
  /**
   * (T377) OTHER MODELS DRAWN AT ONCE: each one's steps, laid on the same clock and inside the same scale as `forecast`
   * (its hindcast dropped the same way), drawn as a trace alone — the ribbon stays the chosen model's.
   */
  alsoForecasts?: readonly { key: string; at: readonly string[]; mid: readonly (number | null)[] }[];
  /** Observation stamps, for laying the forecast on the same clock. */
  at?: readonly string[];
  /**
   * (T1684) From this index on the stamps are readings as they came (30 minutes apart): a hole of several hours between two breaks the
   * line, since nothing was measured there. Absent: the line breaks at a null alone.
   */
  readingsFrom?: number;
  /** Earlier years of the same record, aligned to `values` by index. */
  priorYears?: readonly { year: number; values: readonly (number | null)[] }[];
  log?: boolean;
  box?: Box;
  /** The window of time to draw (zoom). Absent: the whole extent. Ignored without stamps. */
  domain?: Domain | null;
  /** An instant to read out (the finger, the pointer). */
  probe?: number | null;
  /**
   * Time ticks for a window. With stamps this replaces `xLabels`' even spread, so a zoomed axis names the days
   * actually on screen.
   */
  ticks?: ((view: Domain) => readonly { t: number; label: string }[]) | null;
  /** (T567, T604) The days to mark besides today: where each falls on the clock (epoch ms), its words, and whose it is. */
  days?: readonly { at: number; label: string; kind: "conditions" | "regs" }[];
  /**
   * (T1043, owner 2026-11-23: "the scale of the chart should use the year data if not enough histroical data exists")
   * THE RANGE A BANDLESS CHART IS SCALED TO: the quantity's past-year values (what the Year view draws), low and high.
   * Read only when no band is on screen; a chart with a band keeps its own scale. Null or absent: none to hand.
   */
  scaleTo?: { lo: number; hi: number } | null;
}

/**
 * (T1043) WHAT SET A LINEAR AXIS'S RANGE: the normal band on screen (`band`), the year's values for a chart with no band
 * (`year`, `BuildInput.scaleTo`), or neither (`reading`: the drawn values alone, `minSpan` the last step). A log axis is `log`.
 */
export type ScaleSource = "band" | "year" | "reading" | "log";

/**
 * Build every path and tick for one hydrograph.
 *
 * The y range always includes the normal band, not just the observations — a reading far
 * below the 10th percentile is the whole story, and a chart scaled only to the observed
 * values hides it by filling the frame.
 */
export function buildHydrograph(input: BuildInput): Hydrograph {
  const box = input.box ?? DEFAULT_BOX;
  const { width, height, padLeft, padRight, padTop, padBottom } = box;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;
  const vals = input.values;
  const bands = input.bands;
  const log = input.log ?? false;
  // An earlier year runs the whole year (a spot's lead-up reads last December out of it, S1); the chart's frame is
  // `values`, so each is cut to it here, before it can scale the axis or draw past the edge.
  const prior = (input.priorYears ?? []).map((y) => ({ year: y.year, values: y.values.slice(0, vals.length) }));

  // THE TWO SERIES SHARE ONE CLOCK. Observations run from the first stamp to the last;
  // the forecast continues past it. Everything below positions on time, not on index.
  const stamps = (input.at ?? []).map((t) => Date.parse(t));
  const t0 = stamps.length && Number.isFinite(stamps[0]!) ? stamps[0]! : 0;
  const t1 = stamps.length && Number.isFinite(stamps[stamps.length - 1]!)
    ? stamps[stamps.length - 1]! : t0 + 1;

  // A model's own hindcast is dropped: it overlaps the record, and two lines claiming
  // yesterday is one more than there is evidence for.
  const rawFc = input.forecast ?? null;
  const ahead = rawFc
    ? rawFc.at.map((t, i) => ({ t: Date.parse(t), mid: rawFc.mid[i] ?? null,
                                lo: rawFc.lo[i] ?? null, hi: rawFc.hi[i] ?? null }))
        .filter((p) => Number.isFinite(p.t) && p.t > t1 && p.mid !== null)
    : [];
  const fc = ahead.length ? ahead : null;
  // (T377) the other models' steps past the record, the same way
  const also = (input.alsoForecasts ?? []).map((a) => ({
    key: a.key,
    pts: a.at.map((t, i) => ({ t: Date.parse(t), mid: a.mid[i] ?? null }))
      .filter((p): p is { t: number; mid: number } => Number.isFinite(p.t) && p.t > t1 && p.mid !== null && Number.isFinite(p.mid)),
  })).filter((a) => a.pts.length > 0);
  const tEnd = Math.max(fc ? fc[fc.length - 1]!.t : t1, ...also.map((a) => a.pts[a.pts.length - 1]!.t));

  // THE WINDOW (zoom). Only a stamped series is laid out on time, so only it can be windowed.
  const timed = stamps.length === vals.length && vals.length > 1 && stamps.every(Number.isFinite);
  const full: Domain | null = timed ? { t0, t1: Math.max(tEnd, t0 + 1) } : null;
  const view: Domain | null = full ? (input.domain ? clampDomain(input.domain, full) : full) : null;
  const windowed = !!(full && view && (view.t0 > full.t0 || view.t1 < full.t1));
  /** Does an instant fall in the window? Everything does when the whole extent is on screen. */
  const seen = (t: number) => !windowed || (t >= view!.t0 && t <= view!.t1);
  const seenAt = (i: number) => !windowed || seen(stamps[i]!);

  let lo = Infinity;
  let hi = -Infinity;
  // A ZOOMED CHART SCALES TO WHAT IS ON SCREEN: a fortnight of summer low water under the whole freshet's axis is
  // a flat line, which is what the reader zoomed in to get away from.
  vals.forEach((v, i) => {
    if (v !== null && Number.isFinite(v) && seenAt(i)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  });
  // THE FORECAST IS INSIDE THE SCALE. A flood outlook that runs off the top of the frame is
  // the one case where the chart most needs to be readable, and clipping it would show a
  // line leaving the picture with no indication of where it was going.
  for (const p of (fc ?? []).filter((q) => seen(q.t)))
    for (const v of [p.lo, p.mid, p.hi])
      if (v !== null && Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (const a of also) for (const p of a.pts) if (seen(p.t)) { lo = Math.min(lo, p.mid); hi = Math.max(hi, p.mid); }
  const nowI = input.nowIndex ?? vals.length - 1;
  if (input.nowValue !== null && input.nowValue !== undefined && Number.isFinite(input.nowValue)
      && (nowI < 0 || nowI >= vals.length || seenAt(nowI))) {
    lo = Math.min(lo, input.nowValue); hi = Math.max(hi, input.nowValue);
  }
  // Earlier years scale the axis too. A previous year that ran twice as high as this one is
  // exactly what the reader is here to see, and clipping it would hide the comparison.
  for (const y of prior)
    y.values.forEach((v, i) => {
      if (v !== null && Number.isFinite(v) && seenAt(i)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    });
  let banded = false;
  for (const [i, b] of bands.entries()) {
    if (!b || (i < vals.length && !seenAt(i))) continue;
    banded = true;
    lo = Math.min(lo, b[0]);
    hi = Math.max(hi, b[4]);
  }
  // (T1043) NO BAND ON SCREEN: the year's own values set the scale, so a wiggle of a centimetre is drawn as one, not as
  // spikes across the whole plot (Capilano at Canyon's level: two years of record, no band)
  const scaleTo = input.scaleTo;
  const byYear = !banded && !log && !!scaleTo && Number.isFinite(scaleTo.lo) && Number.isFinite(scaleTo.hi);
  if (byYear) { lo = Math.min(lo, scaleTo!.lo); hi = Math.max(hi, scaleTo!.hi); }
  const scale: ScaleSource = log ? "log" : banded ? "band" : byYear ? "year" : "reading";
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) { lo = 0; hi = 1; }
  if (hi === lo) hi = lo + 1;
  if (log) {
    lo = Math.max(lo * 0.85, hi / 3000);
  } else {
    const pad = (hi - lo) * 0.18;
    lo = lo < 0 ? lo - pad : Math.max(0, lo - pad);   // (T1684) a level below its gauge's zero is drawn, not run off the bottom
    hi += pad * 0.4;
    [lo, hi] = minSpan(lo, hi);
  }

  const L0 = log ? Math.log10(Math.max(lo, 1e-6)) : lo;
  const L1 = log ? Math.log10(hi) : hi;
  const y = (v: number): number =>
    padTop + innerH - (((log ? Math.log10(Math.max(v, 10 ** L0)) : v) - L0) / (L1 - L0)) * innerH;
  // TIME IS THE X AXIS, so an hourly forecast and a daily record land where they belong.
  // Falls back to index when the caller passed no stamps, which keeps every existing chart
  // laid out exactly as it was.
  const v0 = view ? view.t0 : t0;
  const span = Math.max(1, (view ? view.t1 : tEnd) - v0);
  const xAt = (t: number): number => padLeft + ((t - v0) / span) * innerW;
  const obsW = tEnd > t1 ? xAt(t1) - padLeft : innerW;
  const x = (i: number): number =>
    stamps.length === vals.length && vals.length > 1
      ? xAt(stamps[i] ?? t0)
      : padLeft + (vals.length > 1 ? (i / (vals.length - 1)) * obsW : obsW / 2);

  const pt = (i: number, v: number): string => `${x(i).toFixed(1)},${y(v).toFixed(1)}`;

  // Observed. A null is a gap in the record, so the line breaks rather than inventing one.
  const segments: string[] = [];
  let run: string[] = [];
  let before = -1;   // the last index with a value
  const holes = timed && input.readingsFrom !== undefined ? holeAfter(stamps, vals, input.readingsFrom) : Infinity;
  // one reading alone between two holes is a dot (the stroke's round end), not nothing
  const close = () => {
    if (run.length > 1) segments.push(`M${run.join("L")}`);
    else if (run.length === 1 && holes !== Infinity) segments.push(`M${run[0]}L${run[0]}`);
    run = [];
  };
  vals.forEach((v, i) => {
    if (v === null || !Number.isFinite(v)) { close(); return; }
    // a day missing from the daily averages is a hole too: they stand a day apart
    if (before >= 0 && stamps[i]! - stamps[before]! > (before >= (input.readingsFrom ?? 0) ? holes : Math.max(holes, DAY_HOLE_MS))) close();
    run.push(pt(i, v));
    before = i;
  });
  close();

  const trace = (pick: (b: Band) => number): string[] =>
    bands.map((b, i) => (b ? pt(i, pick(b)) : "")).filter(Boolean);

  const envelope = (band: Envelope["band"], a: (b: Band) => number, z: (b: Band) => number): Envelope | null => {
    const top = trace(a);
    const bottom = trace(z);
    if (top.length < 2 || bottom.length < 2) return null;
    return { band, d: `M${top.join("L")}L${[...bottom].reverse().join("L")}Z`, from: 0, to: 1 };
  };

  const envelopes = [
    envelope("wide", (b) => b[4], (b) => b[0]),   // 10th - 90th
    envelope("middle", (b) => b[3], (b) => b[1]),   // the middle half
  ].filter((e): e is Envelope => e !== null);

  /** One path per earlier year, broken wherever that year has a gap. */
  const priorYears = prior.map((y) => {
    const segs: string[] = [];
    let run: string[] = [];
    y.values.forEach((v, i) => {
      if (v === null || !Number.isFinite(v)) {
        if (run.length > 1) segs.push(`M${run.join("L")}`);
        run = [];
      } else run.push(pt(i, v));
    });
    if (run.length > 1) segs.push(`M${run.join("L")}`);
    return { year: y.year, d: segs.join("") };
  }).filter((y) => y.d !== "");

  const medianPts = trace((b) => b[2]);
  const yValues = log ? logAxis(10 ** L0, 10 ** L1) : niceTicks(lo, hi, Y_TICKS);

  const nowIndex = nowI;
  const nowValue = input.nowValue ?? (nowIndex >= 0 ? vals[nowIndex] ?? null : null);
  /** Inside the plot, horizontally — a mark off the window is not drawn at its edge. */
  const onPlot = (px: number) => px >= padLeft - 0.5 && px <= width - padRight + 0.5;

  /**
   * The forecast, drawn as the model published it.
   *
   * It used to be one point: the summary layer carries a single value per station, so the
   * "ribbon" was a straight line from today to a dot at the frame edge and the band a
   * TRIANGLE. This is the model's own output — 240 hourly steps for a CLEVER run, 30 daily
   * ones for ELF — laid on the same clock as the record, so the shape on screen is the
   * shape the Centre published.
   *
   * The ribbon starts at the last OBSERVATION rather than at the first forecast step, so
   * there is no gap between what happened and what is expected.
   */
  const forecast: ForecastShape | null = fc ? (() => {
    const x0 = xAt(t1);
    const y0 = nowValue !== null ? y(nowValue) : y(fc[0]!.mid!);
    const line = [`${x0.toFixed(1)},${y0.toFixed(1)}`,
                  ...fc.map((p) => `${xAt(p.t).toFixed(1)},${y(p.mid!).toFixed(1)}`)];
    const withBounds = fc.filter((p) => p.lo !== null && p.hi !== null);
    const top = withBounds.map((p) => `${xAt(p.t).toFixed(1)},${y(p.hi!).toFixed(1)}`);
    const bottom = withBounds.map((p) => `${xAt(p.t).toFixed(1)},${y(p.lo!).toFixed(1)}`);
    const lastPoint = fc[fc.length - 1]!;
    return {
      key: rawFc!.key ?? null,
      band: top.length > 1
        ? `M${x0.toFixed(1)},${y0.toFixed(1)}L${top.join("L")}` +
          `L${[...bottom].reverse().join("L")}Z`
        : "",
      line: `M${line.join("L")}`,
      at: x0,
      end: { x: xAt(lastPoint.t), y: y(lastPoint.mid!) },
    };
  })() : null;

  const alsoForecasts: AlsoForecastShape[] = also.map((a) => {
    const x0 = xAt(t1);
    const y0 = nowValue !== null ? y(nowValue) : y(a.pts[0]!.mid);
    const last = a.pts[a.pts.length - 1]!;
    return { key: a.key, end: { x: xAt(last.t), y: y(last.mid) },
             line: `M${[`${x0.toFixed(1)},${y0.toFixed(1)}`, ...a.pts.map((p) => `${xAt(p.t).toFixed(1)},${y(p.mid).toFixed(1)}`)].join("L")}` };
  });

  // (T604) THE DAY MARKS and where their labels go: one layout (core `layoutDayMarks`) for web and phone
  const todayAt = nowIndex >= 0 && nowIndex < vals.length && onPlot(x(nowIndex)) ? x(nowIndex) : null;
  const wanted: DayMarkIn[] = [];
  if (todayAt !== null) wanted.push({ x: todayAt, text: "Today", kind: "today" });
  const dayAt = new Set<number>();
  for (const d of stamps.length === vals.length ? input.days ?? [] : []) {
    if (dayAt.has(d.at) || !onPlot(xAt(d.at))) continue;
    dayAt.add(d.at);   // the same day twice (Conditions and regulations) is one mark, the Conditions one
    wanted.push({ x: xAt(d.at), text: d.label, kind: d.kind as DayMarkKind });
  }
  const marks = layoutDayMarks({ plot: { x: padLeft, width: innerW }, top: padTop + MARK_FONT - 1, rowHeight: MARK_FONT + 2,
                                 fontSize: MARK_FONT, marks: wanted });

  return {
    box,
    line: segments.join(""),
    envelopes,
    median: medianPts.length > 1 ? `M${medianPts.join("L")}` : "",
    yTicks: yValues.map((v) => ({ value: v, at: y(v), label: fmt(v) })),
    // Spread across the WHOLE frame when a forecast extends it, so the last label is not
    // stranded halfway with a third of the chart unlabelled to its right.
    xTicks: view && input.ticks
      ? input.ticks(view).map((k, i) => {
          const at = xAt(k.t);
          const anchor = at <= padLeft + EDGE ? "start" as const
            : at >= width - padRight - EDGE ? "end" as const : "middle" as const;
          return { value: i, at, label: k.label, anchor };
        }).filter((k) => onPlot(k.at))
      : input.xLabels.map((label, i) => ({
          value: i,
          at: padLeft + (input.xLabels.length > 1
            ? (i / (input.xLabels.length - 1)) * innerW : 0),
          label,
        })),
    now: nowValue !== null && onPlot(x(nowIndex)) ? { x: x(nowIndex), y: y(nowValue) } : null,
    priorYears,
    // TODAY IS A RULE OF ITS OWN, drawn whether or not a forecast follows it. On the
    // seasonal chart the record simply stops there and the rest of the frame is band —
    // without the rule a reader cannot tell where the measuring ended and the season's
    // shape took over.
    marks,
    todayX: nowIndex >= 0 && nowIndex < vals.length && onPlot(x(nowIndex)) ? x(nowIndex) : null,
    forecast,
    alsoForecasts,
    log,
    scale,
    full,
    view,
    plot: { x: padLeft, y: padTop, width: innerW, height: innerH },
    probe: probeOf(),
    newest: newestOf(),
    samples: view ? [...stamps.filter((t, i) => vals[i] != null && Number.isFinite(vals[i]!) && seen(t)),
                     ...(fc ?? []).map((p) => p.t).filter(seen)] : [],
  };

  function newestOf(): Probe | null {
    if (!view) return null;
    for (let i = vals.length - 1; i >= 0; i--) {
      const v = vals[i];
      if (v == null || !Number.isFinite(v) || !seenAt(i)) continue;
      return { x: x(i), y: y(v), t: stamps[i]!, value: v, kind: "reading", median: bands[i]?.[2] ?? null };
    }
    return null;
  }

  /**
   * THE SAMPLE UNDER THE FINGER: the nearest measurement or forecast step to the asked-for instant, within a
   * twentieth of the window — a finger over a gap reads nothing rather than the far side of it.
   */
  function probeOf(): Probe | null {
    const t = input.probe;
    if (t == null || !Number.isFinite(t) || !view) return null;
    const near = (view.t1 - view.t0) / 20;
    const i = nearestIndex(stamps, t, (k) => vals[k] != null && Number.isFinite(vals[k]!) && seenAt(k), near);
    // Inside the forecast's own span its sparse steps are each the nearest thing to read: no gap rule there.
    const inFc = !!fc && t >= fc[0]!.t && t <= fc[fc.length - 1]!.t;
    const fi = fc ? nearestIndex(fc.map((p) => p.t), t, (k) => seen(fc[k]!.t), inFc ? Infinity : near) : -1;
    const di = i >= 0 ? Math.abs(stamps[i]! - t) : Infinity;
    const df = fi >= 0 ? Math.abs(fc![fi]!.t - t) : Infinity;
    if (di === Infinity && df === Infinity) return null;
    if (di <= df) {
      const v = vals[i]!;
      const b = bands[i] ?? null;
      return { x: x(i), y: y(v), t: stamps[i]!, value: v, kind: "reading", median: b ? b[2] : null };
    }
    const p = fc![fi]!;
    return { x: xAt(p.t), y: y(p.mid!), t: p.t, value: p.mid!, kind: "forecast", median: null };
  }
}
