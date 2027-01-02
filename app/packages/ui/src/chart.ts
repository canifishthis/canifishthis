/**
 * THE FLOW CHART AS A VIEW: its shape at the size it is drawn, the window of time on screen, and the value under the
 * reader's finger (owner 2026-10-21: "the plot doesnt scale to fill page", "zoom and look at data better").
 *
 * The chart was built once, at a fixed 320 × 190 box, and stretched — so on a desktop column it was a postage stamp
 * with 9-px labels in the middle of a white field. Now the component MEASURES its width and this builds the paths for
 * exactly that box, so text stays text-sized at every width.
 *
 * Every decision is core's (`chartZoom.ts`: what a zoom, a pan and a nearest sample are; `conditions.ts`: the words)
 * or `buildHydrograph`'s; this holds the state and hands the component actions that only take measurements.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { bcHour, bcMidnight, FORECAST_DASH, forecastDash, OTHER_MODEL_DASH, localDate, reportFailure, CHART_ZOOM, CONDITIONS_WORDS, chartReadout, type ChartReadout, fitDomain, isZoomed, monthAbbr, pad2,
         panDomain, now as clockNow, readingCurrentNow, timeAt, zoomChanges, zoomDomain, type ChartSpan, type Domain } from "@app/core";
import { draftSeriesOf, type GaugeFeed, type Parameter, type WaterSource, type Series, type StationId } from "@app/data";
import { useAsync, type Async } from "./async";
import { askOnce, cardParameters, chartParameter, peekAnswer, seriesKey } from "./answers";
import { useFeedVersion } from "./feedVersion";
import { READING_REUSE_MS, stationReading } from "./hooks";
import { buildHydrograph, DEFAULT_BOX, yearScale, type Box, type Hydrograph, type Probe } from "./hydrograph";

const NO_MODELS: readonly string[] = [];

/**
 * (T377, T895) EACH MODEL WEARS ITS OWN DASH, KEYED BY THE MODEL. T377 handed dashes out in the order drawn (the chosen
 * model's first), all in one colour, so a model's pattern changed whenever another was switched on or off (owner
 * 2026-11-19: "make the different models forecast have different colors so when they are toggled on or off you can tell
 * which are which"). Now a model keeps its pattern and its colour token (`Palette.forecast`, `color.ui.forecast.<model>`)
 * wherever it is drawn: its trace, its ribbon's edge and its legend switch. Every pattern is broken, as a forecast is (the
 * measured line is solid); drawn with round caps, so a `0.1` dash is a dot. A run of a model the app has no token for
 * (the publisher added one) is drawn in the chart's own trace colour with `OTHER_MODEL_DASH`, never as a named model.
 */
export { FORECAST_DASH, forecastDash, OTHER_MODEL_DASH };

/**
 * How tall the chart is for a width. (T920, owner 2026-11-19: "the chart should be taller too", layout D) about square on a
 * phone — 398 at a 332 px chart (a 390 px window), a 340 px plot under the 44 px band that holds the unit and the zoom buttons — and capped
 * at 420 on a wide column, so a desktop chart is not a wall (T367's "so much white space" was a 340 px BANNER at full width).
 */
export function chartHeight(width: number): number {
  return Math.round(Math.min(420, Math.max(260, width * 1.2)));
}

/** (T920 review) The narrowest chart drawn 1:1: a 320 dp phone's card inside is ~262. */
const MIN_CHART_W = 200;

/** The chart's box at a measured width: exactly that width (so the Svg is drawn 1:1 and a touch's pixels are the
 *  viewBox's — the read-out does not drift), never under `MIN_CHART_W`; the old fixed box until the width is measured. */
export function chartBox(width: number): Box {
  const w = width > 0 ? Math.max(MIN_CHART_W, Math.round(width)) : DEFAULT_BOX.width;
  return { ...DEFAULT_BOX, width: w, height: chartHeight(w) };
}

/** How many times the x axis names: five on a column, three on a phone, where "20 Oct 06h" five times runs together. */
export function tickCount(width: number): number {
  return width < 480 ? 3 : 5;
}


/**
 * The axis ticks for a window, as REAL TIMES. The year chart said "Jan Mar May Jul Sep Nov" evenly across a frame that
 * ends a month past today — so "Nov" sat over August. Months now sit on their own first days; a zoomed window names
 * its days; a short window its hours. A year chart's days are calendar days (UTC-stamped), said as such; the 72-hour
 * chart's hours are the reader's clock (P16).
 */
