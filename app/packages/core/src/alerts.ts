/**
 * (T234) NOTIFICATIONS, PHONE ONLY (owner 2026-11-05): no server, no push token, no account. Raised as LOCAL
 * notifications by the phone's own background check (`@app/data` `notify/`, every ~15 min at best):
 *
 *   gauge alerts   (T527, owner 2026-11-09: "a clean alerting system like you would have for stocks") ONE MODEL, like a
 *                  brokerage price alert: per gauge, on its flow or its level, "crosses above" or "crosses below" a line.
 *                  The line is either
 *                    a value        in the app's units (m³/s for flow, m for level), or
 *                    a percentile   of the gauge's own record FOR THE DAY ("passes the median / the 75th percentile"):
 *                                   the same per-day-of-year envelope the gauge chart draws (the release's climatology,
 *                                   `bandAt` per day, `valueAtPercentile` on its knots), so the line moves with the
 *                                   date. Kept on the alert as one value per day of the year (`percentileByDay`, worked out
 *                                   from the chart's year series and WORKED OUT AGAIN whenever the app has the record:
 *                                   `refreshAlertLines`, T563): the background check runs headless, with no release open. Only p10..p90: the envelope holds nothing past its outer knots.
 *                  EDGE-TRIGGERED: it fires ONCE when the reading goes from its side of the line to past it, is quiet
 *                  while it stays past, and RE-ARMS only once the reading is back across by a small margin
 *                  (`rearmMargin`: for flow a share of the line, for level a few centimetres), so a reading wobbling
 *                  on the line does not ring.
 *                  The first usable reading only sets the side: an alert saved while already past waits for a crossing.
 *                  (T1694) That reading is the one the editor showed at Save (`startState`), so a rise before the first
 *                  background check is a crossing.
 *                  A reading missing, older than `ALERT_STALE_MS`, a day with no line (no record), or the phone offline:
 *                  nothing fires.
 *   update ready   a newer data release than the one in use: once per release.
 *   new app        (v1.1) a newer app version than the one installed: once per version (`appUpdate.ts`).
 *
 * T527 REPLACED the v1.1 model (four kinds incl. ±% in 24 h, a per-alert cadence, once per water per day). Saved alerts
 * are migrated explicitly (`migrateAlertRule`): above/below a value carry over; a ±% alert has no crossing to become, so
 * it is REFUSED and said on More → Notifications (`RefusedAlert`), never dropped quietly.
 *
 * Every word the notifications and their settings draw is here (AGENTS 33: tests pin the finished strings).
 */
import { CONDITIONS_WORDS } from "./conditions";
import { daysOn, figure, figureIn, levelName } from "./standing";
import { bcClockTime } from "./clock";
import { TIDAL_MEAN } from "./tidal";
import { buildSearchIndex, queryIndex } from "./searchIndex";
import { calendarDayOfYear, localStamp, shortMoment } from "./day";
import { monthAbbr, valueAtPercentile, type Band } from "./flow";

export type AlertQuantity = "discharge" | "level";
export type AlertDirection = "above" | "below";
export const ALERT_DIRECTIONS: readonly AlertDirection[] = ["above", "below"];

/** The line an alert crosses: a fixed value, or a percentile of the gauge's record for the reading's day. */
export type AlertThreshold =
  | { readonly kind: "value"; readonly value: number }
  | {
    readonly kind: "percentile";
    /** 10..90 (`PERCENTILE_MIN`..`PERCENTILE_MAX`): 50 is the median */
    readonly pct: number;
    /** the line for each day of the year (index = day − 1, 366 long), in the quantity's units; null: no record that day */
    readonly byDay: readonly (number | null)[];
  };

/** One gauge alert, as the reader set it. Binds to the STATION (and the water's durable item id), never a section. */
export interface GaugeAlertRule {
  readonly id: string;
  readonly station: string;
  /** the gauge's name as the chart titled it */
  readonly stationName: string;
  readonly quantity: AlertQuantity;
  readonly direction: AlertDirection;
  readonly threshold: AlertThreshold;
  /** the alert's own switch */
  readonly on: boolean;
  /** the water it was set from (a tap opens its Conditions); null: set on the gauge alone (the Conditions map opens) */
  readonly water: { readonly item: string | null; readonly name: string } | null;
  readonly createdAt: number;
}

/** What the phone remembers of an alert between checks. `past` null: no usable reading yet. */
export interface AlertRuleState {
  readonly past: boolean | null;
  /** the reading last evaluated (its time, ISO as the feed wrote it) */
  readonly at?: string | null;
  readonly value?: number | null;
  /** (T1850) `true` only: the side and the value are of a tidal day's average */
  readonly mean?: true;
  /** when it last fired (epoch ms) */
  readonly firedAt?: number | null;
  /** (T1996) the reading it last rang on: a rise in its quiet hours is measured from it */
  readonly rang?: number | null;
  /** (T1996) `true` only: past the line since a crossing in its quiet hours, which was not told; cleared once back, or told as a big rise */
  readonly untold?: true;
  /**
   * (T554 item 1) why the last check could not evaluate it (missing / stale / no-record / off-record / ice / unsure), and since when it has not been
   * evaluated (epoch ms, the first check of the run of skips); cleared by the next evaluation. Shown on the alert's row
   * (`alertListLine`) and in the run log; a gauge silent for ALERT_SILENT_TELL_MS is told once (`silentTold`).
   */
  readonly skipped?: AlertSkip | null;
  readonly skippedSince?: number | null;
  /** (T1694) the time of a newer reading that was seen and could not be evaluated (too old, or a day with no line);
   *  a silence is counted from the newest reading, never from the last one evaluated. Cleared by an evaluation. */
  readonly seenAt?: string | null;
  /** (T554 item 1) when the reader was told this alert's gauge is silent (epoch ms); cleared when it reports again */
  readonly silentTold?: number | null;
  /** (T1990) `true` only, while the alert's quantity is silent: the gauge sends its other one now (its level, and no flow for the ice) */
  readonly other?: true;
  /** (T2138) while the alert's gauge is silent because the app itself has no new gauge data: since when (`feedStoodSince`, epoch ms) */
  readonly still?: number;
}

const HOUR = 3_600_000;
/** A gauge reading older than this is not evaluated (ECCC publishes hourly, about an hour behind). */
export const ALERT_STALE_MS = 6 * HOUR;
/** (T554 item 1) An alert whose gauge has given no usable reading for this long is told once: it cannot be checked. */
export const ALERT_SILENT_TELL_MS = 24 * HOUR;
/** FLOW is back across the line by this fraction of the line before it can fire again (the hysteresis). (T1962) No least step in m³/s:
 *  it was 0.05, most of a small creek's water, so an alert there rang once and then never, even in a flood. */
export const REARM_FRACTION = 0.02;
/** (T1694) LEVEL, in m: never a share of the line. A lake's level is its height above the sea (Kootenay Lake, 532 m), and
 *  2 % of that is more than the lake moves in a year, so its alert rang once and never again. */
export const REARM_LEVEL_M = 0.03;

