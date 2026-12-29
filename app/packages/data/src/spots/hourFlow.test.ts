/**
 * (T1927, bug r73-season-1) A VISIT WRITTEN DOWN LATER THE SAME DAY HOLDS THE WATER OF ITS OWN HOUR: the Gold River rose from 39.3 to 127 m³/s
 * between a visit at 8:00 and the evening it was saved, and the visit said 127 over a table that said 39.3.
 * Mutations: `isLate` always false fails "saved in the evening"; `settleHour` out of `refreshVisit` fails "put right".
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { captureSpot } from "./capture";
import { atItsHour } from "./hourFlow";
import { visitConditions } from "./likeVisit";
import { refreshSpot, spotWantsRefresh } from "./refresh";
import { captureVisit, spotOf, visitSpot, withVisit } from "./visits";
import type { SectionId, StationId, WaterSource } from "../index";
import type { VisitSpot } from "./model";

const HOUR = 3600_000;
const VISIT = Date.parse("2026-12-23T08:00:00-08:00"), SAVED = Date.parse("2026-12-23T21:30:00-08:00");
const LEAD = "08HC001" as StationId, OTHER = "08HC002" as StationId;
const PANEL = { areaKm2: 900, members: [LEAD, OTHER].map((station) => (
  { station, role: "up" as const, areaKm2: 1000, years: { discharge: 40, level: 40 }, regulated: false, sameRiver: true })) };
/** each gauge every 30 minutes for the last 72 hours: a flat 39.3 (or 10) until noon of the visit's day, then the storm */
const flowAt = (st: string, t: number) => (st === LEAD ? 1 : 0.25) * (t < Date.parse("2026-12-23T12:00:00-08:00") ? 39.3 : 127);
const BAND = [10, 20, 39.3, 80, 120];
let ice = false, last = 0, silent = false;
let year: "read" | "down" | "none" = "read", hours = true, slow: string[] = [];
const source = (): WaterSource => ({
  panelsFor: async () => new Map([[1 as SectionId, PANEL]]), lakeStationsFor: async () => new Map(), gaugeForSection: async () => null,
  traceToGauge: async () => [], gaugeParameters: async () => ["discharge", "level"],
  gaugeNow: async () => silent ? null : ({ fetchedAt: Date.now(), value: { discharge: 127, level: 4, parameter: "discharge", percentile: ice ? null : 0.9, ...(ice ? { ice: true } : {}),
                                                           at: new Date(last || Date.now() - 600_000).toISOString() } }),
  gaugeSeries: async (st: string, span: string) => {
    if (span === "year" && year === "down") throw new TypeError("Network request failed");
    if (span !== "year" && slow.includes(st)) return null;
    if (span === "year") return year === "none" ? null : { fetchedAt: Date.now(), value: { from: "2026-01-01", parameter: "discharge", at: [],
      values: Array(366).fill(30), band: Array(366).fill(BAND), priorYears: [] } };
    const at = hours ? Array.from({ length: 145 }, (_, i) => Date.now() - 72 * HOUR + i * HOUR / 2) : [];
    return { fetchedAt: Date.now(), value: { parameter: "discharge", at: at.map((t) => new Date(t).toISOString()), values: at.map((t) => flowAt(st, t)),
                                             band: [], priorYears: [] } };
  },
} as unknown as WaterSource);
const LIVE = { stations: Object.fromEntries([LEAD, OTHER].map((s) => [s, { percentile: 0.9, discharge: 0.9, parameter: "discharge" as const }])) };
const feed = { index: async () => LIVE as never };
const weather = { at: async () => ({ tempC: 5 }) as never, days: async (_a: number, _b: number, d: readonly string[]) =>
  d.map((date) => ({ date, maxC: 1, minC: 0, precipMm: 0, windMaxKph: 1, code: 1 })) };
const capture = (visitedAt: number) => captureSpot({ source: source(), weather, feed, at: { lat: 49.7, lon: -126.1 }, item: null,
  section: 1 as SectionId, waterName: "Gold River", title: "", visitedAt });
const water = (s: Pick<VisitSpot, "reading" | "panel">) =>
  [s.reading?.discharge, s.reading?.percentile, s.reading?.at, s.panel?.rows.map((r) => r.percentile)];

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(SAVED); year = "read"; hours = true; slow = []; ice = false; last = 0; silent = false; });
afterEach(() => { vi.useRealTimers(); });