export function chartTicks(view: Domain, span: ChartSpan, n = 5): { t: number; label: string }[] {
  const ms = view.t1 - view.t0;
  const DAY = 86_400_000;
  if (span === "year" && ms > 60 * DAY) {
    const first = new Date(view.t0);
    let y = first.getUTCFullYear(), m = first.getUTCMonth() + (first.getUTCDate() > 1 ? 1 : 0);
    const months: number[] = [];
    for (;;) {
      const t = Date.UTC(y, m, 1);
      if (t > view.t1) break;
      months.push(t);
      m += 1;
    }
    const step = Math.max(1, Math.ceil(months.length / (n + 1)));
    return months.filter((_, i) => i % step === 0)
      .map((t) => ({ t, label: monthAbbr(new Date(t).getUTCMonth()) }));
  }
  return Array.from({ length: n }, (_, i) => i / Math.max(1, n - 1)).map((f) => {
    const t = view.t0 + ms * f;
    const d = new Date(t);
    if (span === "year") return { t, label: `${d.getUTCDate()} ${monthAbbr(d.getUTCMonth())}` };
    // (owner 2026-11-04) the B.C. day and hour, as every other time the app says
    const [, mo, dd] = localDate(t).split("-").map(Number) as [number, number, number];
    const day = `${dd} ${monthAbbr(mo - 1)}`;
    return { t, label: ms <= 72 * 3_600_000 ? `${day} ${pad2(bcHour(t))}h` : day };
  });
}

export interface ChartView {
  shape: Hydrograph;
  /**
   * THE LAST CHART, KEPT UP while the asked-for one loads (owner 2026-10-21: "it flickers ... before showing the
   * chart"): draw it dimmed with a small inline note, never a spinner in its place. False once the chart is current.
   */
  pending: boolean;
  /**
   * (T256) Drawn from the feed alone — the observations and forecast — while the release's climatology (the normal-range
   * band, `climate`) is on its way: the band is added when it lands. False once the whole series is here.
   */
  draft: boolean;
  /** The window is narrower than the whole record — "Whole chart" has something to do. */
  zoomed: boolean;
  /** (T315) Drawn from the readings kept on the phone (offline): "as of" when they were fetched. Null: read live. */
  asOf: string | null;
  /** The value under the finger, placed and said; null when nothing is being read. */
  readout: { x: number; y: number; said: ChartReadout; kind: "reading" | "forecast" } | null;
  /** + and − : one step about the middle. */
  zoomIn: () => void;
  zoomOut: () => void;
  /** Back to the whole record (double-tap, double-click, "Whole chart"). Also clears the read-out. */
  fit: () => void;
  /** A pinch or a wheel: scale by `factor` (> 1 is in) about `x` px across the chart. */
  zoomAt: (x: number, factor: number) => void;
  /** Would a zoom by `factor` change the window? A wheel that would not is the page's, to scroll with. */
  zooms: (factor: number) => boolean;
  /** A drag: the finger moved `dx` px (right = earlier in time comes into view). */
  panBy: (dx: number) => void;
  /** Read the value at `x` px across the chart; null stops reading. */
  probeAt: (x: number | null) => void;
  /**
   * (T1684) The date bar one step earlier (-1) or later (1), by keyboard or screen reader: about a fortieth of the window, and always
   * onto another sample that has a value (a day's average is a seventh of the week: a smaller step read the same day again). 0: onto
   * the newest reading, where the bar starts.
   */
  step: (dir: -1 | 0 | 1) => void;
  /** (T1684) Where the bar waits before anything is read: the newest reading in the window, for the keyboard to reach. Null: none. */
  rest: { x: number; said: ChartReadout } | null;
}

interface State { key: string; domain: Domain | null; probe: number | null }

/** The extent `buildHydrograph` will lay out — the record's first stamp to its forecast's last step. */
function extentOf(s: Series | null, also: readonly { at: readonly string[] }[] = []): Domain | null {
  if (!s || s.at.length < 2) return null;
  const t0 = Date.parse(s.at[0]!);
  const t1 = Date.parse(s.at[s.at.length - 1]!);
  const ahead = [...(s.forecast?.series?.at ?? []), ...also.flatMap((a) => a.at)].map((t) => Date.parse(t))
    .filter((t) => Number.isFinite(t) && t > t1);
  const end = ahead.length ? Math.max(...ahead) : t1;
  return Number.isFinite(t0) && Number.isFinite(end) ? { t0, t1: Math.max(end, t0 + 1) } : null;
}

