// T1845 (ice) and T1850 (the tide): what an alert is checked against where one reading of the gauge says too little.
import { describe, expect, it } from "vitest";
import { alertBrief, alertNotification, alertReading, alertRowLines, evaluateAlert, startState, type GaugeAlertRule } from "./alerts";

const at = "2026-12-23T12:00:00-08:00", later = "2026-12-23T13:00:00-08:00", now = Date.parse(later) + 600_000;
const byDay = Object.fromEntries(Array.from({ length: 366 }, (_, i) => [i + 1, 2])) as never;
const rule = (over: Partial<GaugeAlertRule> = {}): GaugeAlertRule => ({ id: "r", station: "S", stationName: "Fraser River at Mission", quantity: "level", direction: "above",
  threshold: { kind: "value", value: 2 }, on: true, water: null, createdAt: 0, ...over });
const obs = (level: number, more: object = {}) => ({ stations: { S: [[at, level - 1, 40], [later, level, 50]] as const }, ...more });

describe("a level the tide moves (T1850)", () => {
  it("is checked by the average of the last tidal day, never by one moment", () => {
    expect(alertReading(obs(3.1, { tidal: { S: 1.8 } }), "S", "level")).toEqual({ at: later, value: 1.8, mean: true });
    expect(evaluateAlert(rule(), { past: false, at, value: 1.7, mean: true }, alertReading(obs(3.1, { tidal: { S: 1.8 } }), "S", "level"), now).due).toBe(false);
    expect(evaluateAlert(rule(), { past: false, at, value: 1.7, mean: true }, alertReading(obs(1.1, { tidal: { S: 2.1 } }), "S", "level"), now).due).toBe(true);
  });
  it("a side kept from one moment starts again on the first average, and does not ring for it", () => {
    const e = evaluateAlert(rule(), { past: false, at, value: 0.4, firedAt: 5 }, alertReading(obs(3, { tidal: { S: 2.1 } }), "S", "level"), now);
    expect([e.due, e.state]).toEqual([false, { past: true, at: later, value: 2.1, mean: true, firedAt: 5 }]);
  });
  it("with less than a day of readings nothing is judged, and the side is kept", () => {
    const held = { past: false, at, value: 1.7, mean: true as const };
    const e = evaluateAlert(rule(), held, alertReading(obs(3, { tidal: { S: null } }), "S", "level"), now);
    expect([e.due, e.skipped, e.state.past, e.state.mean]).toEqual([false, "unsure", false, true]);
  });
  it("ice beside the tide changes nothing of that: the first average never rings", () => {
    const r = alertReading(obs(3, { tidal: { S: 2.1 }, ice: ["S"] }), "S", "level");
    expect(evaluateAlert(rule(), { past: false, at, value: 0.4 }, r, now).due).toBe(false);
  });
  it("its flow, and every other gauge, are read as before", () => {
    expect(alertReading(obs(3, { tidal: { S: 1.8 } }), "S", "discharge")).toEqual({ at: later, value: 50 });
    expect(alertReading(obs(3, { tidal: { T: 1.8 } }), "S", "level")).toEqual({ at: later, value: 3 });
    expect(alertReading(obs(3), "T", "level")).toBeNull();
  });
  it("the notice says that the number is an average", () => {
    expect(alertNotification(rule(), { at: later, value: 2.1, mean: true }).body)
      .toBe("The average of the last 25 hours, high and low tides together, is 2.10 m. That is above your line of 2.00 m. Gauge: Fraser River at Mission.");
  });
});

describe("a gauge in ice water (T1845)", () => {
  it("an alert against past years waits, and is not told as a silent gauge; one on the angler's own number goes on", () => {
    const r = alertReading(obs(3, { ice: ["S"] }), "S", "level");
    expect(evaluateAlert(rule({ threshold: { kind: "percentile", pct: 75, byDay } }), { past: false, at, value: 1 }, r, now).skipped).toBe("ice");
    expect(evaluateAlert(rule(), { past: false, at, value: 1 }, r, now).due).toBe(true);
  });
  it("(T1999) its row says that it waits, from the save on and beside its last ring; not once the ice is gone, switched off, or on a number", () => {
    const day = rule({ threshold: { kind: "percentile", pct: 75, byDay } }), icy = alertReading(obs(3, { ice: ["S"] }), "S", "level");
    const status = (r: GaugeAlertRule, s: Parameters<typeof alertRowLines>[1]) => alertRowLines(r, s).status;
    const saved = startState(day, icy, now), rang = evaluateAlert(day, { past: false, at, value: 1, firedAt: Date.parse("2026-12-20T09:00:00-07:00") }, icy, now).state;
    expect(status(day, saved)).toBe("Ice can make this gauge read too high. The alert waits until the ice is gone.");
    expect(status(day, rang)).toBe("Ice can make this gauge read too high. The alert waits until the ice is gone. Last fired 2026-12-20 at 09:00 PT.");
    expect(status({ ...day, on: false }, saved)).toBe("Off");
    expect(status(rule(), startState(rule(), icy, now))).toBe("Not fired yet");
    // the ice is gone: the first reading sets the side, and rings nothing
    const thaw = evaluateAlert(day, saved, alertReading(obs(3), "S", "level"), now);
    expect([thaw.due, thaw.state.past, status(day, thaw.state)]).toEqual([false, true, "Not fired yet"]);
  });
  it("(T1999) the form does not call an icy reading already past the line for the day", () => {
    const day = { quantity: "level", direction: "above", threshold: { kind: "percentile", pct: 75, byDay: [...Array(366)].map(() => 2) } } as const;
    expect(alertBrief(day, { value: 3, at: later }, true)).toBe("The number changes with the date. For Dec 23 it is 2.00 m. You get a notification when it goes above. "
      + "If it goes above again in the next 12 hours, you get one only if the water rose a lot.");
  });
});
