/**
 * (T234, T527) Gauge alerts as pure functions: a crossing above / below a value or a percentile's line for the day,
 * fired once, re-armed past the hysteresis margin; the date-moving percentile line; the migration of saved alerts; the
 * finished words (AGENTS 33). Mutation-style cases pin each boundary from both sides, so a flipped comparison, a lost
 * margin or a day off by one fails a named case.
 */
import { describe, expect, it } from "vitest";
import {
  ALERT_SILENT_TELL_MS, ALERT_STALE_MS, alertCannotRing, alertContextLine, alertBrief, alertLine, alertListLine, alertNotification, alertRowLines, alertSilentNotification, alertStepped, dayLevelName, evaluateAlert,
  evaluateAlerts, gaugeSearch, hasRecord, migrateAlertRule, newestReading, normalRangeOf, parseAlertValue,
  ALERT_QUIET_MS, PERCENTILE_PRESETS, percentileByDay, percentileOk, rearmMargin, refreshAlertLines, readingDay, runLine, silentGauge, thresholdAt, NOTIFY_WORDS, UPDATE_DOWNLOAD_NOTE, UPDATE_READY_NOTE,
  type AlertReading, type AlertRuleState, type AlertThreshold, type GaugeAlertRule,
} from "./alerts";
import { figureIn, levelName } from "./standing";
import { calendarDayOfYear } from "./day";
import { ordinal, percentileInBand, valueAtPercentile, type Band } from "./flow";

const T0 = Date.parse("2026-11-05T12:00:00-07:00");
const iso = (minutes: number) => new Date(T0 + minutes * 60_000).toISOString();
const value = (v: number): AlertThreshold => ({ kind: "value", value: v });
const rule = (o: Partial<GaugeAlertRule> = {}): GaugeAlertRule => ({
  id: "r1", station: "08MH001", stationName: "Chilliwack River at Vedder Crossing", quantity: "discharge",
  direction: "above", threshold: value(50), on: true, water: { item: "w1", name: "Chilliwack River" }, createdAt: T0, ...o,
});
const at = (i: number, v: number | null): AlertReading | null => (v === null ? null : { at: iso(i * 15), value: v });

/** Feed a rule a sequence of readings (one per 15 min), each checked when it is read; the crossings, in order. */
function walk(r: GaugeAlertRule, values: (number | null)[]): boolean[] {
  let st: AlertRuleState | null = null;
  return values.map((v, i) => {
    const e = evaluateAlert(r, st, at(i, v), T0 + i * 15 * 60_000);
    st = e.state;
    return e.due;
  });
}

describe("crossing a value (T527: edge-triggered, like a price alert)", () => {
  it("crossing above fires once, and not again while it stays above", () => {
    expect(walk(rule(), [40, 45, 52, 60, 55, 51])).toEqual([false, false, true, false, false, false]);
  });

  it("crossing below fires once", () => {
    expect(walk(rule({ direction: "below", threshold: value(10) }), [14, 12, 9, 8, 9.5])).toEqual([false, false, true, false, false]);
  });

  it("the line itself is not past it: above needs > the line, below needs < the line (mutation: >= / <=)", () => {
    expect(walk(rule(), [40, 50, 50.06])).toEqual([false, false, true]);   // (T1969) as it is shown: 50.1
    expect(walk(rule({ direction: "below", threshold: value(10) }), [12, 10, 9.99])).toEqual([false, false, true]);
  });

  it("re-arms only once back across by the margin (hysteresis), then a new crossing fires", () => {
    // 50 ± 2 % = 1: 49.5 is back under the line but inside the margin, so 51 is no new crossing; 49 re-arms
    expect(walk(rule(), [40, 52, 49.5, 51, 49, 53])).toEqual([false, true, false, false, false, true]);
  });

  it("the margin's edge re-arms; just inside it does not (mutation: < vs <=)", () => {
    expect(walk(rule(), [40, 52, 49, 51])).toEqual([false, true, false, true]);        // 49 = 50 − 1: re-armed
    expect(walk(rule(), [40, 52, 49.01, 51])).toEqual([false, true, false, false]);    // 49.01: still inside
  });

  it("below re-arms only above the line by the margin (the margin is on the other side)", () => {
    const r = rule({ direction: "below", threshold: value(10) });     // margin 0.2
    expect(walk(r, [12, 9, 10.1, 9, 10.2, 9])).toEqual([false, true, false, false, false, true]);
  });

  it("a noisy reading wobbling on the line rings once, not on every wobble", () => {
    expect(walk(rule(), [49.8, 50.2, 49.7, 50.3, 49.6, 50.4, 49.9, 50.1]).filter(Boolean)).toHaveLength(1);
  });

  it("(T1694) a lake's level is its height above the sea: the alert rings each time the lake rises past the line", () => {
    const lake = rule({ quantity: "level", threshold: { kind: "value", value: 531.7 } });   // Kootenay Lake, in m
    expect(walk(lake, [530, 531.8, 531.68, 531.8, 531.6, 531.8, 530.2, 532])).toEqual([false, true, false, false, false, true, false, true]);
  });

  it("(T1962) a small creek: the alert rings again for the flood after the flow went back under its line", () => {
    const creek = rule({ threshold: { kind: "value", value: 0.06 } });   // Theodosia River's days: the 0.05 m³/s step was most of the creek
    expect(walk(creek, [0.05, 0.07, 0.0595, 0.07, 0.017, 23])).toEqual([false, true, false, false, false, true]);
    expect(walk(rule({ direction: "below", threshold: { kind: "value", value: 0.03 } }), [0.05, 0.02, 0.04, 0.02])).toEqual([false, true, false, true]);
    expect(walk(rule({ threshold: { kind: "value", value: 0 } }), [0, 0.2, 0, 0.2])).toEqual([false, true, false, true]);
  });

  it("the margin: for flow 2 % of the line; for level 3 cm whatever the line", () => {
    expect(rearmMargin("discharge", 50)).toBe(1);
    expect(rearmMargin("discharge", 1)).toBe(0.02);
    expect([0, 1.2, 531.7].map((v) => rearmMargin("level", v))).toEqual([0.03, 0.03, 0.03]);
    expect(rearmMargin("discharge", -100)).toBe(2);
  });

  it("the first reading only sets the side: an alert saved while already past does not ring at once", () => {
    expect(walk(rule(), [60, 62, 40, 55])).toEqual([false, false, false, true]);
  });

  it("missing data changes nothing and fires nothing", () => {
    expect(walk(rule(), [40, null, null, 55])).toEqual([false, false, false, true]);
    expect(evaluateAlert(rule(), { past: false }, null, T0))
      .toEqual({ state: { past: false, skipped: "missing", skippedSince: T0 }, due: false, line: null, skipped: "missing" });
    expect(evaluateAlert(rule(), { past: false }, { at: iso(0), value: NaN }, T0).skipped).toBe("missing");
  });

  it("a stale reading is not evaluated: nothing due, the state kept; just inside the limit is", () => {
    const st = { past: false, at: iso(-15), value: 40 };
    const late = evaluateAlert(rule(), st, { at: iso(0), value: 99 }, T0 + ALERT_STALE_MS + 60_000);
    expect(late).toEqual({ state: { ...st, seenAt: iso(0), skipped: "stale", skippedSince: T0 + ALERT_STALE_MS + 60_000 }, due: false,
                           line: null, skipped: "stale" });
    expect(evaluateAlert(rule(), st, { at: iso(0), value: 99 }, T0 + ALERT_STALE_MS).due).toBe(true);
    expect(evaluateAlert(rule(), st, { at: "not a time", value: 99 }, T0).skipped).toBe("stale");
  });

  it("the same reading read twice (the feed has not moved) is due once", () => {
    const a = evaluateAlert(rule(), { past: false, at: iso(0), value: 40 }, at(1, 60), T0 + 15 * 60_000);
    const b = evaluateAlert(rule(), a.state, at(1, 60), T0 + 30 * 60_000);
    expect([a.due, b.due]).toEqual([true, false]);
    expect(a.line).toBe(50);
  });
});