/** (T1996, owner 2026-12-25: "12 hours") How long an alert stays quiet after it rings: water that sways over the line rang it 27 times in 61 hours. */
export const ALERT_QUIET_MS = 12 * HOUR;
/**
 * (T1996, owner: "Maybe could make exceptions to big rises ? Like if it is significant.") THE RISE THAT STILL RINGS, over the line and over
 * the reading it last rang on: twice the FLOW, or 30 cm of LEVEL. From the readings of 424 gauges in the storm of 2026-12-22 to 25: the
 * Stellako swayed 1.7 times and Adams Lake 12 cm from lowest to highest, and twice the flow was about 20 cm of level. (Owner, the same day: this size.)
 */
export const BIG_RISE_FLOW = 2;
export const BIG_RISE_LEVEL_M = 0.3;

/** The percentiles a reader may pick: the envelope's outer knots bound them (p10, p90). */
export const PERCENTILE_MIN = 10;
export const PERCENTILE_MAX = 90;
/** The quick picks; anything else in range is "Custom". */
export const PERCENTILE_PRESETS: readonly number[] = [10, 25, 50, 75, 90];
/** Days in the per-day line (a leap year's). */
export const DAYS_IN_LINE = 366;

export interface AlertReading {
  readonly at: string;
  readonly value: number;
  /** (T1850) `true` only: `value` is the level averaged over the last tidal day, at a gauge the tide moves */
  readonly mean?: true;
  /** (T1845, T1850) what can't be judged on it now: `rank` (ice can make it too high: no past year is compared with it), `all` (the tide
   *  moves this level, and there is not a whole day of readings to average) */
  readonly unsure?: "rank" | "all";
}

/** `no-record`: the record has no line for that day. (T1760) `off-record`: the gauge's live level is on another zero than its
 *  record (T550), so a level-for-the-day alert there can never ring while that stands. `ice`, `unsure`: `AlertReading.unsure`, its `rank` and its
 *  `all`. In all four the gauge itself reports */
export type AlertSkip = "missing" | "stale" | "no-record" | "off-record" | "ice" | "unsure";
const reports = (w: AlertSkip) => w === "no-record" || w === "off-record" || w === "ice" || w === "unsure";

export interface AlertEvaluation {
  readonly state: AlertRuleState;
  /** the reading crossed the line now: tell it */
  readonly due: boolean;
  /** the line the reading was checked against (null when nothing was evaluated) */
  readonly line: number | null;
  /** why nothing was evaluated (for the run log); null when it was */
  readonly skipped: AlertSkip | null;
}

/**
 * The line for one percentile on every day of the year, from the chart's year envelope (`Series.yearBand`: one `Band`
 * per day, index = day − 1). A day with no envelope is null (no line that day: the alert is not evaluated then).
 */
export function percentileByDay(yearBand: readonly (Band | null)[], pct: number): (number | null)[] {
  return Array.from({ length: DAYS_IN_LINE }, (_, i) => valueAtPercentile(yearBand[i] ?? null, pct / 100));
}

/**
 * (T563) THE LINE FOLLOWS THE RECORD THE PHONE HOLDS NOW. A percentile alert is its percentile; `byDay` is only the
 * line worked out from the gauge's record (headless, the check has no release open), so it is worked out AGAIN whenever
 * the app has the record in hand: a new HYDAT vintage applies by itself. `bandOf` gives the station's year envelope in
 * the alert's quantity, or null when it cannot be read (the old line then stays and the alert is counted in `unread`:
 * a line from the last record is better than none, and the caller says so). A value alert is never touched.
 */
export function refreshAlertLines(rules: readonly GaugeAlertRule[],
                                  bandOf: (station: string, quantity: AlertQuantity) => readonly (Band | null)[] | null):
  { readonly rules: readonly GaugeAlertRule[]; readonly changed: boolean; readonly unread: readonly string[] } {
  let changed = false;
  const unread: string[] = [];
  const next = rules.map((r) => {
    const t = r.threshold;
    if (t.kind !== "percentile") return r;
    const band = bandOf(r.station, r.quantity);
    if (!hasRecord(band)) { unread.push(r.id); return r; }
    const byDay = percentileByDay(band!, t.pct);
    if (byDay.every((v, i) => v === t.byDay[i])) return r;
    changed = true;
    return { ...r, threshold: { ...t, byDay } };
  });
  return { rules: changed ? next : rules, changed, unread };
}

/** Does this year envelope hold any day at all (else no percentile alert can be set on it)? */
export const hasRecord = (yearBand: readonly (Band | null)[] | null | undefined): boolean =>
  !!yearBand && yearBand.some((b) => b !== null);

/** The line for a reading taken at `at`: the value, or the percentile's line on the reading's own day (as the chart). */
export function thresholdAt(t: AlertThreshold, at: string): number | null {
  if (t.kind === "value") return t.value;
  const v = t.byDay[calendarDayOfYear(at) - 1];
  return v === null || v === undefined || !Number.isFinite(v) ? null : v;
}

/** The re-arm margin around a line, in the quantity's units. */
export const rearmMargin = (q: AlertQuantity, line: number): number =>
  q === "level" ? REARM_LEVEL_M : Math.abs(line) * REARM_FRACTION;

/** The later of an alert's last evaluated reading and the last one it only saw (epoch ms), or null: no reading yet. */
function newestSeen(s: AlertRuleState): number | null {
  const t = [s.at, s.seenAt].map((x) => (x ? Date.parse(x) : NaN)).filter(Number.isFinite);
  return t.length ? Math.max(...t) : null;
}

/**
 * Past the line? (T1969) A typed line is compared AS THE NUMBERS ARE SHOWN, so no notice says "Now 2.49 m. That is above your line of
 * 2.49 m.": it rings at 2.50. A line too small to be shown (0.004 is "0") is compared as it is, else an alert below it could never
 * ring. A level for the day says no number, and is compared as it is.
 */
function isPast(r: Rule, m: number, line: number): boolean {
  const as = (v: number) => Number(figureIn(v, r.quantity));
  const shown = r.threshold.kind === "value" && !(line !== 0 && as(line) === 0);
  const [a, b] = shown ? [as(m), as(line)] : [m, line];
  return r.direction === "above" ? a > b : a < b;
}
const isBack = (d: AlertDirection, q: AlertQuantity, m: number, line: number) => {
  const g = rearmMargin(q, line);
  return d === "above" ? m <= line - g : m >= line + g;
};

/** (T1996) In the quiet hours after its last ring? A ring later than now is a phone's clock set back: it keeps nothing quiet. */
const inQuiet = (s: AlertRuleState, nowMs: number): boolean =>
  typeof s.firedAt === "number" && nowMs >= s.firedAt && nowMs - s.firedAt < ALERT_QUIET_MS;
/** (T1996) So much higher than the line and than the last ring that it is told in the quiet hours. An alert for water going below has none. */
function isBigRise(r: Rule, s: AlertRuleState, m: number, line: number): boolean {
  if (r.direction !== "above") return false;
  const from = Math.max(line, s.rang ?? line);
  // a level to the millimetre, as the feed gives it: 1.55 is 30 cm over 1.25
  return r.quantity === "level" ? Math.round((m - from) * 1000) >= BIG_RISE_LEVEL_M * 1000 : from > 0 && m >= from * BIG_RISE_FLOW;
}

type Rule = Pick<GaugeAlertRule, "direction" | "threshold" | "quantity">;