describe("(T1927) the water at the visit's hour", () => {
  it("saved in the evening: the reading and every gauge of the panel are of 8:00, for a new spot and for a new visit to it", async () => {
    const s = await capture(VISIT);
    expect(water(s)).toEqual([39.3, 0.5, "2026-12-23T16:00:00.000Z", [0.5, expect.closeTo(0.09, 1)]]);
    const v = await captureVisit(spotOf(s), { source: source(), weather, feed, visitedAt: VISIT });
    expect(water(v)).toEqual(water(s));
    expect(visitConditions(s).flow).toBe(0.5);
  });

  it("(T2116) ice at the gauge: a visit written down later that day keeps its flow and gets no high or low, as one saved at once", async () => {
    const before = await old();                                       // saved by an earlier app, with the evening's place
    ice = true;
    const s = await capture(VISIT);
    expect([s.reading?.discharge, s.reading?.percentile, s.panel?.answer, s.panel?.rows.map((r) => r.ice)])
      .toEqual([39.3, null, expect.objectContaining({ ok: false, why: "ice" }), [true, true]]);
    const r = await refreshSpot(before, weather, source(), feed);
    expect([r.reading?.discharge, r.reading?.percentile, r.panel?.answer.ok, spotWantsRefresh(r)]).toEqual([39.3, null, false, false]);
  });

  it("(T2116) whether the gauge is in ice could not be read: no hour is ranked yet, and it is asked again", async () => {
    silent = true;
    const s = await capture(VISIT);
    expect([s.reading?.percentile ?? null, s.panelDay?.state, spotWantsRefresh(s)]).toEqual([null, "pending", true]);
    silent = false;
    ice = true;
    const r = await refreshSpot(s, weather, source(), feed);
    expect([r.reading?.discharge, r.reading?.percentile, r.panel?.answer.ok]).toEqual([39.3, null, false]);
  });

  it("(T2116) a refresh takes no reading of a gauge that has been silent for hours, as the save took none", async () => {
    vi.setSystemTime(VISIT);
    last = VISIT - 7.9 * HOUR - 600_000;                               // 00:00 that day, 8 h old
    const s = await capture(VISIT);
    expect(s.reading?.discharge).toBeNull();
    vi.setSystemTime(VISIT + 60_000);
    expect((await refreshSpot(s, weather, source(), feed)).reading?.discharge).toBeNull();
    last = 0;
    expect((await refreshSpot(s, weather, source(), feed)).reading?.discharge).toBe(127);
  });

  it("saved within the hour: read live, as before", async () => {
    vi.setSystemTime(VISIT + HOUR);
    expect(water(await capture(VISIT))).toEqual([127, 0.9, new Date(VISIT + HOUR - 600_000).toISOString(), [0.9, 0.9]]);
  });

  it("the feed holds nothing near 8:00: no reading, never the evening's; it is still asked for", async () => {
    hours = false;
    const s = await capture(VISIT);
    expect([water(s), s.panelDay?.state, spotWantsRefresh(s)]).toEqual([[null, null, null, undefined], "pending", true]);
    hours = true;
    expect(water(await refreshSpot(s, weather, source(), feed)).slice(0, 2)).toEqual([39.3, 0.5]);
  });

  /** a visit as 1.0.0 saved it: the evening's reading and panel, the hour's flow in its table */
  const old = async () => {
    const live = await capture(SAVED), at8 = await capture(VISIT);
    return { ...at8, reading: live.reading, panel: live.panel };
  };

  it("a visit saved before: drawn with the flow of its table at once, and put right by a refresh", async () => {
    const s = await old();
    expect(water(s)[0]).toBe(127);
    expect([atItsHour(s).reading?.discharge, visitConditions(s).flow, spotWantsRefresh(s)]).toEqual([39.3, null, true]);
    const r = await refreshSpot(s, weather, source(), feed);
    expect([water(r), spotWantsRefresh(r)]).toEqual([water(await capture(VISIT)), false]);
  });

  it("a year later: the reading is put right; the evening's panel is kept for its gauges and not shown", async () => {
    const s = await old();
    vi.setSystemTime(SAVED + 300 * 24 * HOUR);
    const r = await refreshSpot(s, weather, source(), feed);
    expect([r.reading?.discharge, r.reading?.percentile, r.panel, r.panelLate, visitConditions(r).flow]).toEqual([39.3, 0.5, s.panel, true, 0.5]);
    // written back to the spot and read again: the mark is part of the visit
    const spot = spotOf(s);
    expect(visitSpot(withVisit(spot, spot.visits[0]!.id, r), spot.visits[0]!.id).panelLate).toBe(true);
  });

  it("the gauge's normal range cannot be read: nothing is written, and it is asked again", async () => {
    const s = await old();
    year = "down";
    const r = await refreshSpot(s, weather, source(), feed);
    expect([r.reading, spotWantsRefresh(r)]).toEqual([s.reading, true]);
  });

  it("a gauge with no normal range: the flow is put right with no place, and is not asked for ever", async () => {
    const s = await old();
    year = "none";
    const r = await refreshSpot(s, weather, source(), feed);
    expect([r.reading?.discharge, r.reading?.percentile, spotWantsRefresh(r)]).toEqual([39.3, null, false]);
  });

  it.each([["the lead gauge", [LEAD]], ["another gauge", [OTHER]], ["every gauge", [LEAD, OTHER]]])(
    "%s did not answer in time: the same lead, no panel of half the gauges, and a refresh fills it", async (_n, late) => {
      slow = late;
      const s = await capture(VISIT);
      expect([s.reading?.station, s.panel, s.panelDay?.state]).toEqual([LEAD, null, "pending"]);
      slow = [];
      expect(water(await refreshSpot(s, weather, source(), feed))).toEqual(water(await capture(VISIT)));
    });

  it("putting an old visit right, one gauge did not answer: nothing is written until all do", async () => {
    const s = await old();
    slow = [OTHER];
    const r = await refreshSpot(s, weather, source(), feed);
    expect([r.reading, r.panel, r.panelLate, spotWantsRefresh(r)]).toEqual([s.reading, s.panel, undefined, true]);
  });
});