/** An envelope that is the same every day except a step on one day, so a day off by one shows. */
const BAND: Band = [10, 20, 40, 60, 80];
const yearOf = (f: (day: number) => Band | null): (Band | null)[] => Array.from({ length: 366 }, (_, i) => f(i + 1));

describe("(T1996) quiet for 12 hours after a ring, unless the water rises a lot", () => {
  /** One alert through its checks, `[hours, reading]` each: the hours it rang at. */
  const rings = (r: GaugeAlertRule, readings: readonly (readonly [number, number])[], first: AlertRuleState = { past: false }): number[] => {
    let states: Readonly<Record<string, AlertRuleState>> = { r1: first };
    return readings.filter(([h, v]) => {
      const e = evaluateAlerts([r], states, () => ({ at: iso(h * 60), value: v }), T0 + h * 3_600_000);
      states = e.states;
      return e.fire.length > 0;
    }).map(([h]) => h);
  };
  const flow = (line: number, o: Partial<GaugeAlertRule> = {}) => rule({ threshold: value(line), ...o });
  const level = (line: number) => rule({ quantity: "level", threshold: value(line) });

  it("a river that sways over the line rings once in 12 hours, at the 12th hour again (mutation: < / <=)", () => {
    const sway = Array.from({ length: 30 }, (_, i) => [i + 1, i % 2 ? 3.1 : 4.9] as const);   // the Stellako, 2026-12-22 to 25
    expect(rings(flow(4), sway)).toEqual([1, 13, 25]);
    expect(rings(flow(4), [[0, 5], [1, 3], [11.99, 5]])).toEqual([0]);
    expect(rings(flow(4), [[0, 5], [1, 3], [12, 5]])).toEqual([0, 12]);
    expect(ALERT_QUIET_MS).toBe(12 * 3_600_000);
  });

  it("a lake whose water sways 10 cm rings once in 12 hours", () => {
    expect(rings(level(1.4), Array.from({ length: 12 }, (_, i) => [i, i % 2 ? 1.36 : 1.46] as const))).toEqual([0]);
  });

  it("twice the flow it last rang on rings in the quiet hours; just under does not", () => {
    expect(rings(flow(4), [[0, 5], [1, 3], [2, 10]])).toEqual([0, 2]);
    expect(rings(flow(4), [[0, 5], [1, 3], [2, 9.9]])).toEqual([0]);
    // a ring just over the line, the line moved up since: twice the line
    expect(rings(flow(6), [[1, 11.9]], { past: false, firedAt: T0, rang: 5 })).toEqual([]);
    expect(rings(flow(6), [[1, 12]], { past: false, firedAt: T0, rang: 5 })).toEqual([1]);
  });

  it("30 cm more than the level it last rang on rings in the quiet hours; just under does not", () => {
    expect(rings(level(1.2), [[0, 1.25], [1, 1.1], [2, 1.55]])).toEqual([0, 2]);
    expect(rings(level(1.2), [[0, 1.25], [1, 1.1], [2, 1.549]])).toEqual([0]);
    expect(rings(level(531.7), [[0, 531.8], [1, 531.6], [2, 532.1]])).toEqual([0, 2]);   // a height above the sea
  });

  it("a crossing that was not told rings once the water has risen a lot, also after the 12 hours; not at their end by itself", () => {
    // the Bull River near Wardner, 2026-12-23 12:00 to 12-24 07:00, line 3.49
    expect(rings(flow(3.49), [[0, 3.63], [5, 3.31], [8, 3.67], [10, 5.36], [11, 6.19], [13, 4.85], [18, 6.11], [18.5, 10.4], [19, 9.89]])).toEqual([0, 18.5]);
    expect(rings(flow(4), [[0, 5], [1, 3], [2, 5], [12, 5], [20, 6]])).toEqual([0]);
  });

  it("each big rise starts its own 12 hours, and the next is measured from it", () => {
    expect(rings(flow(4), [[0, 5], [1, 3], [2, 10], [3, 3], [4, 19], [5, 3], [6, 20], [7, 3], [17, 5], [18, 3], [19, 5]])).toEqual([0, 2, 6, 19]);
  });

  it("water that never went back rings no more, however high: the alert is not ready again", () => {
    expect(rings(flow(4), [[0, 5], [1, 30], [14, 60]])).toEqual([0]);
  });

  it("an alert for water going below is quiet for the 12 hours, with no exception", () => {
    expect(rings(flow(4, { direction: "below" }), [[0, 3], [1, 5], [2, 0.1], [3, 5], [12, 3]])).toEqual([0, 12]);
  });

  it("an alert from before this keeps its last ring: quiet from it, a big rise measured from the line", () => {
    const old = { past: false, firedAt: T0 };
    expect(rings(flow(4), [[1, 7.9], [2, 8]], old)).toEqual([2]);
    expect(rings(flow(0), [[1, 0.2]], old)).toEqual([]);        // twice nothing is nothing
  });

  it("a phone's clock set back keeps nothing quiet", () => {
    expect(rings(flow(4), [[1, 5]], { past: false, firedAt: T0 + 48 * 3_600_000 })).toEqual([1]);
  });
});