/**
 * ONE ALERT AGAINST ITS NEWEST READING. The first usable reading only sets the side (an alert set while the river is
 * already past its line does not ring at once: that is not a crossing). Then: on its side → past is due; past stays past
 * (quiet) until back across by the margin; between the line and the margin keeps the state. The same reading read again
 * (the feed has not moved) changes nothing. (T1996) A crossing in the quiet hours after a ring is not due, but kept as `untold`: a big rise
 * then, or later before the water is back, is. (T2089) `between`: the readings the feed holds. One since the last check that was back over the line
 * by the margin counts as a check made then, so water that is past the line again now has crossed it; a peak that is over is not told.
 */
export function evaluateAlert(rule: Rule, state: AlertRuleState | null, reading: AlertReading | null,
                              nowMs: number, offRecord = false, between: readonly AlertReading[] = []): AlertEvaluation {
  // (T1850) one moment of the tide says nothing of the average's side: a state kept from one (the editor's, or a feed from before) starts
  // again on the first average, so that change of measure is never told as a crossing
  const { at: _at, value: _value, mean: _mean, rang: _rang, untold: _untold, ...anew } = state ?? { past: null };
  const held: AlertRuleState = state && reading && !!state.mean !== !!reading.mean && reading.unsure !== "all" ? { ...anew, past: null } : state ?? { past: null };
  // (T554 item 1) a skip is kept with since-when (the first of a run of skips); an evaluation clears it. (T1694) A newer
  // reading moves the time a silence counts from. One that comes a day late is still silence, told once: only a reading
  // that is evaluated, or a day with no line (the gauge reports), lets the next silence be told
  const skip = (why: AlertSkip): AlertEvaluation => {
    const at = reading ? Date.parse(reading.at) : NaN, had = newestSeen(held);
    const newer = Number.isFinite(at) && (had === null || at > had);
    const same = !!held.skipped && reports(held.skipped) === reports(why) && !(newer && !reports(why));
    return { state: { ...held, ...(newer ? { seenAt: reading!.at } : {}), ...(reports(why) && held.silentTold ? { silentTold: null } : {}),
                      skipped: why, skippedSince: same ? (held.skippedSince ?? nowMs) : nowMs },
             due: false, line: null, skipped: why };
  };
  const prev: AlertRuleState = held.skipped || held.skippedSince || held.silentTold || held.seenAt
    ? { ...held, skipped: null, skippedSince: null, silentTold: null, seenAt: null } : held;
  if (!reading || !Number.isFinite(reading.value)) return skip("missing");
  const t = Date.parse(reading.at);
  if (!Number.isFinite(t) || nowMs - t > ALERT_STALE_MS) return skip("stale");
  // (T1694) `offRecord`: the reading is on another zero than the gauge's record (T550), so no past year compares with it
  if (offRecord && rule.threshold.kind === "percentile") return skip("off-record");
  if (reading.unsure === "all") return skip("unsure");
  if (reading.unsure && rule.threshold.kind === "percentile") return skip("ice");
  const line = thresholdAt(rule.threshold, reading.at);
  if (line === null) return skip("no-record");
  // the same reading again, or (T1694) one from before the reading the alert was saved on: nothing new
  if (prev.at && prev.past !== null && (prev.at === reading.at || (t < Date.parse(prev.at) && Date.parse(prev.at) <= nowMs)))
    return { state: prev, due: false, line, skipped: null };
  const m = reading.value;
  const seen = { at: reading.at, value: m, ...(reading.mean ? { mean: true as const } : {}) };
  if (prev.past === null) return { state: { ...prev, ...seen, past: isPast(rule, m, line) }, due: false, line, skipped: null };
  const { untold, ...rest } = prev;
  const big = isBigRise(rule, prev, m, line);
  // not after readings that could not be judged (ice, another zero), nor against a tidal day's average: one reading says nothing there
  const wentBack = !reading.mean && !(held.skipped && reports(held.skipped)) && !!prev.at && between.some((b) => {
    const at = Date.parse(b.at), then = thresholdAt(rule.threshold, b.at);
    return at > Date.parse(prev.at!) && at < t && then !== null && isBack(rule.direction, rule.quantity, b.value, then);
  });
  if (!prev.past || wentBack) {
    const past = isPast(rule, m, line);
    const due = past && (big || !inQuiet(prev, nowMs));
    return { state: { ...rest, ...seen, past, ...(past && !due ? { untold: true as const } : {}) }, due, line, skipped: null };
  }
  if (isBack(rule.direction, rule.quantity, m, line)) return { state: { ...rest, ...seen, past: false }, due: false, line, skipped: null };
  const due = !!untold && big;
  return { state: { ...rest, ...seen, past: true, ...(untold && !due ? { untold } : {}) }, due, line, skipped: null };
}

/**
 * (T1694) A NEW ALERT'S FIRST STATE: the side of the line the reading shown in the editor was on, so a crossing before the
 * first background check is one. Null when that reading is missing or too old: the first check sets the side then. (T1999) One that waits for
 * the ice says so from the start.
 */
export function startState(rule: Rule, reading: AlertReading | null, nowMs: number): AlertRuleState | null {
  const e = evaluateAlert(rule, null, reading, nowMs);
  return e.skipped && e.skipped !== "ice" ? null : e.state;
}

export interface AlertFire { readonly rule: GaugeAlertRule; readonly reading: AlertReading; readonly line: number }

export interface AlertsResult {
  readonly states: Readonly<Record<string, AlertRuleState>>;
  /** the alerts to tell now, in the alerts' order, with the reading and the line it crossed */
  readonly fire: readonly AlertFire[];
  readonly skipped: readonly AlertSkip[];
  /** (T554 item 1) the alerts whose gauge has given no usable reading for ALERT_SILENT_TELL_MS, to tell once now */
  readonly silent: readonly GaugeAlertRule[];
}

/** EVERY ALERT, ONE CHECK: each switched-on alert against its gauge's newest reading. An alert switched off is skipped.
 *  (T1990) `otherOf`: the newest reading of the gauge's other quantity, asked only where the alert's own is silent.
 *  (T2089) `betweenOf`: every reading the feed holds of the alert's quantity (`heldReadings`).
 *  (T2138) `stood`: since when no gauge at all has a new reading (`feedStoodSince`). After a day of it one alert speaks for all, once, and
 *  no gauge is called silent; when the readings come back, a gauge that stays silent is told as before. One told before keeps its own words. */