/**
 * The chart for one station, span, quantity and model, at `width` px. The window and the read-out reset when any of
 * those change: a zoom into last Tuesday on one gauge means nothing on the next.
 *
 * NO LOADING FRAME ON A SWITCH. The series is asked through the answer store (`askOnce`), so one the Conditions
 * prefetch (`usePrefetchGauges`) already holds is drawn in the render the gauge is picked; one still on its way keeps
 * the LAST chart up, marked `pending`. Only the first chart a view ever draws shows "loading". `enabled` false (the
 * station's quantities are not known yet) asks nothing and counts as on its way.
 */
/**
 * (T256) What the chart may draw BEFORE its envelope: the feed (observations + forecast) and the quantity the reader
 * picked (absent: the one the observations declare). The draft is asked under its OWN key (`draft:` + the series key):
 * the answer store never holds it as the series.
 */
export interface ChartDraft { feed: Pick<GaugeFeed, "observations">; parameter?: Parameter }

function draftKey(station: StationId | null, span: ChartSpan, parameter: Parameter | undefined,
                         model: string | undefined): string {
  return `draft:${seriesKey(station, span, parameter, model)}`;
}

/** One key press of the date bar moves it about this fraction of the window. */
const STEPS_ACROSS = 40;

/** (T1684) The sample a step lands on: of those past `from` on that side, the one nearest to a stride away; none past it: `from`. */
export function stepSample(samples: readonly number[], from: number | null, dir: -1 | 1, stride: number): number | null {
  if (from === null) return samples.length ? samples[samples.length - 1]! : null;
  const want = from + dir * stride;
  let best: number | null = null;
  for (const t of samples)
    if ((t - from) * dir > 0 && (best === null || Math.abs(t - want) < Math.abs(best - want))) best = t;
  return best ?? from;
}

/**
 * (T1854) A FORECAST OF WHOLE DAYS STANDS AT MIDDAY OF EACH DAY, B.C. time, on a chart of hours. Its bare "2027-01-05" is midnight UTC to a
 * clock, which is 17:00 of January 4 here. The Year chart keeps the stamps: there every sample is a day, laid on the same midnight.
 */
export function daysAtMidday<T extends { step: string; at: readonly string[] }>(run: T, span: ChartSpan): T {
  return run.step !== "1d" || span === "year" ? run
    : { ...run, at: run.at.map((d) => new Date(bcMidnight(d.slice(0, 10)) + 12 * 3_600_000).toISOString()) };
}

const NO_DAYS: readonly { at: number; label: string; kind: "conditions" | "regs" }[] = [];