describe("(T2089) a reading between two checks", () => {
  const was: AlertRuleState = { past: true, at: iso(0), value: 60 };
  const now = { at: iso(120), value: 70 }, r = rule({ threshold: { kind: "percentile", pct: 50, byDay: Array<number>(366).fill(50) } });
  const due = (o: Partial<AlertRuleState>, between: AlertReading[]) => evaluateAlert(r, { ...was, ...o }, now, T0 + 7_200_000, false, between).due;
  it("back over a line for the day by the margin arms the alert again; inside it, or before the last check, does not", () => {
    expect(due({}, [{ at: iso(60), value: 49 }])).toBe(true);
    expect(due({}, [{ at: iso(60), value: 49.01 }])).toBe(false);
    expect(due({}, [{ at: iso(0), value: 40 }, { at: iso(-60), value: 40 }])).toBe(false);
  });
  it("says nothing after readings that ice could make wrong; after a silence it does", () => {
    expect(due({ skipped: "ice", skippedSince: T0 }, [{ at: iso(60), value: 40 }])).toBe(false);
    expect(due({ skipped: "stale", skippedSince: T0 }, [{ at: iso(60), value: 40 }])).toBe(true);
  });
});

describe("the value at a percentile (flow.ts, one formula with the chart's ranking)", () => {
  it("is the knot itself at p10 / p25 / p50 / p75 / p90", () => {
    expect([0.1, 0.25, 0.5, 0.75, 0.9].map((p) => valueAtPercentile(BAND, p))).toEqual([10, 20, 40, 60, 80]);
  });

  it("is linear between the knots", () => {
    expect(valueAtPercentile(BAND, 0.3)).toBeCloseTo(24);       // 20 + (0.05 / 0.25) × 20
    expect(valueAtPercentile(BAND, 0.85)).toBeCloseTo(73.333, 3);
  });

  it("runs percentileInBand backwards: every whole percentile inside the outer knots round-trips", () => {
    // at p10 / p90 exactly the ranking says "the bottom / top tenth" (0.05 / 0.95): the knot is the edge of the record
    expect([percentileInBand(valueAtPercentile(BAND, 0.1), BAND), percentileInBand(valueAtPercentile(BAND, 0.9), BAND)]).toEqual([0.05, 0.95]);
    for (let p = 11; p <= 89; p++) expect(percentileInBand(valueAtPercentile(BAND, p / 100), BAND)).toBeCloseTo(p / 100, 9);
  });

  it("is null outside p10..p90 (the record holds nothing past its outer knots) and with no envelope", () => {
    expect([valueAtPercentile(BAND, 0.09), valueAtPercentile(BAND, 0.91), valueAtPercentile(null, 0.5),
            valueAtPercentile(BAND, NaN)]).toEqual([null, null, null, null]);
  });
});

describe("a percentile for the day: the line moves with the date (T527)", () => {
  // a river that rises through the year: day d's envelope is BAND × d / 100
  const rising = yearOf((d) => BAND.map((v) => (v * d) / 100) as unknown as Band);
  const p75 = (byDay = percentileByDay(rising, 75)): AlertThreshold => ({ kind: "percentile", pct: 75, byDay });

  it("one line per day of the year, from that day's envelope", () => {
    const line = percentileByDay(rising, 75);
    expect(line).toHaveLength(366);
    expect(line[0]).toBeCloseTo(0.6);          // Jan 1: 60 × 1 / 100
    expect(line[312]).toBeCloseTo(187.8);      // day 313 (Nov 9 2026): 60 × 313 / 100
    expect(percentileByDay(rising, 50)[312]).toBeCloseTo(125.2);
  });

  it("a day with no envelope has no line; a year with none has no record", () => {
    const gappy = yearOf((d) => (d === 200 ? null : BAND));
    expect(percentileByDay(gappy, 50)[199]).toBeNull();
    expect(percentileByDay(gappy, 50)[198]).toBe(40);
    expect(hasRecord(yearOf(() => null))).toBe(false);
    expect(hasRecord(gappy)).toBe(true);
    expect(hasRecord(null)).toBe(false);
  });

  it("the line is the reading's own day (as the chart's band), never the day before or after (mutation: ±1)", () => {
    const steps = yearOf((d) => [d, d, d, d, d] as unknown as Band);    // the line on day d is d
    const t: AlertThreshold = { kind: "percentile", pct: 50, byDay: percentileByDay(steps, 50) };
    expect(thresholdAt(t, "2026-11-09T07:00:00-08:00")).toBe(313);
    expect(calendarDayOfYear("2026-11-09T07:00:00-08:00")).toBe(313);
    expect(thresholdAt(t, "2026-01-01T00:00:00-08:00")).toBe(1);
    expect(thresholdAt(t, "2024-12-31T23:30:00-08:00")).toBe(366);     // a leap year's last day
    expect(thresholdAt(value(7), "2026-11-09T07:00:00-08:00")).toBe(7);
  });

  /** A reading at noon PST on day `d` of 2026, checked a minute later. */
  const day = (d: number, v: number): AlertReading =>
    ({ at: new Date(Date.UTC(2026, 0, d, 20)).toISOString().slice(0, 10) + "T12:00:00-08:00", value: v });
  function checker(r: GaugeAlertRule) {
    let st: AlertRuleState | null = null;
    return (rd: AlertReading) => {
      const e = evaluateAlert(r, st, rd, Date.parse(rd.at) + 60_000);
      st = e.state;
      return [e.due, e.line === null ? null : Math.round(e.line * 100) / 100];
    };
  }

  it("crossing above a rising season's more than 8 of 10 days, re-armed when the line moves up past the margin", () => {
    const check = checker(rule({ threshold: p75() }));     // the line on day d is 0.6 d
    expect(check(day(311, 180))).toEqual([false, 186.6]);   // under the line: sets the side
    expect(check(day(312, 188))).toEqual([true, 187.2]);    // crossed above that day's more than 8 of 10 days
    expect(check(day(313, 188))).toEqual([false, 187.8]);   // still above: not again
    expect(check(day(316, 188))).toEqual([false, 189.6]);   // under the line now, but inside the margin (185.81): not re-armed
    expect(check(day(317, 199))).toEqual([false, 190.2]);   // so this is no new crossing
    expect(check(day(330, 188))).toEqual([false, 198]);     // 188 ≤ 198 − 3.96: re-armed
    expect(check(day(331, 199))).toEqual([true, 198.6]);    // a new crossing
  });

  it("a steady reading crosses when the line moves down past it with the date (the threshold is the day's)", () => {
    const falling = yearOf((d) => BAND.map((v) => (v * (400 - d)) / 100) as unknown as Band);   // p50 line: 0.4 (400 − d)
    const check = checker(rule({ threshold: { kind: "percentile", pct: 50, byDay: percentileByDay(falling, 50) } }));
    expect(check(day(140, 100))).toEqual([false, 104]);
    expect(check(day(149, 100))).toEqual([false, 100.4]);
    expect(check(day(150, 100))).toEqual([false, 100]);     // on the line is not past it
    expect(check(day(151, 100))).toEqual([true, 99.6]);     // the same 100, a lower line: crossed above
  });

  it("a day with no line skips the check and keeps the state (no record that day)", () => {
    const gappy = yearOf((d) => (d === 313 ? null : BAND));
    const r = rule({ threshold: { kind: "percentile", pct: 50, byDay: percentileByDay(gappy, 50) } });
    const st = { past: false, at: "2026-11-08T12:00:00-08:00", value: 30 };
    const e = evaluateAlert(r, st, { at: "2026-11-09T12:00:00-08:00", value: 99 }, Date.parse("2026-11-09T12:10:00-08:00"));
    expect(e).toEqual({ state: { ...st, seenAt: "2026-11-09T12:00:00-08:00", skipped: "no-record", skippedSince: Date.parse("2026-11-09T12:10:00-08:00") },
                        due: false, line: null, skipped: "no-record" });
  });

  it("(T1760) an alert its gauge can no longer ring says so, only while it is on and while that stands", () => {
    const r = rule({ quantity: "level", threshold: { kind: "percentile", pct: 50, byDay: percentileByDay(yearOf(() => BAND), 50) } });
    const at = "2026-11-09T12:00:00-08:00", now = Date.parse("2026-11-09T12:10:00-08:00");
    const off = evaluateAlert(r, null, { at, value: 99 }, now, true);
    expect([off.due, off.skipped, alertCannotRing(r, off.state)])
      .toEqual([false, "off-record", "This alert cannot ring. This gauge has no past data on its level."]);
    expect(silentGauge(off.state)).toBe(false);
    expect(alertCannotRing({ on: false }, off.state)).toBeNull();
    // the gauge compares again: the line goes. One day with no line is not "cannot ring"
    expect(alertCannotRing(r, evaluateAlert(r, off.state, { at, value: 99 }, now).state)).toBeNull();
    expect(alertCannotRing(r, { past: null, skipped: "no-record", skippedSince: now })).toBeNull();
  });

  it("presets and custom: whole numbers 10..90 only", () => {
    expect([10, 25, 50, 75, 90, 33].map(percentileOk)).toEqual([true, true, true, true, true, true]);
    expect([9, 91, 50.5, null, NaN].map((p) => percentileOk(p as number | null))).toEqual([false, false, false, false, false]);
  });
});