export function evaluateAlerts(rules: readonly GaugeAlertRule[], states: Readonly<Record<string, AlertRuleState>>,
                               readingOf: (r: GaugeAlertRule) => AlertReading | null, nowMs: number,
                               offRecord: (r: GaugeAlertRule) => boolean = () => false,
                               otherOf: (r: GaugeAlertRule) => AlertReading | null = () => null,
                               betweenOf: (r: GaugeAlertRule) => readonly AlertReading[] = () => [], stood: number | null = null): AlertsResult {
  const out: Record<string, AlertRuleState> = {};
  const fire: AlertFire[] = [];
  const skipped: AlertSkip[] = [];
  const silent: GaugeAlertRule[] = [];
  let told = rules.some((r) => r.on && stood !== null && states[r.id]?.still !== undefined && states[r.id]!.silentTold);
  for (const r of rules) {
    if (!r.on) continue;
    const reading = readingOf(r);
    const { other: _was, still: was0, ...was } = states[r.id] ?? { past: null };
    const held: AlertRuleState = was0 !== undefined && stood === null ? { ...was, silentTold: null } : was;
    const e0 = evaluateAlert(r, states[r.id] ? held : null, reading, nowMs, offRecord(r), betweenOf(r));
    const other = silentGauge(e0.state) ? otherOf(r) : null;
    const e = other && nowMs - Date.parse(other.at) <= ALERT_STALE_MS ? { ...e0, state: { ...e0.state, other: true as const } }
      : stood !== null && silentGauge(e0.state) && (was0 !== undefined || !e0.state.silentTold) ? { ...e0, state: { ...e0.state, still: stood } } : e0;
    if (e.skipped) skipped.push(e.skipped);
    out[r.id] = e.due ? { ...e.state, firedAt: nowMs, rang: reading!.value } : e.state;
    if (e.due) fire.push({ rule: r, reading: reading!, line: e.line! });
    const s = e.state;
    // (T1694) an old reading in hand says since when; with none (the gauge left the feed), since this phone first saw that
    const from = s.still !== undefined ? s.still : s.skipped === "stale" ? silentFrom(s) : s.skippedSince!;
    if (silentGauge(s) && !s.silentTold && nowMs - from >= ALERT_SILENT_TELL_MS) {
      if (s.still !== undefined) {
        if (told) continue;
        told = true;
      }
      out[r.id] = { ...s, silentTold: nowMs };
      silent.push(r);
    }
  }
  // (T2138) told for every alert, so that none speaks again when the one that spoke is edited, switched off or deleted
  if (told) for (const [id, s] of Object.entries(out)) if (s.still !== undefined && !s.silentTold) out[id] = { ...s, silentTold: nowMs };
  return { states: out, fire, skipped, silent };
}

type Row = readonly [string, number | null, number | null];
const valueOf = (r: Row, q: AlertQuantity) => (q === "level" ? r[1] : r[2]);

/** (T2138, owner 2026-12-29) Since when the app itself has no new gauge data: the newest reading of all gauges, where even that is too old
 *  to use. Null: some gauge has a new one. A feed with no reading at all (it keeps the last 6 hours only, and is still written while the
 *  government's service stands) counts from the newest the alerts have seen; null where they have seen none. */
export function feedStoodSince(stations: Readonly<Record<string, readonly Row[]>>, nowMs: number,
                               states: Readonly<Record<string, AlertRuleState>> = {}): number | null {
  let newest = -Infinity;
  for (const rows of Object.values(stations)) for (const r of rows) { const t = Date.parse(r[0]); if (t > newest) newest = t; }
  if (Number.isFinite(newest)) return nowMs - newest > ALERT_STALE_MS ? newest : null;
  for (const s of Object.values(states)) newest = Math.max(newest, s.still ?? -Infinity, newestSeen(s) ?? -Infinity);
  return Number.isFinite(newest) ? newest : null;
}

/** (T2089) Every reading of a quantity in the feed's rows (about the last 6 hours), as they stand there. */
export const heldReadings = (rows: readonly Row[] | undefined, quantity: AlertQuantity): readonly AlertReading[] =>
  (rows ?? []).flatMap((r) => { const v = valueOf(r, quantity); return v !== null && Number.isFinite(v) ? [{ at: r[0], value: v }] : []; });

/** The newest reading of a quantity in the feed's rows (`[time, level, discharge]`), or null. */
export function newestReading(rows: readonly Row[] | undefined, quantity: AlertQuantity): AlertReading | null {
  if (!rows) return null;
  let best: AlertReading | null = null;
  let bestT = -Infinity;
  for (const r of rows) {
    const v = valueOf(r, quantity);
    const t = Date.parse(r[0]);
    if (v === null || v === undefined || !Number.isFinite(v) || !Number.isFinite(t) || t <= bestT) continue;
    best = { at: r[0], value: v };
    bestT = t;
  }
  return best;
}

/**
 * WHAT AN ALERT IS CHECKED AGAINST: the newest reading of its quantity, (T1850) or the level's average over the last tidal day where the tide
 * moves it, (T1845) marked where ice can make it too high. `obs`: what the feed's rows file says of its gauges.
 */
export function alertReading(obs: { readonly stations: Readonly<Record<string, readonly Row[]>>; readonly ice?: readonly string[];
                                    readonly tidal?: Readonly<Record<string, number | null>> }, station: string, quantity: AlertQuantity): AlertReading | null {
  const r = newestReading(obs.stations[station], quantity);
  if (!r) return null;
  const mean = quantity === "level" ? obs.tidal?.[station] : undefined;
  if (mean === null) return { ...r, unsure: "all" };
  return { ...r, ...(mean !== undefined ? { value: mean, mean: true as const } : {}), ...(obs.ice?.includes(station) ? { unsure: "rank" as const } : {}) };
}

/** Read a number the reader typed ("12.5", "12,5", " 3 "); null when it is not one. (T1694, owner's yes 2026-12-22) A
 *  comma with three digits after it is a thousand ("1,250" is 1250); after a leading 0 it is a decimal ("0,250"). */
export function parseAlertValue(text: string): number | null {
  const typed = text.trim();
  const t = /^-?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(typed) ? typed.replaceAll(",", "") : typed.replace(",", ".");
  if (!/^-?\d+(\.\d+)?$|^-?\.\d+$/.test(t)) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}

/** A percentile the reader may pick: a whole number from 10 to 90 (the envelope's outer knots). */
export const percentileOk = (p: number | null): p is number =>
  p !== null && Number.isInteger(p) && p >= PERCENTILE_MIN && p <= PERCENTILE_MAX;

// ── saved alerts from before T527 ───────────────────────────────────────────────────────────────────────────────────

/** An alert a saved file held that this version cannot keep, in words: shown on More → Notifications until dismissed. */
export interface RefusedAlert { readonly line: string; readonly why: string }

export type Migrated = { readonly rule: GaugeAlertRule } | { readonly refused: RefusedAlert };

const isQuantity = (q: unknown): q is AlertQuantity => q === "discharge" || q === "level";
const isDirection = (d: unknown): d is AlertDirection => d === "above" || d === "below";

function thresholdOf(t: unknown): AlertThreshold | null {
  if (!t || typeof t !== "object") return null;
  const o = t as Record<string, unknown>;
  if (o.kind === "value" && typeof o.value === "number" && Number.isFinite(o.value)) return { kind: "value", value: o.value };
  if (o.kind === "percentile" && typeof o.pct === "number" && percentileOk(o.pct) && Array.isArray(o.byDay)
      && o.byDay.length === DAYS_IN_LINE && o.byDay.every((v) => v === null || (typeof v === "number" && Number.isFinite(v))))
    return { kind: "percentile", pct: o.pct, byDay: o.byDay as (number | null)[] };
  return null;
}

/**
 * EVERY SAVED ALERT THROUGH ONE READER (T527). The current shape reads as is. Before T527 (v1: `direction`; v1.1: `kind`
 * above/below/rise/fall, a cadence `gapH`): above / below a value IS a crossing alert — kept, with its switch and its
 * state (the cadence is gone: once per crossing replaces it). A ±% in 24 h alert has no line to cross, so it is REFUSED
 * with its words, and so is anything unreadable: the caller keeps the refusals for the page and reports them.
 */