export function useChartView(source: Pick<WaterSource, "gaugeSeries">, station: StationId | null, span: ChartSpan,
                             parameter: Parameter | undefined, model: string | undefined,
                             width: number, enabled = true, draft: ChartDraft | null = null,
                             /** (T398) false: the measured line alone — no forecast drawn, none in the time axis */
                             drawForecast = true,
                             /**
                              * (T377) OTHER MODELS DRAWN AT ONCE beside `model`: each one's series asked under its own
                              * key (the answer store's, so the legend's entries and the prefetch share it), its trace
                              * drawn alone. Ignored while no forecast is drawn.
                              */
                             also: readonly string[] = NO_MODELS,
                             /** (T567, T604) the days marked on the plot beside today's rule: the Conditions day asked and the
                                 regulations day (either, both, or none; the same day twice is one mark) */
                             days: readonly { at: number; label: string; kind: "conditions" | "regs" }[] = NO_DAYS,
                             /**
                              * (T1047) THE RECORD IS ON ANOTHER ZERO than the live line (T550, 08HD006's level): the line is
                              * drawn alone, with no normal band, no earlier years and no year scale (they would mix zeros)
                              */
                             lineOnly = false): Async<ChartView | null> {
  const key = seriesKey(station, span, parameter, model);
  const daysKey = days.map((d) => `${d.kind}:${d.at}:${d.label}`).join("|");
  // (owner 2026-10-29) a feed the update service took redraws the chart in place: a refresh of the same series (its
  // window and read-out, keyed on `key`, are kept)
  const v = useFeedVersion("gauges");
  const series = useAsync(
    () => (station ? askOnce(source, key, () => source.gaugeSeries(station, span, parameter, model))
                   : Promise.resolve(null)),
    `${key}#${v}`, station !== null && enabled, key, () => peekAnswer(source, key));
  // (T256) THE CHART BEFORE ITS ENVELOPE: while the series (which waits for the release's climatology, ~1.4 MB) is on
  // its way, the feed's own observations and forecast are drawn, and the band joins them when it lands
  const dParam = parameter ?? draft?.parameter;
  const dKey = draftKey(station, span, dParam, model);
  const wantsDraft = !!draft && station !== null && series.state === "loading";
  const drafted = useAsync(
    async () => askOnce(source, dKey, async () => draftSeriesOf(await draft!.feed.observations(station!), span, dParam, model)),
    `${dKey}#${v}`, wantsDraft, dKey, () => peekAnswer(source, dKey));
  // (T377) the other models' series: asked once each, drawn when all are in (a model that fails is left out, said
  // nowhere else: its legend entry stays, the primary chart is untouched)
  const alsoList = drawForecast && station ? also.filter((m) => m !== model) : NO_MODELS;
  const alsoKey = alsoList.map((m) => seriesKey(station, span, parameter, m)).join("|");
  const extra = useAsync(
    () => Promise.all(alsoList.map((m) => askOnce(source, seriesKey(station, span, parameter, m),
                                                  () => source.gaugeSeries(station!, span, parameter, m))
      .then((a) => { const r = a?.value?.forecast?.series; return { key: m, series: r ? daysAtMidday(r, span) : null }; }, (e: unknown) => {
        reportFailure(e);
        return { key: m, series: null };
      }))),
    `${alsoKey}#${v}`, alsoList.length > 0, alsoKey);
  const alsoRuns = useMemo(() => (alsoList.length && extra.state === "ready" && extra.value
    ? extra.value.flatMap((r) => (r.series ? [{ key: r.key, at: r.series.at, mid: r.series.mid }] : []))
    : []), [extra, alsoList.length]);
  const [raw, setState] = useState<State>({ key, domain: null, probe: null });
  const st: State = raw.key === key ? raw : { key, domain: null, probe: null };
  const whole = series.state === "ready" ? series.value?.value ?? null : null;
  const early = series.state === "loading" && wantsDraft && drafted.state === "ready" ? drafted.value?.value ?? null : null;
  const both = whole ?? early;
  const s = useMemo(() => {
    const f = both?.forecast ? { ...both, forecast: !drawForecast ? null
      : both.forecast.series ? { ...both.forecast, series: daysAtMidday(both.forecast.series, span) } : both.forecast } : both;
    return f && lineOnly ? { ...f, band: [], yearBand: [], priorYears: [] } : f;
  }, [both, drawForecast, lineOnly, span]);
  // (T1043, owner 2026-11-23: "the scale of the chart should use the year data if not enough histroical data exists")
  // A 72 H CHART WITH NO BAND IS SCALED TO ITS YEAR. The release's Year series is null for exactly these stations (no
  // envelope: `seriesOf`), so the year is read where the Year view's values come from: the feed's own record of this year
  // and the earlier years (`draftSeriesOf`, the same join with no band). Asked only once the series is known to have no
  // band; no feed to read it from (`draft` null) or no value in it: the chart scales to its own values and says so
  // (`Hydrograph.scale` "reading"). A failed read is reported (`useAsync`, T368).
  const bandless = span !== "year" && !lineOnly && !!whole && !whole.band.some((b) => b !== null);
  const yParam = whole?.parameter;
  const yKey = `yearscale:${seriesKey(station, "year", yParam, undefined)}`;
  // The answer carries the key it was asked under: `useAsync` hands back the last key's answer for a render after a switch,
  // and station B must never be drawn on station A's year (or Level on Flow's). Until THIS key's year has settled (or
  // failed) the chart is held (`yearPending`: the last chart stays up, marked pending; a first view is loading), so the
  // pane is not revealed at one scale and redrawn at another.
  const wantsYear = bandless && !!draft && station !== null;
  const yearAsk = useAsync(
    async () => askOnce(source, yKey, async () =>
      ({ key: yKey, year: draftSeriesOf(await draft!.feed.observations(station!), "year", yParam)?.value ?? null })),
    `${yKey}#${v}`, wantsYear, yKey, () => peekAnswer(source, yKey));
  const yearHere = yearAsk.state === "ready" && yearAsk.value?.key === yKey ? yearAsk.value : null;
  const yearPending = wantsYear && !yearHere && yearAsk.state !== "failed";
  const scaleTo = useMemo(() => (bandless && yearHere ? yearScale(yearHere.year) : null), [bandless, yearHere]);
  const aged = series.state === "ready" && series.value ? series.value
    : series.state === "loading" && wantsDraft && drafted.state === "ready" ? drafted.value : null;
  const asOf = aged?.kept ? CONDITIONS_WORDS.keptAsOf(aged.fetchedAt) : null;
  const box = chartBox(width);
  const full = useMemo(() => extentOf(s, alsoRuns), [s, alsoRuns]);

  // The actions read the LATEST window, not the one they were made with: a pinch delivers many updates between two
  // renders, and each must compound on the last.
  const live = useRef<{ full: Domain | null; box: Box; key: string; domain: Domain | null; samples: readonly number[]; at: number | null; rest: number | null }>(
    { full, box, key, domain: st.domain, samples: [], at: null, rest: null });
  live.current = { ...live.current, full, box, key, domain: st.domain };
  const update = (f: (d: Domain, full: Domain) => Partial<State>) =>
    setState((prev) => {
      const { full: fu, key: k } = live.current;
      if (!fu) return prev;
      const cur = prev.key === k ? prev : { key: k, domain: null, probe: null };
      const next = { ...cur, ...f(cur.domain ?? fitDomain(fu), fu) };
      // Several wheel notches can land between two renders: each asks `zooms` of the window the last one left.
      live.current = { ...live.current, domain: next.domain };
      return next;
    });
  const frac = (x: number) => (x - live.current.box.padLeft)
    / Math.max(1, live.current.box.width - live.current.box.padLeft - live.current.box.padRight);

  const actions = useMemo(() => ({
    zoomIn: () => update((d, fu) => ({ domain: zoomDomain(d, fu, 0.5, CHART_ZOOM.step) })),
    zoomOut: () => update((d, fu) => ({ domain: zoomDomain(d, fu, 0.5, 1 / CHART_ZOOM.step) })),
    fit: () => update(() => ({ domain: null, probe: null })),
    zoomAt: (x: number, factor: number) => update((d, fu) => ({ domain: zoomDomain(d, fu, frac(x), factor) })),
    zooms: (factor: number) => {
      const { full: fu, domain } = live.current;
      return !!fu && zoomChanges(domain ?? fitDomain(fu), fu, factor);
    },
    panBy: (dx: number) => update((d, fu) => ({ domain: panDomain(d, fu, -frac(dx + live.current.box.padLeft)) })),
    probeAt: (x: number | null) => update((d) => ({ probe: x === null ? null : timeAt(d, frac(x)) })),
    step: (dir: -1 | 0 | 1) => update((d) => {
      const { samples, at, rest } = live.current;
      const to = dir === 0 ? rest : stepSample(samples, at ?? rest, dir, (d.t1 - d.t0) / STEPS_ACROSS);
      live.current.at = to;
      return { probe: to };
    }),
  }), []);

  const current = useMemo<Async<ChartView | null>>(() => {
    if (series.state !== "ready" && !early) return series as Async<ChartView | null>;
    if (yearPending) return { state: "loading", value: null, error: null };
    if (!s) return { state: "ready", value: null, error: null };
    const n = s.values.length;
    const bands = s.band.length === n ? s.band : Array.from({ length: n }, () => s.band[0] ?? null);
    const nowStale = s.step === "1h" && !!s.now && !readingCurrentNow(s.at[s.now.index], clockNow());
    const shape = buildHydrograph({
      values: s.values, bands, at: s.at, xLabels: [],
      // (T1205) the hourly series' last measured point is "Today" only while it is current by the clock: a kept copy a day old
      // keeps its line (its dates are on the axis) but is not marked as now
      nowIndex: nowStale ? -1 : s.now?.index ?? -1, nowValue: nowStale ? null : s.now?.value ?? null, priorYears: s.priorYears,
      forecast: s.forecast?.series
        ? { key: s.forecast.model, at: s.forecast.series.at, mid: s.forecast.series.mid, lo: s.forecast.series.lo,
            hi: s.forecast.series.hi }
        : null,
      alsoForecasts: drawForecast ? alsoRuns : [],
      log: span === "year" && s.parameter === "discharge",
      box, domain: st.domain, probe: st.probe, days: drawForecast || span === "year" ? days : NO_DAYS,
      ...(span !== "year" && s.step === "1h" ? { readingsFrom: s.fineFrom ?? 0 } : {}),
      ticks: (v) => chartTicks(v, span, tickCount(box.width)),
      scaleTo,
    });
    const p = shape.probe;
    // (T1206) the week's days before its 30-minute readings are daily means: read as their day
    const fineT = s.fineFrom === undefined ? NaN : s.fineFrom >= s.at.length ? Infinity : Date.parse(s.at[s.fineFrom]!);
    const say = (q: Pick<Probe, "t" | "value" | "kind" | "median">) =>
      chartReadout({ t: q.t, value: q.value, unit: CONDITIONS_WORDS.unit[s.parameter], quantity: s.parameter, kind: q.kind,
                     daily: span === "year" || (q.kind === "reading" ? q.t < fineT : s.forecast?.series?.step === "1d"), median: q.median });
    const readout = p ? { x: p.x, y: p.y, kind: p.kind, said: say(p) } : null;
    // the bar's place before it is used: the newest reading on screen
    const newest = shape.newest;
    live.current = { ...live.current, samples: shape.samples, at: p?.t ?? null, rest: newest?.t ?? null };
    const rest = newest ? { x: newest.x, said: say(newest) } : null;
    return { state: "ready", error: null,
             value: { shape, readout, rest, zoomed: !!(shape.view && shape.full && isZoomed(shape.view, shape.full)),
                      pending: false, draft: both === early, asOf, ...actions } };
  }, [series, s, early, asOf, span, box.width, box.height, st.domain, st.probe, actions, alsoRuns, drawForecast, daysKey, scaleTo, yearPending, lineOnly]);

  // The last chart drawn, for the frames between a switch and its answer.
  const last = useRef<ChartView | null>(null);
  if (current.state === "ready" && current.value) last.current = current.value;
  const held = last.current;
  const stale = useMemo<Async<ChartView | null> | null>(
    () => (held ? { state: "ready", error: null, value: { ...held, pending: true, readout: null } } : null), [held]);
  return current.state === "loading" && stale ? stale : current;
}