describe("the line follows each day and the record in hand (T563)", () => {
  // a record whose p75 on day d is d (so Nov 4 = 308, Dec 31 = 365), and a newer record that is 10 higher every day
  const older = yearOf((d) => [d, d, d, d, d] as unknown as Band);
  const newer = yearOf((d) => [d + 10, d + 10, d + 10, d + 10, d + 10] as unknown as Band);
  const saved = (): GaugeAlertRule => rule({ threshold: { kind: "percentile", pct: 75, byDay: percentileByDay(older, 75) } });
  const NOV4 = "2026-11-04T12:00:00-08:00", DEC31 = "2026-12-31T12:00:00-08:00";

  it("saved on Nov 4 at p75, it fires on Dec 31 when the reading crosses Dec 31's line, not when it crosses Nov 4's", () => {
    const r = saved();
    const state = { past: false, at: "2026-12-30T12:00:00-08:00", value: 300 };
    const t = Date.parse(DEC31) + 60_000;
    const nov4Line = thresholdAt(r.threshold, NOV4);
    expect(nov4Line).toBe(308);
    const crossNov4 = evaluateAlert(r, state, { at: DEC31, value: 320 }, t);     // past Nov 4's 308, under Dec 31's 365
    expect(crossNov4).toMatchObject({ due: false, line: 365 });
    expect(evaluateAlert(r, state, { at: DEC31, value: 370 }, t)).toMatchObject({ due: true, line: 365 });
  });

  it("a newer record applies by itself: the lines are worked out again from it, the percentile kept", () => {
    const out = refreshAlertLines([saved()], () => newer);
    expect(out.changed).toBe(true);
    const t = out.rules[0]!.threshold;
    expect(t).toMatchObject({ kind: "percentile", pct: 75 });
    expect(thresholdAt(t, DEC31)).toBe(375);
    expect(thresholdAt(t, NOV4)).toBe(318);
  });

  it("the same record changes nothing (the same rules back, no write)", () => {
    const rules = [saved()];
    const out = refreshAlertLines(rules, () => older);
    expect(out).toEqual({ rules, changed: false, unread: [] });
    expect(out.rules).toBe(rules);
  });

  it("a record that cannot be read keeps the old line and says which alert; a value alert is never touched", () => {
    const v = rule({ id: "v" });
    const out = refreshAlertLines([saved(), v], () => null);
    expect(out.changed).toBe(false);
    expect(out.unread).toEqual(["r1"]);
    expect(out.rules[0]).toEqual(saved());
  });
});

describe("every alert, one check", () => {
  it("fires each crossed alert with the reading and the line; stamps when it fired; skips an alert switched off", () => {
    const a = rule();
    const b = rule({ id: "r2", direction: "below", threshold: value(45) });
    const off = rule({ id: "r3", on: false });
    const states = { r1: { past: false, at: iso(0), value: 40 }, r2: { past: false, at: iso(0), value: 48 } };
    const reading = { at: iso(15), value: 55 };
    const e = evaluateAlerts([a, b, off], states, () => reading, T0 + 15 * 60_000);
    expect(e.fire).toEqual([{ rule: a, reading, line: 50 }]);
    expect(e.states.r1).toEqual({ past: true, at: iso(15), value: 55, firedAt: T0 + 15 * 60_000, rang: 55 });
    expect(e.states.r2).toEqual({ past: false, at: iso(15), value: 55 });
    expect("r3" in e.states).toBe(false);
  });

  it("collects why alerts were skipped", () => {
    const e = evaluateAlerts([rule(), rule({ id: "r2" })], {}, (r) => (r.id === "r1" ? null : { at: iso(0), value: 1 }),
                             T0 + ALERT_STALE_MS * 2);
    expect(e.skipped).toEqual(["missing", "stale"]);
  });
});