export function migrateAlertRule(r: unknown): Migrated {
  const unreadable: Migrated = { refused: { line: NOTIFY_WORDS.refused.unreadableLine, why: NOTIFY_WORDS.refused.unreadable } };
  if (!r || typeof r !== "object") return unreadable;
  const o = r as Record<string, unknown>;
  if (typeof o.id !== "string" || typeof o.station !== "string" || !isQuantity(o.quantity)) return unreadable;
  const stationName = typeof o.stationName === "string" ? o.stationName : o.station;
  const w = o.water as { item?: unknown; name?: unknown } | null | undefined;
  const base = {
    id: o.id, station: o.station, stationName, quantity: o.quantity, on: o.on !== false,
    water: w && typeof w.name === "string" ? { item: typeof w.item === "string" ? w.item : null, name: w.name } : null,
    createdAt: typeof o.createdAt === "number" ? o.createdAt : 0,
  };
  const t = thresholdOf(o.threshold);
  if (t && isDirection(o.direction)) return { rule: { ...base, direction: o.direction, threshold: t } };
  const old = o.kind ?? o.direction;
  if (isDirection(old) && typeof o.value === "number" && Number.isFinite(o.value))
    return { rule: { ...base, direction: old, threshold: { kind: "value", value: o.value } } };
  if ((old === "rise" || old === "fall") && typeof o.value === "number" && Number.isFinite(o.value)) {
    const q = CONDITIONS_WORDS.quantity[o.quantity];
    return { refused: { line: `${stationName} · ${q} ${old === "rise" ? "rises" : "falls"} ${figure(o.value)} % or more within 24 hours`,
                        why: NOTIFY_WORDS.refused.change } };
  }
  return unreadable;
}

// ── words ───────────────────────────────────────────────────────────────────────────────────────────────────────────

const unitOf = (q: AlertQuantity) => CONDITIONS_WORDS.unit[q];
const quantityWord = (q: AlertQuantity) => CONDITIONS_WORDS.quantity[q].toLowerCase();


/** "Nov 9", from the reading's own date (the day whose line it was checked against). */
export function readingDay(at: string): string {
  const m = Number(at.slice(5, 7)), d = Number(at.slice(8, 10));
  return `${monthAbbr(m - 1)} ${d}`;
}