/**
 * EVERY DONOR'S CHART, ASKED WHEN THE CONDITIONS VIEW OPENS (owner 2026-10-21: "maybe get all the data when the page
 * opens rather than one gauge at a time when clicked"). For each station: its quantities, then its series for `span`
 * in the quantity the chart will pick (`chartParameter`), and its reading; once all of those have settled, each
 * series for the other span. Every ask goes through the answer store under the chart's own keys, so the chart, the
 * model chips and this are one request per donor per span. Bounded: only `stations`, the panel's donors.
 */
export function usePrefetchGauges(source: WaterSource, stations: readonly StationId[], span: ChartSpan,
                                  picked: Parameter | null | undefined, model: string | undefined): void {
  const list = stations.join("\n");
  const v = useFeedVersion("gauges");
  useEffect(() => {
    if (!list) return;
    let alive = true;
    const ids = list.split("\n") as StationId[];
    // (T830) the card's quantities are the bundle's and the reading's `reports` (`cardParameters`): asked the same way here
    const chart = (st: StationId, sp: ChartSpan) =>
      Promise.all([askOnce(source, `params:${st}`, () => source.gaugeParameters(st)), reading(st)])
        .then(([available, r]) => {
          const p = chartParameter(picked ?? null, cardParameters(available, r?.reports));
          return askOnce(source, seriesKey(st, sp, p, model), () => source.gaugeSeries(st, sp, p, model));
        })
        .catch(() => null);
    const reading = (st: StationId) =>
      askOnce(source, `reading:${st}`, () => stationReading(source, st), READING_REUSE_MS).catch(() => null);
    const others = (["72h", "week", "year"] as const).filter((o) => o !== span);
    void Promise.all(ids.flatMap((st) => [chart(st, span), reading(st)]))
      .then(() => { if (alive) for (const st of ids) for (const o of others) void chart(st, o); });
    return () => { alive = false; };
  }, [source, list, span, picked, model, v]);
}