describe("readings from the feed", () => {
  it("the newest reading of the quantity, skipping gaps", () => {
    const rows: [string, number | null, number | null][] = [[iso(0), 1.1, 30], [iso(30), 1.2, null], [iso(15), 1.0, 31]];
    expect(newestReading(rows, "discharge")).toEqual({ at: iso(15), value: 31 });
    expect(newestReading(rows, "level")).toEqual({ at: iso(30), value: 1.2 });
    expect(newestReading(undefined, "level")).toBeNull();
  });

  it("a typed value", () => {
    expect(["12.5", "12,5", " 3 ", "-0.4", ".5", "lots", "", "1e3"].map(parseAlertValue)).toEqual([12.5, 12.5, 3, -0.4, 0.5, null, null, null]);
    // (T1694) a comma and three digits is a thousand; after a leading 0 it is a decimal
    expect(["1,250", "12,500.5", "1,250,000", "0,250", "1,25"].map(parseAlertValue)).toEqual([1250, 12500.5, 1250000, 0.25, 1.25]);
  });
});

describe("saved alerts from before T527: migrated explicitly, refused and said, never dropped quietly", () => {
  const base = { id: "a", station: "08MH001", stationName: "Vedder", quantity: "discharge", water: { item: "w1", name: "Chilliwack River" }, createdAt: 1 };

  it("a v1 alert (direction, value) is a crossing of that value", () => {
    expect(migrateAlertRule({ ...base, direction: "below", value: 12 })).toEqual({ rule: {
      id: "a", station: "08MH001", stationName: "Vedder", quantity: "discharge", direction: "below", threshold: value(12),
      on: true, water: { item: "w1", name: "Chilliwack River" }, createdAt: 1 } });
  });

  it("a v1.1 above / below alert keeps its switch; its cadence is gone (once per crossing replaces it)", () => {
    const m = migrateAlertRule({ ...base, kind: "above", value: 30, gapH: 6, on: false });
    expect(m).toEqual({ rule: expect.objectContaining({ direction: "above", threshold: value(30), on: false }) });
    expect("gapH" in (m as { rule: object }).rule).toBe(false);
  });

  it("a v1.1 ±% alert is refused with its words (it has no line to cross)", () => {
    expect(migrateAlertRule({ ...base, kind: "rise", value: 50, gapH: null })).toEqual({ refused: {
      line: "Vedder · Flow rises 50 % or more within 24 hours", why: NOTIFY_WORDS.refused.change } });
    expect(migrateAlertRule({ ...base, quantity: "level", kind: "fall", value: 20 })).toEqual({ refused: {
      line: "Vedder · Level falls 20 % or more within 24 hours", why: NOTIFY_WORDS.refused.change } });
  });

  it("the current shape reads as is, a percentile with its 366-day line", () => {
    const t: AlertThreshold = { kind: "percentile", pct: 75, byDay: percentileByDay(yearOf(() => BAND), 75) };
    const r = rule({ threshold: t });
    expect(migrateAlertRule(JSON.parse(JSON.stringify(r)))).toEqual({ rule: r });
  });

  it("anything unreadable is refused as such: no id, no quantity, a broken line, a percentile out of range", () => {
    const bad = [null, 3, { ...base, id: 1, kind: "above", value: 1 }, { ...base, quantity: "temp", kind: "above", value: 1 },
                 { ...base, direction: "above", threshold: { kind: "percentile", pct: 75, byDay: [1, 2] } },
                 { ...base, direction: "above", threshold: { kind: "percentile", pct: 95, byDay: Array(366).fill(1) } },
                 { ...base, direction: "sideways", threshold: value(3) }, { ...base, kind: "above" }];
    for (const b of bad)
      expect(migrateAlertRule(b)).toEqual({ refused: { line: NOTIFY_WORDS.refused.unreadableLine, why: NOTIFY_WORDS.refused.unreadable } });
  });
});