export const NOTIFY_WORDS = {
  intro: "The phone makes the notifications. Nothing is sent to a server. The app checks the gauges and the data "
    + "by itself, about every 15 minutes. Android may check less often when you are not using the phone.",
  /**
   * (T722 F3, audit G3) iOS has no interval to promise: expo-background-task submits a BGProcessingTaskRequest
   * (`BackgroundTaskScheduler.swift:92`), which iOS runs when the phone is idle, often overnight; none in Low Power Mode
   * or for an app swiped away in the app switcher (until it is opened again).
   */
  introIos: "The phone makes the notifications. Nothing is sent to a server. The app checks the gauges and the data "
    + "by itself, when iOS lets it run in the background. iOS runs these checks when you are not using the phone, often overnight. "
    + "A notice can come hours late. No checks run in Low Power Mode, or after you swipe the app away, until you open it again.",
  /**
   * (T739) WITH PUSH WAKE-UPS (this build registered a push token with our server): the worker sends a content-free
   * "check now" when a feed changes or a new release is out; the check and every notice are still made on the phone.
   * The server learns a push token and the platform, never the alerts, the waters or a location.
   */
  introPushIos: "The phone makes the notifications. The server can send this phone a silent signal to check now. "
    + "The server sends the signal when the gauge, salmon, in-season or stocking data changes. The server also sends one when new "
    + "regulations data is ready. The app then checks the gauges and the data by itself. The server keeps only a push "
    + "token for this phone. The server never knows your alerts, your waters or where you are. iOS may still delay a "
    + "check, often in Low Power Mode. iOS does not wake an app you swiped away until you open it again.",
  /**
   * (T822) THE PUSH REGISTRATION, said under the intro (a build with push): whether our server can wake this phone, and
   * why not when it cannot. Never silent: before T822 a phone that never registered looked exactly like one that had.
   */
  push: {
    idle: "This phone is not set up for server signals yet. The app sets up this phone when you turn on a notification.",
    sending: "Setting up this phone for server signals…",
    registered: (at: string) => `This phone is set up for server signals (${at}).`,
    withdrawn: "Server signals are off, because no notification is on. The server keeps no push token for this phone.",
    failed: (why: string, offline: boolean) => `The app could not set up this phone for server signals${offline ? " (no connection)" : ""}: ${why}. `
      + "The app will try again the next time it starts.",
    /** (review 2026-11-20, L1) the worker's per-address limit twice (several phones behind one address): not a fault */
    pending: "Server signal setup is pending. The server is busy for this connection. The app will try again the next time it starts.",
    /** (re-review 2026-11-20) the same limit on the way OFF: the token is still on our server until the next start */
    pendingOff: "Turning off server signals is pending. The server is busy for this connection. The app will try again the next time it starts.",
    retry: "Try again",
  },
  master: { label: "Notifications", on: "On", off: "Off", hint: "Turn off to stop every notification from this app." },
  /**
   * (T1761, owner 2026-12-22) THE TWO QUESTIONS ON MORE → NOTIFICATIONS. PROPOSED WORDS until the owner agrees. `off`: before the top
   * switch turns every switch on the page off. `on`: a switch turned on while all notifications are off.
   */
  ask: {
    off: { title: "Turn off all notifications?",
           text: "This turns off every gauge alert and every other notification. Your alerts stay in the list. You can turn each one on again.",
           yes: "Turn off all", no: "Cancel" },
    on: { title: "Turn notifications on?",
          text: "All notifications are off. This turns on notifications, but only the one that you picked.",
          yes: "Turn on", no: "Cancel" },
  },
  updateReady: { label: "New regulations data", hint: "Tell me when new regulations data is ready to download." },
  appVersion: { label: "New app version", hint: "Tell me when a newer version of the app is out." },
  permission: {
    granted: "This phone lets the app notify you.",
    denied: "Notifications are blocked for this app in the phone's settings, so none can be shown.",
    undetermined: "The phone will ask you to allow notifications when you turn one on.",
    open: "Open the phone's settings",
    asking: "Asking the phone…",
  },
  /** (T2041) one kind turned off in the phone's settings while the app itself may notify (an Android channel). The
   *  owner's yes to all four 2026-12-26 (r109-less-2; the other three: q-words-141) */
  kindOff: {
    gauges: "Gauge alerts are turned off in the phone's settings, so none can be shown.",
    stocking: "Stocked lake alerts are turned off in the phone's settings, so none can be shown.",
    updates: "Notifications about new regulations data are turned off in the phone's settings, so none can be shown.",
    app: "Notifications about new app versions are turned off in the phone's settings, so none can be shown.",
  },
  sections: { alerts: "Gauge alerts", other: "Other notifications" },
  alerts: {
    none: "No gauge alerts yet. Add one here, or from a gauge's chart on a water's Conditions: \"Alert me\".",
    /** (T1996) the quiet hours and the big rise, as `alertBrief`'s last line; the owner's yes 2026-12-25 (q-words-134) */
    how: "An alert tells you when the gauge crosses its line. It is ready again after the reading crosses back. "
      + "In the next 12 hours it tells you again only if the water rose a lot.",
    add: "Add an alert",
    remove: "Delete",
    removeAloud: (line: string) => `Delete the alert: ${line}`,
    switchAloud: (line: string) => `Alert on: ${line}`,
    lastFired: (ms: number) => `last fired ${localStamp(ms)}`,
    notFired: "not fired yet",
    /** (T554 item 1) the alert's gauge gave no usable reading at the last check */
    silent: (ms: number) => `gauge not reporting since ${localStamp(ms)}`,
    /** (T2138) the same place, while the app itself has no new gauge data */
    still: (ms: number) => `no new gauge data since ${localStamp(ms)}`,
    /** (T1990, owner's yes 2026-12-25 to the first) the same place, while the gauge sends its other quantity */
    onlyOther: (q: AlertQuantity) => (q === "level" ? "This gauge sends no water level now, only its flow." : "This gauge sends no flow now, only its water level."),
    off: "off",
    /** (T1760, owner 2026-12-22, "Say it in the alert's row") under an alert its gauge can no longer ring (`cannotRing`) */
    /** (T1999, owner 2026-12-25, q-words-136) on the form and under an alert on a level for the day, while its gauge is in ice (T1845) */
    ice: "Ice can make this gauge read too high. The alert waits until the ice is gone.",
    cannotRing: "This alert cannot ring. This gauge has no past data on its level.",
    /** (T1769, owner 2026-12-24, "The new words in the row") the same place, for a gauge that closed */
    closedGauge: "This alert cannot ring. This gauge does not report any more.",
  },
  /**
   * (T1575, owner 2026-12-14, pick A) THE CROSSING NOTICE, in short sentences: what happened, the reading now, how it
   * compares. A value line says above/below the owner's own number; a percentile line says how many of 10 days the
   * reading beats (`daysBeaten`), so the sentence is true for the direction that was crossed.
   */
  notice: {
    title: (where: string, q: AlertQuantity, d: AlertDirection) => `${where}: ${quantityWord(q)} went ${d === "above" ? "up" : "down"}`,
    /** (T1694, owner's yes 2026-12-22 to "flow is low for the day" or "high for the day") a line of past years moves with the date,
     *  so crossing it is not always a move of the river: the title says how it stands. At the middle level, or past a line on
     *  the other side of it ("above the very low level"), it is neither, and the title only names the alert */
    dayTitle: (where: string, q: AlertQuantity, d: AlertDirection, pct: number) =>
      `${where}: ${quantityWord(q)} ${d === "above" && pct > 50 ? "is high for the day" : d === "below" && pct < 50 ? "is low for the day" : "alert"}`,
    now: (reading: string, unit: string, time: string) => `Now ${reading} ${unit} (${time}).`,
    /** (T1850) at a gauge the tide moves */
    mean: TIDAL_MEAN,
    againstValue: (d: AlertDirection, line: string, unit: string) => `That is ${d} your line of ${line} ${unit}.`,
    againstDays: (d: AlertDirection, n: number, day: string) => `That is ${daysOn(d === "above", n, day)}.`,
    gauge: (name: string) => `Gauge: ${name}.`,
  },
  /** "Add an alert" on More → Notifications: step 1, the gauge */
  add: {
    title: "Add an alert",
    step: "1. Pick a gauge",
    search: "Search gauges by name or number",
    searchAloud: "Search for a gauge to set an alert on",
    none: "No gauge by that name or number.",
    loading: "Reading the gauges…",
    failedList: "The app could not load the gauges",
    failedGauge: "The app could not load this gauge",
    noQuantity: "You cannot set an alert on this gauge. The app has no past flow or level data for this gauge.",
    cancel: "Cancel",
  },
  /** the editor: steps 2 and 3, the condition and the value (the gauge card's "Alert me", and after step 1 above) */
  editor: {
    title: (gauge: string) => `Alert on ${gauge}`,
    quantity: "Quantity",
    value: (q: AlertQuantity) => `Value in ${unitOf(q)}`,
    /** (T1968) the short form: "Tell me when the flow goes" [Above | Below], the number, and its two buttons */
    tell: (q: AlertQuantity) => `Tell me when the ${quantityWord(q)} goes`,
    ways: { above: "Above", below: "Below" } as Record<AlertDirection, string>,
    less: "A little lower",
    more: "A little higher",
    toDays: "Or pick high or low for the day",
    toValue: "Or type a number",
    save: "Save alert",
    cancel: "Cancel",
    bad: "Type a number.",
    now: (q: AlertQuantity, v: number) => `Now ${figureIn(v, q)} ${unitOf(q)}`,
    nowUnknown: "No reading now",
    /** (T1963, owner 2026-12-25) a reading too old to be "now", with its own time */
    last: (q: AlertQuantity, v: number, at: string) => `Last reading ${figureIn(v, q)} ${unitOf(q)}, ${at}`,
    normal: (q: AlertQuantity, lo: number, hi: number) => `normal today ${figureIn(lo, q)}–${figureIn(hi, q)} ${unitOf(q)}`,
    normalUnknown: "no range of past years for today",
    loading: "Reading the gauge…",
    /** (T1850) under the line picked, for the level of a gauge the tide moves */
    tidal: "The tide moves the water here. So this alert uses the average of the last 25 hours, high and low tides together.",
    /** why the percentile line cannot be picked (the chip is shown disabled, with this under it) */
    noRecord: (q: AlertQuantity) => `You cannot set a level-for-the-day alert here. This gauge has no past data on its ${quantityWord(q)}.`,
    recordLoading: "Reading the gauge's record…",
    recordFailed: (why: string) => `The gauge's record could not be read, so no level for the day can be set: ${why}`,
  },
  /** (T234) the gauge card's control */
  alertMe: {
    button: "Alert me",
    hint: "Get a notification when this gauge crosses a line you set",
    saved: "Saved. Manage alerts in More → Notifications.",
    on: (n: number) => (n === 1 ? "1 alert on this gauge" : `${n} alerts on this gauge`),
  },
  /** (T527) saved alerts this version could not keep */
  refused: {
    title: "Alerts not kept",
    note: "The app could not keep these old alerts. This version only sends an alert when a gauge crosses a line. Set them again if you still want them.",
    change: "alerts for a change within a day are no longer available",
    unreadable: "the app could not read this alert",
    unreadableLine: "A saved alert",
    /** (T554 item 2) the whole alerts file (notify.json) could not be read: kept aside, never overwritten unkept */
    fileLine: "Your saved alerts",
    file: "the app could not read the alerts. The app kept a copy on this phone",
    item: (r: RefusedAlert) => `${r.line}: ${r.why}`,
    ok: "OK, remove this note",
  },
  runs: {
    title: "Last background checks",
    none: "No background check has run yet.",
    note: "When the phone ran the app's check, to measure how late alerts can be.",
  },
  /** the Android notification channels (the phone's own settings list them by these names) */
  channels: {
    gauges: { name: "Gauge alerts", description: "When a gauge crosses a line you set" },
    updates: { name: "Regulations data", description: "When newer regulations data is ready" },
    app: { name: "App updates", description: "When a newer version of the app is out" },
  },
  run: {
    offline: "offline",
    failed: (why: string) => `failed: ${why}`,
    fired: (n: number) => (n === 1 ? "1 alert" : `${n} alerts`),
    /** (T554 item 1) alerts not checked this run because their gauge gave no usable reading */
    silent: (n: number) => (n === 1 ? "1 alert's gauge not reporting" : `${n} alerts' gauges not reporting`),
    quiet: "nothing to tell",
    updateReady: "new data ready",
    appVersion: "new app version",
    noRules: "no alerts set",
    /** (T739) the run a push from our server started (the periodic ones say nothing of how they began) */
    woke: "started by the server",
    /** (T739) that wake started downloading the newer regulations data */
    downloading: "new data downloading",
    /** (T676 item 2) the gauge feed asks for a newer app: the alerts wait for the app update (not a failure) */
    appTooOld: "gauge alerts wait for the app update",
    /** (T200) the same of the stocking feed */
    stockingTooOld: "stocked lake alerts wait for the app update",
  },
} as const;

