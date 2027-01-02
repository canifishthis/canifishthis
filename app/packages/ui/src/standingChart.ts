/**
 * (T2196) THE RIVER PAGE'S TWO CHARTS, worked out here and drawn by ui-native `StandingCharts`.
 *
 *   NEXT DAYS  the last readings and the forecast over the ranges that are low, normal and high ON EACH DAY, so the ranges move across the week as
 *              the season does (jasij 2027-01-01: "the normal bands are weird because it is assuming constant over the week"). The scale is the flow
 *              itself, stretched so that the first day's five ranges are equally tall: on any one day a row means what the word on the map means.
 *   PAST YEAR  one year's daily flow as a line, over the range that is normal on each day of the year, with low and high at its edges.
 *
 * Both need a range of past years. Without one there is no row to stand in, so both answer null and the caller keeps its plain chart.
 */
import { BAND_SHORT_ORDER, bcWeekdayAbbr, CHANGE_POLICY, localDate, monthAbbr, nextBcMidnight, niceTicks, OUTER, percentileInBand, readingHoles, rowOf, ROWS, standing,
         OUTLOOK_WORDS, type Band, type ClarityStep, type Standing } from "@app/core";

const HOUR = 3_600_000, DAY = 24 * HOUR;

/** How far back the days chart looks, and how many whole days follow today on it. */
export const BACK_MS = 0.8 * DAY, DAYS_AHEAD = 6;
/** With nothing ahead to show, the chart is the last days instead. */
export const LAST_MS = 3 * DAY;
/** Two day names need this much between their middles. */
const LABEL_ROOM = 32;
export interface Plot { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
export interface StandingRow { readonly key: Exclude<Standing, "no-record">; readonly y: number; readonly height: number }
/** One day of the clarity row, and its stretch of the chart. Step null: no estimate for that day. */
export interface ClarityDay { readonly day: string; readonly label: string; readonly x: number; readonly step: ClarityStep | null }
export interface FillStop { readonly at: number; readonly step: ClarityStep | null }
/** Neighbouring days of one clarity, which share one word; `from` and `to` are the middles of the first and the last. */
export interface ClarityRun { readonly step: ClarityStep | null; readonly from: number; readonly to: number }
/** Where the water may go below a dam: anywhere between two lines, with the highest and the lowest value named. */
export interface RangeAhead {
  readonly area: string; readonly high: string; readonly low: string;
  /** the same area drawn in towards its middle, widest first: laid over each other they fade at the edges */
  readonly soft: readonly string[];
  readonly most: { readonly x: number; readonly y: number; readonly value: number };
  readonly least: { readonly x: number; readonly y: number; readonly value: number };
}

export interface NextDays {
  /** the slanted stripes over the days ahead */
  readonly stripes: string;
  readonly width: number; readonly height: number; readonly plot: Plot;
  /** the five ranges as the first day on the chart has them, for their names at the side */
  readonly rows: readonly StandingRow[];
  /** the normal range across the days, and the four lines between the ranges, lowest first */
  readonly normal: string;
  readonly limits: readonly string[];
  /** the measured line and the water under it; then the same for the forecast, or null with no forecast */
  readonly measured: { readonly line: string; readonly area: string };
  readonly forecast: { readonly line: string; readonly area: string } | null;
  readonly now: { readonly x: number; readonly y: number };
  readonly range: RangeAhead | null;
  /** the midnights between the days */
  readonly midnights: readonly number[];
  /** the forecast's highest value, where it is above normal; `top`: how high the range stands over it */
  readonly peak: { readonly x: number; readonly y: number; readonly value: number; readonly top: number } | null;
  readonly days: readonly ClarityDay[];
  readonly clarityRuns: readonly ClarityRun[];
  /** the clarity along the plot, 0 to 1, for its fill; empty with no estimate at all */
  readonly fill: readonly FillStop[];
}

export interface NextDaysInput {
  readonly at: readonly string[];
  readonly values: readonly (number | null)[];
  /** the normal range of each reading's day */
  readonly band: readonly (Band | null)[];
  /** the index of the first 30-minute reading (`Series.fineFrom`) */
  readonly readingsFrom?: number;
  readonly forecast?: { readonly at: readonly string[]; readonly mid: readonly (number | null)[] } | null;
  /** the lowest and the highest the water may be: round the most likely line, or with no line at all (a gauge below a dam) */
  readonly range?: { readonly at: readonly string[]; readonly low: readonly number[]; readonly high: readonly number[] } | null;
  /** the normal range on a day the readings do not reach ("YYYY-MM-DD") */
  readonly bandOn: (day: string) => Band | null;
  /** the clarity of this stretch on a day; absent: no estimate is offered */
  readonly clarityOn?: (day: string) => ClarityStep | null;
  readonly width: number;
  readonly height: number;
  /** the room over the plot, for the words Measured and Forecast at the reader's text size; 30 unless given */
  readonly head?: number;
  /** the room under it, for the days' names; 24 unless given */
  readonly foot?: number;
  /** the word the chart puts under the newest reading */
  readonly nowLabel: string;
}

interface Pt { readonly t: number; readonly v: number }
/** the column of names left of the plot */
const SIDE = 84;

const f1 = (n: number) => n.toFixed(1);
const STRIPE = { step: 9, width: 3.5 } as const;
function stripesOver(p: Plot, from: number, to: number): string {
  const base = p.y + p.height, d: string[] = [];
  for (let x = from - p.height; x < to; x += STRIPE.step) d.push(`M${f1(x)} ${base}L${f1(x + p.height)} ${p.y}h${STRIPE.width}L${f1(x + STRIPE.width)} ${base}Z`);
  return d.join("");
}
const pathOf = (pts: readonly (readonly [number, number])[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${f1(x)} ${f1(y)}`).join("");
const areaOf = (pts: readonly (readonly [number, number])[], base: number) =>
  (pts.length < 2 ? "" : `${pathOf(pts)}L${f1(pts[pts.length - 1]![0])} ${f1(base)}L${f1(pts[0]![0])} ${f1(base)}Z`);

/** A smooth line through the points that never swings past one of them (monotone cubic, Fritsch and Carlson). */
function curveOf(pts: readonly (readonly [number, number])[], start: "M" | "L" = "M"): string {
  const n = pts.length;
  if (n < 3) return pathOf(pts).replace(/^M/, start);
  const d = pts.slice(1).map((p, k) => (p[1] - pts[k]![1]) / (p[0] - pts[k]![0] || 1));
  const m = pts.map((_, k) => (k === 0 ? d[0]! : k === n - 1 ? d[n - 2]! : d[k - 1]! * d[k]! <= 0 ? 0 : (2 * d[k - 1]! * d[k]!) / (d[k - 1]! + d[k]!)));
  return pts.map(([x, y], k) => {
    if (!k) return `${start}${f1(x)} ${f1(y)}`;
    const [px, py] = pts[k - 1]!, h = (x - px) / 3;
    return `C${f1(px + h)} ${f1(py + h * m[k - 1]!)} ${f1(x - h)} ${f1(y - h * m[k]!)} ${f1(x)} ${f1(y)}`;
  }).join("");
}

/** The end of the last whole day on the chart. */
export function aheadEnd(t: number): number {
  let end = t;
  for (let k = 0; k <= DAYS_AHEAD; k++) end = nextBcMidnight(end);
  return end;
}

export function buildNextDays(i: NextDaysInput): NextDays | null {
  const stamps = i.at.map((t) => Date.parse(t));
  const broken = readingHoles(stamps, i.values, i.readingsFrom ?? 0);
  const all = i.values.flatMap((v, k) => (v === null || !Number.isFinite(v) || !i.band[k] || !Number.isFinite(stamps[k]!) ? [] : [{ t: stamps[k]!, v, b: i.band[k]!, k }]));
  const newest = all[all.length - 1];
  if (!newest) return null;
  const f = i.forecast, lastRange = f ? NaN : Date.parse(i.range?.at.at(-1) ?? "");
  // below a dam the days end where the range does: after it nothing is known
  const end = Math.min(aheadEnd(newest.t), lastRange > newest.t ? lastRange : Infinity);
  const ahead: Pt[] = upTo(end, (f?.at ?? []).flatMap((s, k) => {
    const t = Date.parse(s), v = f!.mid[k];
    return v === null || v === undefined || !Number.isFinite(v) || !(t > newest.t) || !i.bandOn(localDate(Math.min(t, end - 1))) ? [] : [{ t, v }];
  }), (a, b, w) => ({ t: end, v: a.v + (b.v - a.v) * w }));
  const fan = byDay(upTo(end, (i.range?.at ?? []).flatMap((s, k) => {
    const t = Date.parse(s), lo = i.range!.low[k], hi = i.range!.high[k];
    return lo === undefined || hi === undefined || !Number.isFinite(lo) || !Number.isFinite(hi) || !(t > newest.t) ? [] : [{ t, lo, hi }];
  }), (a, b, w) => ({ t: end, lo: a.lo + (b.lo - a.lo) * w, hi: a.hi + (b.hi - a.hi) * w })), localDate(newest.t));
  const alone = !ahead.length && !fan.length;
  const t0 = newest.t - (alone ? LAST_MS : BACK_MS), past = all.filter((p) => p.t >= t0);
  const last = Math.max(ahead[ahead.length - 1]?.t ?? 0, fan[fan.length - 1]?.t ?? 0);
  const t1 = last ? Math.min(end, last) : newest.t + 0.2 * DAY;

  // the ranges by day: each holds at its day's noon, and the chart's own ends take their day's
  const noons: number[] = [];
  for (let m = nextBcMidnight(t0); m + DAY / 2 < t1; m = nextBcMidnight(m)) noons.push(m + DAY / 2);
  const bands = [t0, ...noons.filter((t) => t > t0), t1].flatMap((t) => { const b = i.bandOn(localDate(t)); return b ? [{ t, b }] : []; });
  if (!bands.length) bands.push({ t: t0, b: newest.b });
  if (bands.length < 2) bands.push({ t: t1, b: bands[0]!.b });
  const first = bands[0]!.b;

  const values = [...past.map((p) => p.v), ...ahead.map((p) => p.v), ...fan.flatMap((p) => [p.lo, p.hi])];
  const floor = Math.min(...values, first[0] - OUTER * (first[1] - first[0]), ...bands.map((p) => p.b[0]));
  const most = Math.max(...values, first[4] + OUTER * (first[4] - first[3]), ...bands.map((p) => p.b[4]));
  const top = most + 0.08 * (most - floor);   // the highest value keeps clear of the frame, and its number has room

  const head = i.head ?? 30, foot = i.foot ?? 24;
  const plot: Plot = { x: SIDE, y: head, width: Math.max(1, i.width - SIDE), height: Math.max(1, i.height - head - foot) };
  const base = plot.y + plot.height;
  const x = (t: number) => plot.x + ((t - t0) / (t1 - t0)) * plot.width;
  const y = (v: number) => base - (rowOf(v, first, floor, top) / ROWS) * plot.height;
  const at = (p: Pt) => [x(p.t), y(p.v)] as const;

  const runs: (typeof past)[] = [];
  for (const p of past) {
    const run = runs[runs.length - 1], prev = run?.[run.length - 1];
    if (prev && !broken(prev.k, p.k)) run!.push(p); else runs.push([p]);
  }
  const lines = runs.map((r) => r.map(at));
  const lead = [newest, ...ahead].map(at);
  const peak = ahead.length ? ahead.reduce((m, p) => (p.v > m.v ? p : m)) : null;
  const high = peak ? i.bandOn(localDate(peak.t)) : null;
  const peakAt = peak && high && peak.v > high[3] ? at(peak) : null;
  const limit = (k: 0 | 1 | 3 | 4) => bands.map((p) => [x(p.t), y(p.b[k])] as const);

  // the days: "now", then the middle of each day after it
  const today = localDate(newest.t);
  const step = (day: string) => i.clarityOn?.(day) ?? null;
  // (T2212) with no day ahead "now" is near the right edge: its word ends there, and was cut
  const days: ClarityDay[] = [{ day: today, label: i.nowLabel, x: Math.min(x(newest.t), i.width - LABEL_ROOM / 2 - 2), step: step(today) }];
  const mids: number[] = [];
  for (let m = nextBcMidnight(newest.t); m < t1; m = nextBcMidnight(m)) {
    mids.push(m);
    const noon = m + DAY / 2, day = localDate(m);
    if (noon < t1 && x(noon) - days[days.length - 1]!.x >= LABEL_ROOM && x(noon) <= i.width - LABEL_ROOM / 2 - 2) days.push({ day, label: bcWeekdayAbbr(noon), x: x(noon), step: step(day) });
  }
  // with nothing ahead, the days behind have the names
  for (let m = nextBcMidnight(t0); alone && m < newest.t; m = nextBcMidnight(m)) {
    mids.push(m);
    const noon = m + DAY / 2, day = localDate(m);
    if (days[0]!.x - x(noon) >= LABEL_ROOM) days.push({ day, label: bcWeekdayAbbr(noon), x: x(noon), step: step(day) });
  }
  const clarityRuns: ClarityRun[] = [], wordOf = (s: ClarityStep | null) => (s === null ? null : OUTLOOK_WORDS.steps[s]);
  for (const d of days) {
    const prev = clarityRuns[clarityRuns.length - 1];
    if (prev && wordOf(prev.step) === wordOf(d.step)) clarityRuns[clarityRuns.length - 1] = { ...prev, to: d.x }; else clarityRuns.push({ step: d.step, from: d.x, to: d.x });
  }
  const fill: FillStop[] = [];
  if (i.clarityOn && days.some((d) => d.step !== null)) {
    let s = step(today);
    fill.push({ at: 0, step: s });
    for (const m of mids) {
      const next = step(localDate(m)), c = (x(m) - plot.x) / plot.width;
      if (next !== s) fill.push({ at: Math.max(0, c - 0.04), step: s }, { at: Math.min(1, c + 0.04), step: next });
      s = next;
    }
    fill.push({ at: 1, step: s });
  }
  const KEYS: readonly StandingRow["key"][] = ["much-below", "below", "normal", "above", "much-above"];
  return {
    width: i.width, height: i.height, plot,
    rows: KEYS.map((key, k) => ({ key, y: base - ((k + 1) / ROWS) * plot.height, height: plot.height / ROWS })),
    normal: `${curveOf(limit(3))}${curveOf(limit(1).slice().reverse(), "L")}Z`,
    limits: ([0, 1, 3, 4] as const).map((k) => curveOf(limit(k))),
    measured: { line: lines.map(pathOf).join(""), area: lines.map((l) => areaOf(l, base)).join("") },
    forecast: ahead.length ? { line: curveOf(lead), area: `${curveOf(lead)}L${f1(lead[lead.length - 1]![0])} ${f1(base)}L${f1(lead[0]![0])} ${f1(base)}Z` } : null,
    range: fan.length ? rangeAhead(fan, newest, x, y) : null,
    midnights: mids.map(x),
    now: { x: x(newest.t), y: y(newest.v) },
    stripes: stripesOver(plot, x(newest.t), i.width),
    peak: peakAt ? { x: peakAt[0], y: peakAt[1], value: peak!.v, top: fan.length ? topAt(peak!.t, newest, fan, y) : peakAt[1] } : null,
    days, clarityRuns, fill,
  };
}

/** The points up to `end`. Where the next one lies past it (one value a day, at noon) the way there is cut at `end`, so the last day is drawn whole. */
function upTo<T extends { readonly t: number }>(end: number, pts: readonly T[], cut: (a: T, b: T, w: number) => T): T[] {
  const inside = pts.filter((p) => p.t <= end), a = inside[inside.length - 1], b = pts[inside.length];
  return a && b && a.t < end ? [...inside, cut(a, b, (end - a.t) / (b.t - a.t))] : inside;
}

interface Reach { readonly t: number; readonly lo: number; readonly hi: number }
/** One reach a day, at the middle of its hours, so the range opens from the newest reading in one sweep: what is left of today says nothing of its own. */
function byDay(fan: readonly Reach[], today: string): Reach[] {
  const days: Reach[][] = [];
  for (const p of fan) { const last = days[days.length - 1]; if (last && localDate(last[0]!.t) === localDate(p.t)) last.push(p); else days.push([p]); }
  const ahead = days.filter((d) => localDate(d[0]!.t) > today);
  const out = ahead.map((d) => ({ t: (d[0]!.t + d[d.length - 1]!.t) / 2, lo: Math.min(...d.map((p) => p.lo)), hi: Math.max(...d.map((p) => p.hi)) }));
  const last = ahead[ahead.length - 1], end = last?.[last.length - 1];
  return end && end.t > out[out.length - 1]!.t ? [...out, { ...end, lo: Math.max(end.lo, out[out.length - 1]!.lo), hi: Math.min(end.hi, out[out.length - 1]!.hi) }] : out;
}

/** How high the range's upper edge stands at `t`. */
function topAt(t: number, now: Pt, fan: readonly Reach[], y: (v: number) => number): number {
  const pts = [{ t: now.t, hi: now.v }, ...fan], k = Math.max(1, pts.findIndex((p) => p.t >= t)), a = pts[k - 1]!, b = pts[k]!;
  return y(a.hi) + (y(b.hi) - y(a.hi)) * Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
}

function rangeAhead(fan: readonly { t: number; lo: number; hi: number }[], now: Pt, x: (t: number) => number, y: (v: number) => number): RangeAhead {
  const pts = [{ t: now.t, lo: now.v, hi: now.v }, ...fan];
  const shape = (inset: number) => {
    const edge = pts.map((p) => { const a = y(p.hi), b = y(p.lo), cut = (b - a) * inset; return { x: x(p.t), a: a + cut, b: b - cut }; });
    return { high: edge.map((e) => [e.x, e.a] as const), low: edge.map((e) => [e.x, e.b] as const) };
  };
  const closed = (s: ReturnType<typeof shape>) => `${curveOf(s.high)}${curveOf(s.low.slice().reverse(), "L")}Z`;
  const whole = shape(0), most = fan.reduce((m, p) => (p.hi > m.hi ? p : m)), least = fan.reduce((m, p) => (p.lo < m.lo ? p : m));
  return { area: closed(whole), high: curveOf(whole.high), low: curveOf(whole.low), soft: [0, 0.07, 0.15, 0.24].map((k) => closed(shape(k))),
           most: { x: x(most.t), y: y(most.hi), value: most.hi }, least: { x: x(least.t), y: y(least.lo), value: least.lo } };
}

/* ---------------------------------------------------------------- what is coming, and the days as a table */

/** a big change coming: which way, the word it reaches, and the day (`useBig`, `dayRise`) */
export interface Rise {
  readonly up: boolean;
  /** null: how high it will be is not known */
  readonly to: Standing | null;
  readonly day: string;
  /** (T2213) the warning below a dam: a big rise is likely by that day */
  readonly dam?: true;
}
/** One day: its highest value and word, and the lowest beside them, so that the row says what the chart shows for the whole day. */
export interface DayRow { readonly day: string; readonly standing: Standing; readonly value: number; readonly least: number; readonly leastStanding: Standing; readonly forecast: boolean; readonly step: ClarityStep | null }
export interface Outlook { readonly rows: readonly DayRow[]; /** (T2213) the forecast climbs a lot in what is left of today */ readonly today?: Rise }

/**
 * THE SAME DAYS AS ROWS: now, then each day ahead from its lowest to its HIGHEST value, which is what matters to someone who means to stand in it.
 * As far ahead as the chart goes, or `until`. (T2213) What is left of today has a row of its own where its forecast reaches another word than now's: who reads the
 * table in the morning and goes that day must not see two normal days round a flood.
 */
export function outlookOf(i: Omit<NextDaysInput, "width" | "height" | "nowLabel">, until?: number, /** the clock: what is past of the forecast is not coming, and after midnight "today" is the new day */ clock?: number): Outlook {
  const k = i.values.reduce<number>((m, v, n) => (v !== null && Number.isFinite(v) && i.band[n] ? n : m), -1);
  if (k < 0) return { rows: [] };
  const t0 = Date.parse(i.at[k]!), now = i.values[k]!, nowBand = i.band[k]!, from = Math.max(t0, clock ?? t0), today = localDate(from);
  const word = (v: number, b: Band) => standing(percentileInBand(v, b));
  const rows: DayRow[] = [{ day: localDate(t0), standing: word(now, nowBand), value: now, least: now, leastStanding: word(now, nowBand), forecast: false, step: i.clarityOn?.(localDate(t0)) ?? null }];
  const most = new Map<string, number>(), least = new Map<string, number>(), end = until ?? aheadEnd(t0);
  // the line by day; with a range alone (below a dam), how low and how high it may go
  const src = i.forecast ? { at: i.forecast.at, high: i.forecast.mid, low: i.forecast.mid } : i.range;
  (src?.at ?? []).forEach((s, n) => {
    const t = Date.parse(s), v = src!.high[n], lo = src!.low[n];
    if (v === null || v === undefined || lo === null || lo === undefined || !Number.isFinite(v) || !(t > from) || t > end) return;
    const d = localDate(t);
    most.set(d, Math.max(most.get(d) ?? -Infinity, v));
    least.set(d, Math.min(least.get(d) ?? Infinity, lo));
  });
  const start = forecastAt(i.forecast, t0);
  for (const [day, v] of most) {
    const b = i.bandOn(day);
    if (!b) continue;
    const to = word(v, b), low = word(least.get(day)!, b);
    // below a dam the range opens from the newest reading, so what is left of today says nothing of its own (`byDay`)
    // a word of today's own only where the forecast itself moves to another one: a flat forecast that starts beside the reading is no change coming
    const moves = start === null || to !== word(start, b) || low !== word(start, b) || v >= CHANGE_POLICY.riseRatio * start;
    if (day === today && !(i.forecast && moves && (to !== rows[0]!.standing || low !== rows[0]!.standing))) continue;
    rows.push({ day, standing: to, value: v, least: least.get(day)!, leastStanding: low, forecast: true, step: i.clarityOn?.(day) ?? null });
  }
  const rise = climbsToday(start, now, rows.find((r) => r.forecast && r.day === today));
  return rise ? { rows, today: rise } : { rows };
}

/** Where the forecast stands at the time of the reading: between its two nearest points, or at its first one. A forecast of whole days has one point a day, and between two
 * of them most of today's rise would count as done by the morning: there, the day before. Null: nothing to compare with. */
function forecastAt(f: NextDaysInput["forecast"], t0: number): number | null {
  const pts = (f?.at ?? []).flatMap((s, n) => { const t = Date.parse(s), v = f!.mid[n]; return typeof v === "number" && Number.isFinite(v) && Number.isFinite(t) ? [{ t, v }] : []; });
  const after = pts.find((p) => p.t > t0), before = pts.filter((p) => p.t <= t0).pop();
  const daily = pts.length > 1 && pts[1]!.t - pts[0]!.t > DAY / 2;
  return !after ? null : daily ? before?.v ?? null : before ? before.v + ((after.v - before.v) * (t0 - before.t)) / (after.t - before.t) : after.v;
}

/**
 * (T2213) A RISE LATER TODAY, by the same rule as a later day's (`bigChange`): a word or more higher and many times the flow. The forecast itself has to climb that
 * much from where it stands now: one that only starts above the reading is not news of a rise, it is a forecast the app is not sure of (`forecastDoubt`).
 */
function climbsToday(from: number | null, now: number, row: DayRow | undefined): Rise | null {
  if (from === null || !row || row.standing === "no-record" || BAND_SHORT_ORDER.indexOf(row.standing) < BAND_SHORT_ORDER.indexOf("above")) return null;
  const ratio = CHANGE_POLICY.riseRatio;
  return from > 0 && row.value >= ratio * from && row.value >= ratio * now ? { up: true, to: row.standing, day: row.day } : null;
}

/* ---------------------------------------------------------------- the past year */

export interface YearRead {
  readonly index: number; readonly x: number; readonly y: number; readonly value: number;
  readonly standing: Standing;
  /** the day, as its year's calendar says it ("2026-07-15"), and the normal range of that date, low and high; null: none */
  readonly day: string;
  readonly normal: readonly [number, number] | null;
}
export interface PastYear {
  readonly width: number; readonly height: number; readonly plot: Plot;
  /** each band as one filled shape: low, normal, high */
  readonly low: string; readonly normal: string; readonly high: string;
  readonly line: string;
  readonly yTicks: readonly { readonly value: number; readonly at: number }[];
  readonly xTicks: readonly { readonly label: string; readonly at: number }[];
  /** the day under the finger, or the newest one (T2213: an old flood in large letters was taken for today's water) */
  readonly read: YearRead;
  /** the nearest day with a value to `px` across the chart, for the finger and the keys */
  readonly indexAt: (px: number) => number;
  readonly step: (from: number, by: number) => number;
}
export interface PastYearInput {
  readonly year: number;
  /** by day of the year, from January 1 */
  readonly values: readonly (number | null)[];
  /** the normal range by day of the year, 366 long (`Series.yearBand`) */
  readonly band: readonly (Band | null)[];
  readonly width: number;
  readonly height: number;
  /** the day read, by index; null: the chart's own */
  readonly at?: number | null;
}

const dayOf = (year: number, index: number) => new Date(Date.UTC(year, 0, 1 + index)).toISOString().slice(0, 10);

export function buildPastYear(i: PastYearInput): PastYear | null {
  const days = Math.round((Date.UTC(i.year + 1, 0, 1) - Date.UTC(i.year, 0, 1)) / DAY);
  const values = Array.from({ length: days }, (_, k) => { const v = i.values[k]; return v === undefined || v === null || !Number.isFinite(v) ? null : v; });
  const held = values.flatMap((v, k) => (v === null ? [] : [k]));
  const banded = Array.from({ length: days }, (_, k) => i.band[k] ?? null);
  if (held.length < 2 || !banded.some(Boolean)) return null;
  const seen = [...held.map((k) => values[k]!), ...banded.flatMap((b) => (b ? [b[0], b[4]] : []))];
  // flow starts at nothing and its floods tower over its summers: a square-root scale keeps both readable. A level has no such floor (its zero
  // is the gauge's own), so it is drawn as it is
  const least = Math.min(...seen), most = Math.max(...seen), flow = least >= 0 && most > 8 * Math.max(least, most / 1e6);
  const lo = flow ? 0 : least - 0.05 * (most - least || 1), hi = most + 0.06 * (most - lo || 1);
  const scale = flow ? Math.sqrt : (v: number) => v;
  const plot: Plot = { x: 48, y: 22, width: Math.max(1, i.width - 48), height: Math.max(1, i.height - 22 - 24) };
  const base = plot.y + plot.height;
  const x = (k: number) => plot.x + (k / (days - 1)) * plot.width;
  const y = (v: number) => base - ((scale(v) - scale(lo)) / (scale(hi) - scale(lo))) * plot.height;

  const between = (a: number, b: number) => {
    const shapes: string[] = [];
    let run: number[] = [];
    const close = () => {
      if (run.length > 1) shapes.push(`${pathOf(run.map((k) => [x(k), y(banded[k]![b]!)]))}${run.slice().reverse().map((k) => `L${f1(x(k))} ${f1(y(banded[k]![a]!))}`).join("")}Z`);
      run = [];
    };
    banded.forEach((b0, k) => { if (b0) run.push(k); else close(); });
    close();
    return shapes.join("");
  };
  // a day nobody measured breaks the line
  const line = held.map((k, n) => `${n && held[n - 1] === k - 1 ? "L" : "M"}${f1(x(k))} ${f1(y(values[k]!))}`).join("");

  const nearest = (k: number) => held.reduce((m, h) => (Math.abs(h - k) < Math.abs(m - k) ? h : m));
  const index = i.at === null || i.at === undefined ? held[held.length - 1]! : nearest(i.at);
  const value = values[index]!, band = banded[index] ?? null;
  const marks = flow ? [0.02, 0.09, 0.28, 0.6].map((q) => niceOf(q * hi)) : niceTicks(lo, hi, 4);
  return {
    width: i.width, height: i.height, plot,
    low: between(0, 1), normal: between(1, 3), high: between(3, 4), line,
    yTicks: [...new Set(marks)].filter((v) => v > lo && v < hi).map((v) => ({ value: v, at: y(v) })),
    xTicks: MONTHS_SAID.find((ms) => plot.width / ms.length >= MONTH_ROOM || ms.length === 2)!.map((m) => ({ label: monthAbbr(m), at: x((Date.UTC(i.year, m, 15) - Date.UTC(i.year, 0, 1)) / DAY) })),
    read: { index, value, x: x(index), y: y(value), standing: standing(percentileInBand(value, band)), day: dayOf(i.year, index), normal: band ? [band[1], band[3]] : null },
    indexAt: (px) => nearest(((px - plot.x) / plot.width) * (days - 1)),
    step: (from, by) => held[Math.max(0, Math.min(held.length - 1, held.indexOf(nearest(from)) + by))]!,
  };
}

/** (T2212) the months written under a year: every second one, fewer where they would touch */
const MONTHS_SAID = [[0, 2, 4, 6, 8, 10], [0, 3, 6, 9], [0, 4, 8], [1, 7]] as const, MONTH_ROOM = 32;

/** The round figure nearest to `v`: 1, 2 or 5 times a power of ten. */
function niceOf(v: number): number {
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 5, 10].map((m) => m * p).reduce((a, b) => (Math.abs(Math.log(b / v)) < Math.abs(Math.log(a / v)) ? b : a));
}