describe("the words (whole strings, AGENTS 33)", () => {
  const pct = (p: number, d: GaugeAlertRule["direction"] = "above"): GaugeAlertRule =>
    rule({ direction: d, threshold: { kind: "percentile", pct: p, byDay: percentileByDay(yearOf(() => BAND), p) } });

  it("ordinals and percentile names", () => {
    expect([1, 2, 3, 4, 10, 11, 12, 13, 21, 22, 23, 25, 75, 90].map(ordinal))
      .toEqual(["1st", "2nd", "3rd", "4th", "10th", "11th", "12th", "13th", "21st", "22nd", "23rd", "25th", "75th", "90th"]);
    expect([levelName(50), levelName(75), levelName(10)]).toEqual(["the middle level for this time of year", "the level that 8 of 10 days are under at this time of year", "the level that 9 of 10 days are over at this time of year"]);
    expect(readingDay("2026-11-09T07:00:00-08:00")).toBe("Nov 9");
  });

  it("an alert's line and its list line", () => {
    expect(alertLine(rule())).toBe("Flow crosses above 50 m³/s");
    expect(alertLine(rule({ quantity: "level", direction: "below", threshold: value(1.25) }))).toBe("Level crosses below 1.25 m");
    expect(alertLine(pct(75))).toBe("Flow crosses above the level that 8 of 10 days are under at this time of year");
    expect(alertLine(pct(50, "below"))).toBe("Flow crosses below the middle level for this time of year");
    expect(alertListLine(rule(), { past: true, firedAt: Date.parse("2026-11-05T14:05:00-07:00") }))
      .toBe("Chilliwack River at Vedder Crossing · Flow crosses above 50 m³/s · last fired 2026-11-05 at 14:05 PT");
    expect(alertListLine(rule(), null)).toBe("Chilliwack River at Vedder Crossing · Flow crosses above 50 m³/s · not fired yet");
    const silent = { past: null, skipped: "missing", skippedSince: Date.parse("2026-11-05T14:05:00-07:00") } as const;
    expect([alertListLine(rule(), silent), alertCannotRing(rule(), silent)])
      .toEqual(["Chilliwack River at Vedder Crossing · Flow crosses above 50 m³/s · not fired yet · gauge not reporting since 2026-11-05 at 14:05 PT", null]);
    // (T1769) a closed gauge: said under the line, and no "since" (that is only when the app first looked)
    expect([alertListLine(rule(), silent, true), alertCannotRing(rule(), silent, true), alertCannotRing(rule({ on: false }), silent, true)])
      .toEqual(["Chilliwack River at Vedder Crossing · Flow crosses above 50 m³/s · not fired yet",
                "This alert cannot ring. This gauge does not report any more.", null]);
    expect(alertListLine(rule({ on: false }), { past: true, firedAt: 1 })).toBe("Chilliwack River at Vedder Crossing · Flow crosses above 50 m³/s · off");
  });

  it("the notification: the gauge, the line, the reading and its time; a percentile names the reading's day", () => {
    const cow = { ...pct(75), stationName: "Cowichan R. at Lake Cowichan", water: { item: "w", name: "Cowichan River" } };
    expect(alertNotification(cow, { at: "2026-11-09T14:00:00-07:00", value: 41.2 })).toEqual({
      title: "Cowichan River: flow is high for the day",
      body: "Now 41.2 m³/s (14:00 PT). That is higher than on 7 of 10 days for Nov 9. Gauge: Cowichan R. at Lake Cowichan.",
    });
    expect(alertNotification(rule({ direction: "below", threshold: value(12), water: null, quantity: "level" }),
                             { at: "2026-11-09T06:30:00-07:00", value: 11.94 })).toEqual({
      title: "Chilliwack River at Vedder Crossing: level went down",
      body: "Now 11.94 m (06:30 PT). That is below your line of 12.00 m. Gauge: Chilliwack River at Vedder Crossing.",
    });
  });

  it("(T1575) a percentile notice says a TRUE count of 10 days for the direction crossed", () => {
    // [pct, direction] -> the sentence: above the line that pct% of days are lower than = higher than pct/10 days;
    // below it = lower than the other (100-pct)/10 days. (mutation: swap the two, or drop the 100 - pct)
    const table: [number, "above" | "below", string][] = [
      [80, "above", "higher than on 8 of 10 days"], [20, "below", "lower than on 8 of 10 days"],
      [10, "above", "higher than on 1 of 10 days"], [90, "below", "lower than on 1 of 10 days"],
      [90, "above", "higher than on 9 of 10 days"], [10, "below", "lower than on 9 of 10 days"],
      [50, "above", "higher than on 5 of 10 days"], [50, "below", "lower than on 5 of 10 days"],
      [85, "above", "higher than on 8 of 10 days"], [85, "below", "lower than on 1 of 10 days"],
    ];
    for (const [p, dir, said] of table) {
      const n = alertNotification({ ...pct(p, dir), stationName: "Capilano River at Canyon", water: { item: "w", name: "Capilano River" } },
                                  { at: "2026-12-14T14:15:00-07:00", value: 12.5 });
      expect(n.body, `${p} ${dir}`).toBe(`Now 12.5 m³/s (14:15 PT). That is ${said} for Dec 14. Gauge: Capilano River at Canyon.`);
    }
    expect(alertNotification({ ...pct(80), stationName: "Capilano River at Canyon", water: { item: "w", name: "Capilano River" } },
                             { at: "2026-12-14T14:15:00-07:00", value: 12.5 }).title).toBe("Capilano River: flow is high for the day");
  });

  it("(T1694) a level-for-the-day title never says the river moved: its line moves with the date; one that is neither high nor low only names the alert", () => {
    const title = (p: number, d: "above" | "below", q: "discharge" | "level" = "discharge") =>
      alertNotification({ ...pct(p, d), quantity: q, water: { item: "w", name: "Capilano River" } }, { at: "2026-12-14T14:15:00-07:00", value: 12.5 }).title;
    expect([title(90, "above"), title(10, "below", "level"), title(50, "above"), title(10, "above"), title(75, "below")]).toEqual([
      "Capilano River: flow is high for the day", "Capilano River: level is low for the day",
      "Capilano River: flow alert", "Capilano River: flow alert", "Capilano River: flow alert"]);
  });

  it("(T1968) the short form's last line: what happens, a number that moves with the date, already past", () => {
    const v = rule({ stationName: "Vedder Crossing" });
    expect(alertBrief(v)).toBe("You get a notification when it goes above. If it goes above again in the next 12 hours, you get one only if the water rose a lot.");
    expect(alertBrief(v, { value: 62, at: iso(0) })).toBe("The flow is already above this. You get a notification after it goes below and then above again.");
    expect(alertBrief(v, { value: 40, at: iso(0) })).toBe("You get a notification when it goes above. If it goes above again in the next 12 hours, you get one only if the water rose a lot.");
    // (T1998) where the tide moves the water, one moment of it does not say that the average is already past
    expect(alertBrief(v, { value: 62, at: iso(0) }, true)).toBe(alertBrief(v));
    const p = pct(50, "below");
    expect(alertBrief(p, { value: 50, at: "2026-11-09T07:00:00-08:00" })).toBe("The number changes with the date. For Nov 9 it is 40 m³/s. You get a notification when it goes below. If it goes below again in the next 12 hours, you do not get one.");
    expect(alertBrief(p, { value: 30, at: "2026-11-09T07:00:00-08:00" })).toBe("The number changes with the date. For Nov 9 it is 40 m³/s. The flow is already below this. "
      + "You get a notification after it goes above and then below again.");
    expect(alertBrief(p)).toBe("The number changes with the date. You get a notification when it goes below. If it goes below again in the next 12 hours, you do not get one.");
  });

  it("(T1969) a typed line rings only when the number shown is past it: 2.49 on a line of 2.49 is quiet, 2.50 rings", () => {
    const at249 = rule({ quantity: "level", threshold: value(2.49) }), low = { ...at249, direction: "below" as const };
    expect([walk(at249, [2.4, 2.4921, 2.4949, 2.495]), walk(low, [2.6, 2.4899, 2.4851, 2.4849])]).toEqual([
      [false, false, false, true], [false, false, false, true]]);
    expect(walk(rule({ threshold: value(52.5) }), [52, 52.54, 52.56])).toEqual([false, false, true]);
    // the notice of the ring says two numbers that fit together
    expect(alertNotification(at249, { at: iso(0), value: 2.495 }).body).toContain("Now 2.50 m");
    // set on the number the form fills in, with the exact reading a little over it: not past yet, so the first rise rings
    expect(alertBrief(at249, { value: 2.4921, at: iso(0) })).toBe("You get a notification when it goes above. If it goes above again in the next 12 hours, you get one only if the water rose a lot.");
  });

  it("(T1969) a line too small to be shown still rings; a level for the day, which says no number, is compared as it is", () => {
    expect(walk(rule({ direction: "below", threshold: value(0.004) }), [0.02, 0.003])).toEqual([false, true]);
    expect(walk(rule({ threshold: { kind: "percentile", pct: 75, byDay: Array(366).fill(60.1) } }), [59, 60.12])).toEqual([false, true]);
  });

  it("(T1990) the gauge sends its other quantity now: the row and the one notice say so, never that the gauge is silent", () => {
    const flow = rule({ stationName: "Blueberry River Below Aitken Creek", water: null }), level = { ...flow, id: "r2", quantity: "level" as const };
    const DAY = ALERT_SILENT_TELL_MS, other = (hours: number, now: number) => () => ({ at: new Date(now - hours * 3_600_000).toISOString(), value: 1.2 });
    const run = (r: GaugeAlertRule, st: Record<string, AlertRuleState>, now: number, o: () => AlertReading | null) => evaluateAlerts([r], st, () => null, now, () => false, o);
    const first = run(flow, {}, T0, other(1, T0)), day = run(flow, first.states, T0 + DAY, other(1, T0 + DAY));
    expect(alertRowLines(flow, first.states.r1).status).toBe("This gauge sends no flow now, only its water level.");
    expect(alertListLine(flow, first.states.r1)).toBe("Blueberry River Below Aitken Creek · Flow crosses above 50 m³/s · not fired yet · This gauge sends no flow now, only its water level.");
    expect(day.silent.map((r) => alertSilentNotification(r, day.states[r.id]!))).toEqual([{ title: "Blueberry River Below Aitken Creek: flow alert",
      body: "This gauge sends no flow now, only its water level. So this alert cannot be checked. It is checked again as soon as the gauge sends its flow. Gauge: Blueberry River Below Aitken Creek." }]);
    expect(alertRowLines(level, run(level, {}, T0, other(1, T0)).states.r2).status).toBe("This gauge sends no water level now, only its flow.");
    // the other one goes quiet too (6 hours is still now): the gauge is silent, since it was first seen so
    expect([6, 7].map((h) => run(flow, first.states, T0, other(h, T0)).states.r1!.other ?? null)).toEqual([true, null]);
    expect(alertRowLines(flow, run(flow, first.states, T0, () => null).states.r1).status).toBe("Gauge not reporting since 2026-11-05 at 12:00 PT");
    // and it reports again
    expect(evaluateAlerts([flow], first.states, () => ({ at: iso(0), value: 1 }), T0).states.r1).not.toHaveProperty("other");
  });

  it("(T1968) the short form's words, whole", () => {
    const E = NOTIFY_WORDS.editor;
    expect([E.tell("discharge"), E.tell("level"), E.ways.above, E.ways.below, E.less, E.more, E.toDays, E.toValue]).toEqual([
      "Tell me when the flow goes", "Tell me when the level goes", "Above", "Below", "A little lower", "A little higher",
      "Or pick high or low for the day", "Or type a number"]);
    expect(PERCENTILE_PRESETS.map(dayLevelName)).toEqual(["Very low", "Low", "Middle", "High", "Very high"]);
  });

  it("(T1968) − and + go to the next whole step: about a tenth of a flow, 0.1 m of a level; a flow stops at zero", () => {
    const up = (v: number) => figureIn(alertStepped(v, "discharge", 1), "discharge"), down = (v: number) => figureIn(alertStepped(v, "discharge", -1), "discharge");
    expect([0, 0.06, 0.37, 1, 4.2, 52.5, 60, 162, 1840].map((v) => [down(v), up(v)])).toEqual([
      ["0", "0.01"], ["0.05", "0.07"], ["0.36", "0.38"], ["0.9", "1.1"], ["4", "4.4"], ["50", "55"], ["55", "65"], ["160", "170"], ["1800", "1900"]]);
    expect([down(-3), up(-3)]).toEqual(["-3.2", "-2.8"]);   // the tide can turn a flow
    expect([1.23, 1.2, 0.05].map((v) => ([-1, 1] as const).map((w) => figureIn(alertStepped(v, "level", w), "level")))).toEqual([
      ["1.20", "1.30"], ["1.10", "1.30"], ["0.00", "0.10"]]);
  });

  it("(T1968) a row of the list: what was asked for, the gauge, and how it is doing", () => {
    const v = rule({ stationName: "Vedder Crossing" });
    expect(alertRowLines(v, null)).toEqual({ gauge: "Vedder Crossing", when: "Flow goes above 50 m³/s", status: "Not fired yet" });
    expect(alertRowLines({ ...v, on: false }, null).status).toBe("Off");
    const quiet = { past: null, skipped: "missing", skippedSince: Date.parse("2026-11-05T14:05:00-07:00") } as const;
    expect([alertRowLines(v, quiet).status, alertRowLines(v, { ...quiet, firedAt: Date.parse("2026-11-04T09:00:00-07:00") }).status, alertRowLines(v, quiet, true).status]).toEqual([
      "Gauge not reporting since 2026-11-05 at 14:05 PT", "Last fired 2026-11-04 at 09:00 PT · gauge not reporting since 2026-11-05 at 14:05 PT",
      "This alert cannot ring. This gauge does not report any more."]);
    expect(alertRowLines(pct(75), null).when).toBe("Flow goes above “High” for the day");
    expect([alertRowLines(v, null, true).status, alertRowLines(v, { past: false, firedAt: Date.parse("2026-11-04T09:00:00-07:00") }, true).status]).toEqual([
      "This alert cannot ring. This gauge does not report any more.",
      "This alert cannot ring. This gauge does not report any more. Last fired 2026-11-04 at 09:00 PT."]);
    // a level typed in an older version (T1968: the form offers the five names only)
    expect(alertRowLines(pct(85), null).when).toBe(`Flow goes above ${levelName(85)}`);
  });

  it("the editor's context line and the normal range", () => {
    expect(alertContextLine("discharge", 31.2, { lo: 12, hi: 25 })).toBe("Now 31.2 m³/s · normal today 12–25 m³/s");
    expect(alertContextLine("level", null, null)).toBe("No reading now · no range of past years for today");
    // (T1963) a reading too old to be now: its own time, and no range (the one in hand is that day's)
    const last = { value: 3.4, at: "2026-12-23T19:15:00Z" }, ref = Date.parse("2026-12-25T08:00:00Z");
    const zone = "America/Phoenix";   // UTC-7 all year in every time zone table; British Columbia's winter hour differs between old and new ones
    expect(alertContextLine("discharge", null, { lo: 12, hi: 25 }, last, ref, zone)).toBe("Last reading 3.4 m³/s, 23 Dec 12:15");
    expect(alertContextLine("discharge", null, null, last, Date.parse("2027-01-02T08:00:00Z"), zone)).toBe("Last reading 3.4 m³/s, 23 Dec 2026 12:15");
    expect(normalRangeOf(BAND)).toEqual({ lo: 20, hi: 60 });
    expect(normalRangeOf(null)).toBeNull();
  });

  it("a run's line", () => {
    expect(runLine({ at: Date.parse("2026-11-05T14:05:00-07:00"), ms: 1234, result: "1 alert" })).toBe("2026-11-05 at 14:05 PT · 1.2 s · 1 alert");
  });
});