/** The line in words: "30 m³/s" / "the level that 8 of 10 days are under at this time of year". */
function thresholdWords(r: Pick<GaugeAlertRule, "quantity" | "threshold">): string {
  return r.threshold.kind === "value" ? `${figureIn(r.threshold.value, r.quantity)} ${unitOf(r.quantity)}`
    : levelName(r.threshold.pct);
}

/** An alert in words: "Flow crosses above 30 m³/s" / "Level crosses below the middle level for this time of year". */
export function alertLine(r: Pick<GaugeAlertRule, "quantity" | "direction" | "threshold">): string {
  return `${CONDITIONS_WORDS.quantity[r.quantity]} crosses ${r.direction} ${thresholdWords(r)}`;
}

/** (T554 item 1) The gauge gave no usable reading (none, or too old) at the last check: the alert could not be checked.
 *  A day with no line (`no-record`) is not silence: the gauge is reporting, the record has no line that day. */
export const silentGauge = (s: AlertRuleState | null | undefined): boolean =>
  !!s && (s.skipped === "missing" || s.skipped === "stale") && typeof s.skippedSince === "number";

/** (T1760) What an alert that is on and can never ring says under its line, or null. Known from the last check; (T1769) `closed`: its
 *  gauge is known to be off the real-time list. */
export const alertCannotRing = (r: Pick<GaugeAlertRule, "on">, s: AlertRuleState | null | undefined, closed = false): string | null =>
  (!r.on ? null : closed ? NOTIFY_WORDS.alerts.closedGauge : s?.skipped === "off-record" ? NOTIFY_WORDS.alerts.cannotRing : null);

/** (T1999) What an alert that waits for the ice says under its line, or null: known from the last check. */
const alertWaits = (r: Pick<GaugeAlertRule, "on">, s: AlertRuleState | null | undefined): string | null =>
  (r.on && s?.skipped === "ice" ? NOTIFY_WORDS.alerts.ice : null);

/** Since when a silent alert's gauge has not reported: its newest reading's time, else the first silent check. */
const silentFrom = (s: AlertRuleState): number => newestSeen(s) ?? s.skippedSince!;

/** The list's one line: "Vedder Crossing · Flow crosses above 30 m³/s · last fired 2026-11-05 at 14:05 PT", and
 *  (T554 item 1) "· gauge not reporting since …" while its gauge is silent. (T1769) Not for a `closed` gauge: that time would be
 *  the app's first look, long after it closed (`alertCannotRing` says it). */
export function alertListLine(r: GaugeAlertRule, s: AlertRuleState | null | undefined, closed = false): string {
  const W = NOTIFY_WORDS.alerts;
  const parts = [r.stationName, alertLine(r), !r.on ? W.off : s?.firedAt ? W.lastFired(s.firedAt) : W.notFired];
  if (r.on && !closed && silentGauge(s)) parts.push(s!.other ? W.onlyOther(r.quantity) : s!.still !== undefined ? W.still(s!.still) : W.silent(silentFrom(s!)));
  return parts.join(" · ");
}

/** (T1968) One alert's row in the list, a line each: its gauge, "Flow goes above 30 m³/s", and how it is doing. */
export function alertRowLines(r: GaugeAlertRule, s: AlertRuleState | null | undefined, closed = false): { gauge: string; when: string; status: string } {
  const W = NOTIFY_WORDS.alerts;
  const line = r.threshold.kind === "percentile" && PERCENTILE_PRESETS.includes(r.threshold.pct as never)
    ? `“${dayLevelName(r.threshold.pct)}” for the day` : thresholdWords(r);
  const status = !r.on ? W.off : s?.firedAt ? W.lastFired(s.firedAt) : W.notFired;
  const silent = !(r.on && !closed && silentGauge(s)) ? null : s!.other ? W.onlyOther(r.quantity) : s!.still !== undefined ? W.still(s!.still) : W.silent(silentFrom(s!));
  // what can never ring, or waits for the ice, says so, and when it did ring stays beside it
  const cannot = alertCannotRing(r, s, closed) ?? alertWaits(r, s);
  if (cannot) return { gauge: r.stationName, when: `${CONDITIONS_WORDS.quantity[r.quantity]} goes ${r.direction} ${line}`, status: s?.firedAt ? `${cannot} ${status.charAt(0).toUpperCase() + status.slice(1)}.` : cannot };
  const said = silent === null ? status : s?.firedAt ? `${status} · ${silent}` : silent;
  return { gauge: r.stationName, when: `${CONDITIONS_WORDS.quantity[r.quantity]} goes ${r.direction} ${line}`,
           status: said.charAt(0).toUpperCase() + said.slice(1) };
}

/** (T554 item 1) The one notification when an alert's gauge has been silent for ALERT_SILENT_TELL_MS. */
export function alertSilentNotification(r: GaugeAlertRule, s: AlertRuleState): { title: string; body: string } {
  const where = r.water?.name ?? r.stationName;
  const title = `${where}: ${quantityWord(r.quantity)} alert`;
  if (s.still !== undefined) return { title: "No new gauge data", body: `The app has had no new gauge data since ${localStamp(s.still)}, so your alerts cannot be checked.` };
  // (T1990) the gauge works, and sends its other quantity
  if (s.other) return { title, body: `${NOTIFY_WORDS.alerts.onlyOther(r.quantity)} So this alert cannot be checked. It is checked again as soon as the gauge sends its ${quantityWord(r.quantity)}. ${NOTIFY_WORDS.notice.gauge(r.stationName)}` };
  return {
    title,
    body: `${r.stationName} has not reported since ${localStamp(silentFrom(s))}, so this alert cannot be checked. ` +
      "It is checked again as soon as the gauge reports.",
  };
}

/** What the editor knows of the gauge now: its reading (and when), to say where it stands against the line. */
export interface AlertNow { readonly value: number; readonly at: string }

/** (T1968) A preset level's plain name on the short form: "High" is the 75th. */
export const dayLevelName = (pct: number): string =>
  pct === 50 ? "Middle" : pct <= 10 ? "Very low" : pct < 50 ? "Low" : pct >= 90 ? "Very high" : "High";

/** (T1968) One press of − or + beside the number: 0.1 m for a level; for a flow the 1, 2 or 5 nearest under a tenth of it. */
export function alertStep(v: number, q: AlertQuantity): number {
  if (q === "level") return 0.1;
  const tenth = Math.max(Math.abs(v) / 10, 0.01);
  const ten = 10 ** Math.floor(Math.log10(tenth));
  return (tenth / ten >= 5 ? 5 : tenth / ten >= 2 ? 2 : 1) * ten;
}