describe("finding a gauge (Add an alert, step 1)", () => {
  const pts = [{ station: "08HA011", name: "COWICHAN RIVER NEAR DUNCAN" }, { station: "08HA002", name: "COWICHAN RIVER AT LAKE COWICHAN" },
               { station: "08MH001", name: "CHILLIWACK RIVER AT VEDDER CROSSING" }, { station: "08HA003", name: "KOKSILAH RIVER AT COWICHAN STATION" }];
  const find = gaugeSearch(pts);

  it("every word typed, in the name or the number; names starting with it first", () => {
    expect(find("cowichan", 8).map((p) => p.station)).toEqual(["08HA002", "08HA011", "08HA003"]);
    expect(find("cowichan lake", 8).map((p) => p.station)).toEqual(["08HA002"]);
    expect(find("08mh", 8).map((p) => p.station)).toEqual(["08MH001"]);
    expect(find("  ", 8)).toEqual([]);
    expect(find("river", 2)).toHaveLength(2);
  });
  it("(T1993) the main search's name rules after them: a slip of a letter, a short word, \"saint\", marks left out", () => {
    const more = gaugeSearch([...pts, { station: "08NG012", name: "ST. MARY RIVER AT WYCLIFFE" }, { station: "08MG005", name: "LILLOOET RIVER NEAR PEMBERTON" }, { station: "08MG012", name: "HARRISON LAKE NEAR HARRISON HOT SPRINGS" }]);
    const names = (q: string) => more(q, 8).map((p) => p.name);
    for (const q of ["st marys river", "st mary river", "saint mary river"]) expect(names(q), q).toEqual(["ST. MARY RIVER AT WYCLIFFE"]);
    expect(names("chiliwack river")).toEqual(["CHILLIWACK RIVER AT VEDDER CROSSING"]);
    expect(names("lilloet river")).toEqual(["LILLOOET RIVER NEAR PEMBERTON"]);
    expect(names("harrison lk")).toEqual(["HARRISON LAKE NEAR HARRISON HOT SPRINGS"]);
    expect(names("no such water")).toEqual([]);
  });
});