/** (T1968) The number after a press: the next whole step up or down; a flow stops at zero, unless it is under it already (the tide). */
export function alertStepped(v: number, q: AlertQuantity, way: 1 | -1): number {
  const step = alertStep(v, q), at = v / step, near = 1e-6;
  const to = (way > 0 ? Math.floor(at + near) + 1 : Math.ceil(at - near) - 1) * step;
  return q !== "level" && v >= 0 ? Math.max(0, to) : to;
}

/**
 * (T1968) THE SHORT FORM'S LAST LINE: what will happen, in as few words as are true. The gauge, the quantity, the way and the
 * number are all on the form above it, so they are not said again. (T1998) `unsure`: `now` does not say the side of the line the alert is on
 * (one moment of the tide, and the alert goes by the day's average; T1999: a reading in ice, against past years): "already" is left out.
 */
export function alertBrief(r: Pick<GaugeAlertRule, "quantity" | "direction" | "threshold">, now: AlertNow | null = null, unsure = false): string {
  const q = quantityWord(r.quantity), back = r.direction === "above" ? "below" : "above";
  const line = now ? thresholdAt(r.threshold, now.at) : null;
  const parts: string[] = [];
  if (r.threshold.kind === "percentile")
    parts.push(line !== null && now ? `The number changes with the date. For ${readingDay(now.at)} it is ${figureIn(line, r.quantity)} ${unitOf(r.quantity)}.`
                                    : "The number changes with the date.");
  parts.push(!unsure && now && line !== null && isPast(r, now.value, line)
    ? `The ${q} is already ${r.direction} this. You get a notification after it goes ${back} and then ${r.direction} again.`
    : `You get a notification when it goes ${r.direction}. If it goes ${r.direction} again in the next 12 hours, `
      + (r.direction === "above" ? "you get one only if the water rose a lot." : "you do not get one."));
  return parts.join(" ");
}

/** The range of past years (the middle half) for a day from its envelope: p25–p75, as the chart's band draws it; null without one. */
export function normalRangeOf(band: Band | null | undefined): { lo: number; hi: number } | null {
  return band ? { lo: band[1], hi: band[3] } : null;
}

/** Beside the editor's value: "Now 31.2 m³/s · normal today 12–25 m³/s". (T1963) `last`: with no reading now, the newest one in hand and
 *  its own time, "Last reading 3.4 m³/s, 23 Dec 12:15"; `ref`: now, for the year. No range beside it: the range in hand is that day's. */
export function alertContextLine(q: AlertQuantity, current: number | null, normal: { lo: number; hi: number } | null,
                                 last: AlertNow | null = null, ref = 0, zone?: string): string {
  const W = NOTIFY_WORDS.editor;
  if (current === null && last) return W.last(q, last.value, shortMoment(Date.parse(last.at), ref, zone).replace(",", ""));
  return [current !== null ? W.now(q, current) : W.nowUnknown,
          normal ? W.normal(q, normal.lo, normal.hi) : W.normalUnknown].join(" · ");
}

/**
 * How many of 10 days a crossing reading beats, so the notice is TRUE. The line is the level that `pct` percent of days
 * are lower than: above it, the reading is higher than `pct`/10 of 10 days; below it, lower than the other
 * (100 - pct)/10. Whole days, rounded down (a custom 85 says 8, never more than the line proves); 10..90 gives 1..9.
 */
export function daysBeaten(pct: number, direction: AlertDirection): number {
  return Math.floor((direction === "above" ? pct : 100 - pct) / 10);
}

/**
 * The notification an alert raises (T1575) — only what the gauge page shows, in plain short sentences:
 * "Cowichan River: flow is high for the day" / "Now 41.2 m³/s (14:00 PT). That is higher than on 8 of 10 days for Nov 9.
 * Gauge: Cowichan R. at Lake Cowichan." A value line: "Cowichan River: flow went up", "That is above your line of 50 m³/s."
 */
export function alertNotification(r: GaugeAlertRule, reading: AlertReading): { title: string; body: string } {
  const W = NOTIFY_WORDS.notice;
  const where = r.water?.name ?? r.stationName;
  const u = unitOf(r.quantity);
  const against = r.threshold.kind === "value"
    ? W.againstValue(r.direction, figureIn(r.threshold.value, r.quantity), u)
    : W.againstDays(r.direction, daysBeaten(r.threshold.pct, r.direction), readingDay(reading.at));
  return {
    title: r.threshold.kind === "value" ? W.title(where, r.quantity, r.direction)
      : W.dayTitle(where, r.quantity, r.direction, r.threshold.pct),
    body: [reading.mean ? W.mean(figureIn(reading.value, r.quantity), u) : W.now(figureIn(reading.value, r.quantity), u, bcClockTime(Date.parse(reading.at))), against, W.gauge(r.stationName)].join(" "),
  };
}

/** (T1993, T2211) The gauges the main search's name rules find (`queryIndex`): a slip of a letter, "lk", "saint". Built once per list. */
export function closeGauges<T extends { readonly station: string; readonly name: string }>(points: readonly T[]): (q: string, limit: number) => T[] {
  const byStation = new Map(points.map((p) => [p.station, p]));
  const index = buildSearchIndex({
    waters: points.map((p) => ({ item: p.station, name: p.name, kind: "stream", size: null, areaHa: null, pieces: 1, regions: [], mus: [], near: null })),
    aliases: [], places: [],
  });
  return (q, limit) => queryIndex(index, q, limit).waters.map((w) => byStation.get(w.item)!);
}

/**
 * "Add an alert": the gauges whose name or number holds every word typed, best first (name starts, then number). (T1993, r80-twin-4) After
 * them, the close ones (`closeGauges`). Built once per list, asked per letter typed.
 */
export function gaugeSearch<T extends { readonly station: string; readonly name: string }>(points: readonly T[]): (q: string, limit: number) => T[] {
  const close = closeGauges(points);
  return (q, limit) => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const hay = (p: T) => `${p.name} ${p.station}`.toLowerCase();
    const first = words[0]!;
    const rank = (p: T) => (p.name.toLowerCase().startsWith(first) ? 0 : p.station.toLowerCase().startsWith(first) ? 1 : 2);
    const typed = points.filter((p) => words.every((w) => hay(p).includes(w)))
      .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name) || a.station.localeCompare(b.station));
    if (typed.length >= limit) return typed.slice(0, limit);
    return [...new Set([...typed, ...close(q, limit)])].slice(0, limit);
  };
}

/** The update-ready notification. */
export const UPDATE_READY_NOTE = {
  title: "New regulations data is ready",
  body: "Open the app to update.",
} as const;

/**
 * (T739, owner 2026-11-14 "if new data is there we could send a notification that the user needs to download it") The
 * notice of a PUSH wake-up that found a newer release it could not start downloading (held for Wi-Fi, or no app runtime
 * to download in). The periodic check keeps `UPDATE_READY_NOTE`; Android, which has no push yet, never says this one.
 */
export const UPDATE_DOWNLOAD_NOTE = {
  title: "New regulations data is ready to download",
  body: "Open the app to download it.",
} as const;

/** A background run's line in the log: "2026-11-05 at 14:05 PT · 1.2 s · 1 alert". */
export function runLine(r: { at: number; ms: number; result: string }): string {
  return `${localStamp(r.at)} · ${(r.ms / 1000).toFixed(1)} s · ${r.result}`;
}