describe("(T722 F3) the notifications intro per platform", () => {
  it("Android keeps its interval; iOS promises none (the system decides), whole", () => {
    expect(NOTIFY_WORDS.intro).toBe("The phone makes the notifications. Nothing is sent to a server. The app checks "
      + "the gauges and the data by itself, about every 15 minutes. Android may check less often when you are not using the phone.");
    expect(NOTIFY_WORDS.introIos).toBe("The phone makes the notifications. Nothing is sent to a server. The app checks "
      + "the gauges and the data by itself, when iOS lets it run in the background. iOS runs these checks when you are not "
      + "using the phone, often overnight. A notice can come hours late. No checks run in Low Power Mode, or after you swipe the app "
      + "away, until you open it again.");
  });
  it("(T739) with push wake-ups: what the server sends and keeps, and what iOS may still hold back, whole", () => {
    expect(NOTIFY_WORDS.introPushIos).toBe("The phone makes the notifications. The server can send this phone a silent "
      + "signal to check now. The server sends the signal when the gauge, salmon, in-season or stocking data changes. The server also "
      + "sends one when new regulations data is ready. The app then checks the gauges and the data by itself. The server "
      + "keeps only a push token for this phone. The server never knows your alerts, your waters or where you are. iOS may still delay a check, often in Low Power Mode. iOS does not wake an "
      + "app you swiped away until you open it again.");
    // the push wake's notice is its own; the periodic check's stays as it was
    expect(`${UPDATE_DOWNLOAD_NOTE.title}. ${UPDATE_DOWNLOAD_NOTE.body}`).toBe("New regulations data is ready to download. Open the app to download it.");
    expect(`${UPDATE_READY_NOTE.title}. ${UPDATE_READY_NOTE.body}`).toBe("New regulations data is ready. Open the app to update.");
  });
  it("(T822) the push registration's line, whole: registered, refused, offline, never silent", () => {
    const P = NOTIFY_WORDS.push;
    expect(P.idle).toBe("This phone is not set up for server signals yet. The app sets up this phone when you turn on a notification.");
    expect(P.sending).toBe("Setting up this phone for server signals…");
    expect(P.registered("2026-11-16 at 21:52 PDT")).toBe("This phone is set up for server signals (2026-11-16 at 21:52 PDT).");
    expect(P.withdrawn).toBe("Server signals are off, because no notification is on. The server keeps no push token for this phone.");
    expect(P.failed("push register: HTTP 503", false)).toBe("The app could not set up this phone for server signals: push register: "
      + "HTTP 503. The app will try again the next time it starts.");
    expect(P.failed("Network request failed", true)).toBe("The app could not set up this phone for server signals (no connection): "
      + "Network request failed. The app will try again the next time it starts.");
    expect(P.pending).toBe("Server signal setup is pending. The server is busy for this connection. The app will try again "
      + "the next time it starts.");
    expect(P.pendingOff).toBe("Turning off server signals is pending. The server is busy for this connection. The app will try "
      + "again the next time it starts.");
    expect(P.retry).toBe("Try again");
  });
});
