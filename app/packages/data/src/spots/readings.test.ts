/**
 * (T1317 B) MORE READINGS ON A VISIT, for the one table: hourly rain and wind, daily cloud and pressure, hourly flow
 * inside the live feed's window. They change the STORED visit, so these pin, on the saved files (`dev/spots/`):
 *   - an old visit reads and writes back byte for byte, gains no key, and reads as blank cells (never 0);
 *   - a new visit carries the new readings through the store and reads them back;
 *   - an hour outside the feed's window is absent, never a neighbour, an interpolation or the day's mean;
 *   - 0 is a reading, absent/null is a blank.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { leadUpDays, setFailureSink } from "@app/core";
import simRated from "../../dev/spots/sim-rated.json";
import simPhotos from "../../dev/spots/sim-photos.json";
import simCaptured from "../../dev/spots/sim-captured.json";
import appOne from "../../dev/spots/app-one.json";
import appThree from "../../dev/spots/app-three.json";
import appPromoted from "../../dev/spots/app-promoted.json";
import { captureSpot, FEED_REACH_MS, flowHoursIn, FLOW_SAMPLE_SLACK_MS, type WeatherSource } from "./capture";
import { fastPorts } from "./fastFail";
import { windowHours } from "./weather";
import { openSpotsWith, type SpotsFs } from "./core";
import { weatherDayPending } from "./leadup";
import { flowHoursFillable, needsRefresh, refreshSpot, spotWantsRefresh, windowFillable } from "./refresh";
import { visitReadings } from "./readings";
import { captureVisit, spotOf, visitSpot, withVisit } from "./visits";
import type { DailyWeather, Spot, SpotWeather, Visit, VisitSpot, WeatherSample } from "./model";
import type { Aged, SectionId, Series, WaterSource } from "../index";

let reported: string[] = [];
setFailureSink((e) => { reported.push(e instanceof Error ? e.message : String(e)); });
afterEach(() => { reported = []; });

const SAVED: Record<string, unknown> = { "sim-rated": simRated, "sim-photos": simPhotos, "sim-captured": simCaptured,
  "app-one": appOne, "app-three": appThree, "app-promoted": appPromoted };

function memFs(init: Record<string, string> = {}) {
  const files = new Map(Object.entries(init));
  const fs: SpotsFs & { files: Map<string, string> } = {
    files,
    exists: (n) => files.has(n),
    read: (n) => { const t = files.get(n); if (t === undefined) throw new Error(`no ${n}`); return t; },
    write: (n, t) => { files.set(n, t); },
    rename: (a, b) => { const t = files.get(a)!; files.delete(a); files.set(b, t); },
    remove: (n) => { files.delete(n); },
  };
  return fs;
}
const NEW = "spots-v2.spots", OLD = "spots.spots", MARK = "spots-v2.converted";
const open = (fs: SpotsFs) => openSpotsWith(fs, NEW, () => 99, { remove: async () => {} }, { name: OLD, marker: MARK });

/** The keys this change added: none may appear on an old visit. */
const NEW_VISIT_KEYS = ["flowHours"];
const NEW_SAMPLE_KEYS = ["rainMm", "windKph"];
const NEW_DAY_KEYS = ["cloudPct", "pressureHpa"];

describe("an old visit (the saved files): unchanged by a read and a write, and read as blank cells", () => {
  for (const [name, saved] of Object.entries(SAVED)) {
    it(name, async () => {
      const fs = memFs({ [OLD]: JSON.stringify(saved) });
      const store = open(fs);
      const spots = await store.list();                               // the one conversion
      const file = fs.files.get(NEW)!, marker = fs.files.get(MARK)!, old = fs.files.get(OLD)!;
      // every spot read and written back through the store: the file byte for byte the same
      for (const s of spots) await store.put((await store.get(s.id))!);
      expect(fs.files.get(NEW)).toBe(file);
      expect([fs.files.get(MARK), fs.files.get(OLD)]).toEqual([marker, old]);   // no conversion run, old file untouched
      for (const spot of spots) {
        for (const v of spot.visits) {
          // the visit read as a spot and written back (every edit and refresh goes this way): the same record, no new key
          const back = withVisit(spot, v.id, visitSpot(spot, v.id)).visits.find((x) => x.id === v.id)!;
          expect(back).toStrictEqual(v);
          const win0 = back.weather?.window;
          const added = (o: object | null | undefined, ks: string[]) => Object.keys(o ?? {}).filter((k) => ks.includes(k));
          expect([added(back, NEW_VISIT_KEYS),
                  ...[win0?.before, win0?.at, win0?.after].map((x) => added(x, NEW_SAMPLE_KEYS)),
                  ...(back.leadUp?.weather ?? []).map((d) => added(d, NEW_DAY_KEYS))].flat()).toEqual([]);
          // the new rows are blank, never 0; what the old record holds still reads
          const r = visitReadings(v);
          for (const row of [r.flow, r.rain, r.wind]) expect([row.before, row.at, row.after]).toEqual([null, null, null]);
          expect([...r.cloud.week, ...r.pressure.week]).toEqual(Array(14).fill(null));
          // the hours an old window always held (air, cloud, pressure) still read
          const win = v.weather?.window;
          const hrs = (k: "tempC" | "cloudPct" | "pressureHpa") =>
            [win?.before?.[k] ?? null, win?.at?.[k] ?? null, win?.after?.[k] ?? null];
          expect([[r.air.before, r.air.at, r.air.after], [r.cloud.before, r.cloud.at, r.cloud.after],
                  [r.pressure.before, r.pressure.at, r.pressure.after]])
            .toEqual([hrs("tempC"), hrs("cloudPct"), hrs("pressureHpa")]);
          expect(r.rain.week).toEqual(r.days.map((d) => v.leadUp?.weather?.find((x) => x.date === d)?.precipMm ?? null));
          expect(r.flow.week).toEqual(r.days.map((d) => v.leadUp?.gauge?.find((x) => x.date === d)?.discharge ?? null));
        }
      }
    });
  }

  it("the files hold what the rows read: a real window and a real week (so the checks above are not vacuous)", () => {
    const visits = Object.values(SAVED).flatMap((s) => (s as { weather?: SpotWeather }[]).map((x) => x.weather));
    expect(visits.some((w) => w?.window?.at?.tempC != null)).toBe(true);
    const days = (simCaptured as { leadUp: { weather: DailyWeather[] } }[])[0]!.leadUp.weather;
    expect(visitReadings({ visitedAt: (simCaptured as { visitedAt: number }[])[0]!.visitedAt, weather: null,
                           leadUp: { weather: days, station: null, gauge: null } }).rain.week.some((v) => v !== null)).toBe(true);
  });

  it("an old week's day is asked for again exactly when it was before: absent cloud and pressure are not a hole", () => {
    const oldBlank = { date: "2026-08-23", maxC: null, minC: null, precipMm: null, windMaxKph: null, code: null };
    const oldDay = { ...oldBlank, maxC: 12 };
    expect([weatherDayPending(oldBlank), weatherDayPending(oldDay)]).toEqual([true, false]);
    // a day with only its mean cloud is a day the service sent
    expect(weatherDayPending({ ...oldBlank, cloudPct: 0, pressureHpa: null })).toBe(false);
  });
});

// ---- the hourly flow, out of the live feed's series --------------------------------------------------------------

const VISITED = Date.parse("2026-08-30T09:00:00Z");
const HOUR = 3600_000;

/** ECCC's own clock (LST, -08:00), every 30 minutes, as the feed's `recent` carries it. */
const stamp = (ms: number) => {
  const d = new Date(ms - 8 * HOUR).toISOString().slice(0, 19);
  return `${d}-08:00`;
};
/** A discharge series from `from` to `to` (inclusive) every 30 min; `value(ms)` per observation. */
function series(from: number, to: number, value: (ms: number) => number | null = (ms) => (ms - from) / HOUR + 40,
                parameter: Series["parameter"] = "discharge"): Series {
  const at: string[] = [], values: (number | null)[] = [];
  for (let t = from; t <= to; t += HOUR / 2) { at.push(stamp(t)); values.push(value(t)); }
  return { step: "1h", from: at[0]!, parameter, at, values, band: values.map(() => null), now: null, forecast: null,
           forecasts: [], priorYears: [] };
}

describe("flowHoursIn: the hour before, at and after, only inside the feed's window", () => {
  it("takes the observation at each instant, with the feed's own time", () => {
    const s = series(VISITED - 3 * HOUR, VISITED + 2 * HOUR);
    expect(flowHoursIn(s, "08MH001", VISITED)).toEqual({
      station: "08MH001",
      before: { at: "2026-08-30T00:00:00-08:00", discharge: 42 },
      at: { at: "2026-08-30T01:00:00-08:00", discharge: 43 },
      after: { at: "2026-08-30T02:00:00-08:00", discharge: 44 },
    });
  });

  it("a visit saved at the water: the hour after has not happened, so it is null — not the last reading", () => {
    const got = flowHoursIn(series(VISITED - 3 * HOUR, VISITED), "S", VISITED)!;
    expect([got.before?.discharge, got.at?.discharge, got.after]).toEqual([42, 43, null]);
    // the last observation 10 minutes before the hour after (within the slack of it): still outside the window
    const late = flowHoursIn(series(VISITED - 2 * HOUR - 10 * 60_000, VISITED + 50 * 60_000), "S", VISITED)!;
    expect([late.at?.at, late.after]).toEqual([stamp(VISITED - 10 * 60_000), null]);
  });

  it("(T1684) a day's average before the readings is no hour's flow", () => {
    const s = series(VISITED - 3 * HOUR, VISITED + 2 * HOUR), day = VISITED - 20 * HOUR;
    expect(flowHoursIn({ ...s, at: [stamp(day), ...s.at], values: [9, ...s.values], fineFrom: 1 }, "S", day)).toBeNull();
  });

  it("a backdated visit older than the window: nothing at all", () => {
    expect(flowHoursIn(series(VISITED - 72 * HOUR, VISITED), "S", VISITED - 80 * HOUR)).toBeNull();
    // its last hour inside: that hour alone
    const edge = flowHoursIn(series(VISITED - 72 * HOUR, VISITED), "S", VISITED - 73 * HOUR)!;
    expect([edge.before, edge.at, edge.after?.at]).toEqual([null, null, stamp(VISITED - 72 * HOUR)]);
  });

  it("a gap in the record stays a gap: no neighbour, no interpolation", () => {
    const s = series(VISITED - 3 * HOUR, VISITED + 3 * HOUR, (t) => (Math.abs(t - VISITED) <= 30 * 60_000 ? null : 50));
    const got = flowHoursIn(s, "S", VISITED)!;
    expect([got.before?.discharge, got.at, got.after?.discharge]).toEqual([50, null, 50]);
  });

  it("an observation off the instant by more than the slack is not taken; within it, the nearest (the earlier on a tie)", () => {
    const off = (ms: number) => series(ms, ms + 4 * HOUR);
    // the series' observations sit 16 and 14 minutes either side of each instant: 14 is taken
    const s16 = off(VISITED - 2 * HOUR - 16 * 60_000);
    expect(flowHoursIn(s16, "S", VISITED)!.at!.at).toBe(stamp(VISITED + 14 * 60_000));
    // exactly a quarter hour either side: the earlier
    const s15 = off(VISITED - 2 * HOUR - FLOW_SAMPLE_SLACK_MS);
    expect(flowHoursIn(s15, "S", VISITED)!.at!.at).toBe(stamp(VISITED - FLOW_SAMPLE_SLACK_MS));
    // one observation an hour, 20 minutes off each instant: none
    const offsets = [-2, -1, 0, 1, 2].map((h) => VISITED + h * HOUR + 20 * 60_000);
    const sparse = { ...series(VISITED, VISITED), at: offsets.map(stamp), values: offsets.map(() => 5) };
    expect(flowHoursIn(sparse, "S", VISITED)).toBeNull();
  });

  it("0 m³/s is a reading; a level series never stands in for a flow; no series is nothing", () => {
    expect(flowHoursIn(series(VISITED - HOUR, VISITED + HOUR, () => 0), "S", VISITED)).toMatchObject(
      { before: { discharge: 0 }, at: { discharge: 0 }, after: { discharge: 0 } });
    expect(flowHoursIn(series(VISITED - HOUR, VISITED + HOUR, () => 1.2, "level"), "S", VISITED)).toBeNull();
    expect(flowHoursIn(null, "S", VISITED)).toBeNull();
    // a value that is not a finite number is no observation
    expect(flowHoursIn(series(VISITED - HOUR, VISITED + HOUR, () => Number.NaN), "S", VISITED)).toBeNull();
  });
});

// ---- a new visit, captured, stored and read back -----------------------------------------------------------------

const PANEL = { areaKm2: 40, members: [{ station: "08MH001" as never, role: "up" as const, areaKm2: 60,
  years: { discharge: 40, level: 40 }, regulated: false, sameRiver: true }] };

const source = (live: Series | null, over: Partial<WaterSource> = {}): WaterSource & { asked: unknown[][] } => {
  const asked: unknown[][] = [];
  return {
    asked,
    info: async () => ({ version: "t", validUntil: null }),
    itemForSection: async () => null, water: async () => null, searchNames: async () => [], searchPlaces: async () => [],
    watersNear: async () => [], locate: async () => ({ on: [], near: [] }), gaugeForSection: async () => null,
    panelsFor: async () => new Map([[1 as SectionId, PANEL]]), lakeStationsFor: async () => new Map(),
    gaugeNow: async () => null,
    gaugeSeries: async (...a: unknown[]) => {
      asked.push(a);
      return a[1] === "72h" && live ? ({ fetchedAt: 1, value: live } as Aged<Series>) : null;
    },
    gaugeParameters: async () => ["discharge"],
    traceToGauge: async () => [], lakeInfo: async () => null, stockingHistory: async () => [],
    ...over,
  } as unknown as WaterSource & { asked: unknown[][] };
};

const sample = (at: string, rainMm: number | null, windKph: number | null): WeatherSample =>
  ({ at, tempC: 6, cloudPct: 80, pressureHpa: 1012, humidityPct: 70, rainMm, windKph });
const SKY: SpotWeather = { tempC: 6, windKph: 8, windDir: 200, rain3h: 0, pressureHpa: 1012, code: 3, at: "2026-08-30T09:00",
  window: { before: sample("2026-08-30T08:00", 0, 5), at: sample("2026-08-30T09:00", 1.2, 0), after: sample("2026-08-30T10:00", null, 9) } };
const weather: WeatherSource = {
  at: async () => SKY,
  days: async (_la, _lo, days) => days.map((date, i) => ({ date, maxC: 10 + i, minC: i, precipMm: i === 2 ? null : i,
                                                           windMaxKph: 5 * i, code: 1, cloudPct: i === 0 ? 0 : 10 * i,
                                                           pressureHpa: i === 6 ? null : 1000 + i })),
};
const noSky: WeatherSource = { at: async () => null };
const base = { at: { lat: 49.0974, lon: -121.9675 }, item: null, section: 1 as SectionId, waterName: "Chilliwack River",
               title: "", weather };

describe("a new visit carries the new readings, through the store, and reads them back", () => {
  it("captured with the hours inside the window: stored, and the read gives each cell; 0 stays 0, a missing one null", async () => {
    const src = source(series(VISITED - 3 * HOUR, VISITED + 2 * HOUR, () => 0.5));
    const visit = await captureSpot({ ...base, source: src, now: VISITED + 2 * HOUR, visitedAt: VISITED });
    expect(src.asked.filter((a) => a[1] === "72h")).toEqual([["08MH001", "72h", "discharge"]]);
    const fs = memFs({ [MARK]: "1" });
    const store = open(fs);
    await store.put(spotOf(visit));
    const [stored] = await open(memFs(Object.fromEntries(fs.files))).list();     // a fresh read of the file
    const v = stored!.visits[0]!;
    expect(v.flowHours).toEqual({ station: "08MH001",
      before: { at: stamp(VISITED - HOUR), discharge: 0.5 }, at: { at: stamp(VISITED), discharge: 0.5 },
      after: { at: stamp(VISITED + HOUR), discharge: 0.5 } });
    const r = visitReadings(v);
    expect(r.days).toEqual(leadUpDays(VISITED));
    expect([r.flow.before, r.flow.at, r.flow.after]).toEqual([0.5, 0.5, 0.5]);
    expect([r.rain.before, r.rain.at, r.rain.after]).toEqual([0, 1.2, null]);
    expect([r.wind.before, r.wind.at, r.wind.after]).toEqual([5, 0, 9]);
    expect([r.cloud.before, r.pressure.at]).toEqual([80, 1012]);
    expect(r.cloud.week).toEqual([0, 10, 20, 30, 40, 50, 60]);
    expect(r.pressure.week).toEqual([1000, 1001, 1002, 1003, 1004, 1005, null]);
    expect(r.rain.week).toEqual([0, 1, null, 3, 4, 5, 6]);
    expect(r.air.week[1]).toEqual({ maxC: 11, minC: 1 });
  });

  it("a backdated visit outside the window: no hours stored at all (the key absent), and the flow row blank", async () => {
    const src = source(series(VISITED - 72 * HOUR, VISITED));
    const v = await captureSpot({ ...base, source: src, now: VISITED, visitedAt: VISITED - 5 * 86_400_000 });
    expect("flowHours" in v).toBe(false);
    // the hour after just inside the feed's reach: kept (empty) for a refresh; just past it: nothing
    const edge = (ago: number) => captureSpot({ ...base, source: source(null), now: VISITED, visitedAt: VISITED - ago });
    expect((await edge(FEED_REACH_MS + HOUR)).flowHours).toEqual({ station: "08MH001", before: null, at: null, after: null });
    expect("flowHours" in await edge(FEED_REACH_MS + HOUR + 1)).toBe(false);
    const r = visitReadings(v);
    expect([r.flow.before, r.flow.at, r.flow.after]).toEqual([null, null, null]);
  });

  it("offline, the series not readable, or nothing in it yet: the visit saves with EMPTY hours, for a refresh to fill", async () => {
    const empty = { station: "08MH001", before: null, at: null, after: null };
    const throws = source(null, { gaugeSeries: async () => { throw new Error("feed down"); } });
    const v = await captureSpot({ ...base, source: throws, now: VISITED, visitedAt: VISITED });
    expect(v.flowHours).toEqual(empty);
    expect(reported).toContain("feed down");
    const offline = source(series(VISITED - 3 * HOUR, VISITED));
    const off = await captureSpot({ ...base, source: offline, now: VISITED, visitedAt: VISITED,
                                    history: { online: () => false } as never });
    expect(off.flowHours).toEqual(empty);
    // the feed lagging its station by more than an hour: no hour in the series yet, the hours kept empty
    const lag = await captureSpot({ ...base, source: source(series(VISITED - 5 * HOUR, VISITED - 90 * 60_000)), now: VISITED,
                                    visitedAt: VISITED });
    expect(lag.flowHours).toEqual(empty);
    // a station that measures no flow (level only): no hours will ever come, so none are kept
    const level = await captureSpot({ ...base, source: source(null, { gaugeParameters: async () => ["level"] }), now: VISITED,
                                      visitedAt: VISITED });
    expect("flowHours" in level).toBe(false);
    // its quantities unreadable: kept, as any unread hour
    const unread = await captureSpot({ ...base, now: VISITED, visitedAt: VISITED,
      source: source(null, { gaugeParameters: async () => { throw new Error("release busy"); } }) });
    expect(unread.flowHours).toEqual(empty);
    expect(reported).toContain("release busy");
    // the release lists no quantities for it: unknown, not "no flow", so kept
    const unlisted = await captureSpot({ ...base, source: source(null, { gaugeParameters: async () => [] }), now: VISITED,
                                         visitedAt: VISITED });
    expect(unlisted.flowHours).toEqual(empty);
    // no lead station: nothing to fill, no hours
    const none = await captureSpot({ ...base, source: source(null, { panelsFor: async () => new Map() }), now: VISITED,
                                     visitedAt: VISITED });
    expect("flowHours" in none).toBe(false);
  });

  it("(W46) a series that misses the deadline is reported, not a silent null", async () => {
    const never = source(null, { gaugeSeries: () => new Promise<never>(() => {}) });
    const fast = fastPorts({ source: never }, () => true, 5).source;
    // (T1956) refused, as a line that is down is: a null read as "no record for that day"
    await expect(fast.gaugeSeries("08MH001" as never, "72h", "discharge")).rejects.toThrow("offline");
    expect(reported).toEqual(["The gauge series for 08MH001 did not answer in 5 ms"]);
    // offline: not asked, and nothing to report
    reported = [];
    expect(await fastPorts({ source: never }, () => false, 5).source.gaugeSeries("08MH001" as never, "72h")).toBeNull();
    expect(reported).toEqual([]);
  });

  it("a visit added to a saved spot gets its hours the same way, from the spot's lead station", async () => {
    const first = spotOf(await captureSpot({ ...base, source: source(null), now: VISITED - 86_400_000,
                                             visitedAt: VISITED - 86_400_000 }));
    const at = { ...first, visits: first.visits.map((v) => ({ ...v, reading: { station: "08MH001", discharge: 30,
      level: null, percentile: null, at: "x" } })) } as Spot;
    const src = source(series(VISITED - 3 * HOUR, VISITED, () => 12));
    const v: Visit = await captureVisit(at, { source: src, weather, now: VISITED, visitedAt: VISITED });
    expect(v.flowHours).toMatchObject({ station: "08MH001", at: { discharge: 12 }, after: null });
    expect(visitReadings(v).rain.at).toBe(1.2);
  });
});

describe("visitReadings on a hand-made record", () => {
  it("a week day the service did not send, and a record with nothing: every cell null", () => {
    const empty = visitReadings({ visitedAt: VISITED, weather: null, leadUp: null });
    expect(empty.days).toHaveLength(7);
    for (const row of [empty.flow, empty.rain, empty.wind, empty.cloud, empty.pressure]) {
      expect(row.week).toEqual(Array(7).fill(null));
      expect([row.before, row.at, row.after]).toEqual([null, null, null]);
    }
    expect(empty.air.week).toEqual(Array(7).fill({ maxC: null, minC: null }));
  });

  it("the flow row's days are the station's daily mean FLOW (never its level), aligned by date; 0 stays 0", () => {
    const days = leadUpDays(VISITED);
    const gauge = [{ date: days[6]!, discharge: 0, level: 1.1, dischargePlace: null, levelPlace: null },
                   { date: days[0]!, discharge: 31.5, level: 2.4, dischargePlace: 0.4, levelPlace: 0.4 },
                   { date: days[3]!, discharge: null, level: 2.2, dischargePlace: null, levelPlace: null }];
    const r = visitReadings({ visitedAt: VISITED, weather: null, leadUp: { weather: null, station: "S", gauge } });
    expect(r.flow.week).toEqual([31.5, null, null, null, null, null, 0]);
  });

  it("a value that is not a number reads as a blank, never NaN or text", () => {
    const odd = { at: "x", tempC: Number.NaN, cloudPct: null, pressureHpa: null, humidityPct: null,
                  rainMm: "3" as unknown as number, windKph: undefined };
    const r = visitReadings({ visitedAt: VISITED, leadUp: null,
                              weather: { ...SKY, window: { before: null, at: odd, after: null } } });
    expect([r.air.at, r.rain.at, r.wind.at]).toEqual([null, null, null]);
  });
});


// ---- a refresh fills an empty hour (lead 2026-11-30: "a refresh fills the hour after a live visit") ---------------

describe("the refresh fills an empty flow hour, never a stored one, never an old visit", () => {
  afterEach(() => { vi.useRealTimers(); });
  /** A visit saved at the water at VISITED, complete but for the hour after (nothing else for a refresh to do). */
  const live = (over: Partial<VisitSpot> = {}): VisitSpot => ({
    id: "s", visitId: "s", updatedAt: VISITED, lat: 49.1, lon: -121.9, item: null, waterName: null, title: "", about: "",
    folder: null, createdAt: VISITED, visitedAt: VISITED, notes: "", photos: [], rating: null, clarity: null,
    reading: null, trace: null, panel: null, weather: SKY,
    leadUp: { weather: leadUpDays(VISITED).map((date) => ({ date, maxC: 1, minC: 0, precipMm: 0, windMaxKph: 0, code: 0 })),
              station: null, gauge: null },
    flowHours: { station: "08MH001", before: { at: stamp(VISITED - HOUR), discharge: 7 },
                 at: { at: stamp(VISITED), discharge: 8 }, after: null },
    ...over,
  });
  const at = (ms: number) => { vi.useFakeTimers(); vi.setSystemTime(ms); };

  it("the hour after, once it is in the feed: filled from the feed's observation and marked; the stored hours kept", async () => {
    at(VISITED + 3 * HOUR);
    const src = source(series(VISITED - 2 * HOUR, VISITED + 2 * HOUR, () => 99));
    const got = await refreshSpot(live(), noSky, src);
    expect(got.flowHours).toEqual({ station: "08MH001", before: { at: stamp(VISITED - HOUR), discharge: 7 },
      at: { at: stamp(VISITED), discharge: 8 }, after: { at: stamp(VISITED + HOUR), discharge: 99 }, backfilled: true });
    expect(src.asked).toEqual([["08MH001", "72h", "discharge"]]);
    // a whole spot: written back to that visit
    const spot = await refreshSpot(spotOf(live()), noSky, src);
    expect(spot.visits[0]!.flowHours!.after).toEqual({ at: stamp(VISITED + HOUR), discharge: 99 });
  });

  it("not in the feed yet (or a gap): the same visit back, nothing written", async () => {
    at(VISITED + 3 * HOUR);
    const v = live();
    expect(await refreshSpot(v, noSky, source(series(VISITED - 2 * HOUR, VISITED + 30 * 60_000)))).toBe(v);
  });

  it("an old visit (no flowHours) is never asked, even saved at the water and still inside the feed's window", async () => {
    at(VISITED + 3 * HOUR);
    const { flowHours: _gone, ...old } = live();
    const src = source(series(VISITED - 2 * HOUR, VISITED + 2 * HOUR));
    expect(await refreshSpot(old as VisitSpot, noSky, src)).toBe(old);
    expect(src.asked).toEqual([]);
  });

  it("an hour not yet passed, or past the feed's reach, is not asked; a full record is not asked", () => {
    const v = live();
    expect(flowHoursFillable(v, VISITED + 30 * 60_000)).toBe(false);          // the hour after is still ahead
    expect(flowHoursFillable(v, VISITED + HOUR)).toBe(true);
    expect(flowHoursFillable(v, VISITED + HOUR + FEED_REACH_MS)).toBe(true);
    expect(flowHoursFillable(v, VISITED + HOUR + FEED_REACH_MS + 1)).toBe(false);
    expect(flowHoursFillable(live({ flowHours: { ...v.flowHours!, after: { at: "x", discharge: 0 } } }), VISITED + 3 * HOUR))
      .toBe(false);
  });
});

// ---- the weather window: an hour not over when saved is empty, and a refresh fills it -----------------------------

describe("the weather window's hours that had not passed at the save", () => {
  afterEach(() => { vi.useRealTimers(); });
  const at = (ms: number) => { vi.useFakeTimers(); vi.setSystemTime(ms); };
  const full = (tag: number): SpotWeather => ({ ...SKY, window: {
    before: sample("2026-08-30T08:00", tag, tag), at: sample("2026-08-30T09:00", tag, tag),
    after: sample("2026-08-30T10:00", tag, tag) } });
  /** Saved at the water at 09:00: the hour after (10:00) had not passed, so it is empty. */
  const saved = (): VisitSpot => ({
    id: "w", visitId: "w", updatedAt: VISITED, lat: 49.1, lon: -121.9, item: null, waterName: null, title: "", about: "",
    folder: null, createdAt: VISITED, visitedAt: VISITED, notes: "", photos: [], rating: null, clarity: null,
    reading: null, trace: null, panel: null,
    weather: { ...SKY, window: { ...full(1).window!, after: null } },
    leadUp: { weather: leadUpDays(VISITED).map((date) => ({ date, maxC: 1, minC: 0, precipMm: 0, windMaxKph: 0, code: 0 })),
              station: null, gauge: null },
  });

  it("filled once passed, from a fresh read; the stored hours kept; marked", async () => {
    at(VISITED + 2 * HOUR);
    const v = saved();
    expect([needsRefresh(v), spotWantsRefresh(v), windowFillable(v)]).toEqual([false, true, true]);
    const got = await refreshSpot(v, { at: async () => full(7) });
    expect(got.weather!.window).toEqual({ ...full(1).window, after: sample("2026-08-30T10:00", 7, 7), filledIn: true });
    expect(spotWantsRefresh(got)).toBe(false);
  });

  it("not passed yet, past the reach, an hour missing at the save itself, or an older window: never asked", () => {
    const v = saved();
    expect(windowFillable(v, VISITED + 30 * 60_000)).toBe(false);
    expect(windowFillable(v, VISITED + HOUR + FEED_REACH_MS + 1)).toBe(false);
    // the hour before was missing at the save (a hole in the service's answer), not still to come: not asked
    expect(windowFillable({ ...v, weather: { ...SKY, window: { ...full(1).window!, before: null } } }, VISITED + 3 * HOUR)).toBe(false);
    // an older window (no rainMm on its samples) is laid on other hours: never filled into
    const { rainMm: _r, windKph: _w, ...oldSample } = sample("2026-08-30T08:00", 1, 1);
    const old = { ...v, weather: { ...SKY, window: { before: oldSample, at: oldSample, after: null } } };
    expect(windowFillable(old, VISITED + 3 * HOUR)).toBe(false);
  });

  it("a whole spot asks for a reconnect refresh while any visit has an hour to fill", () => {
    at(VISITED + 2 * HOUR);
    const spot = spotOf(saved());
    expect([needsRefresh(spot), spotWantsRefresh(spot)]).toEqual([false, true]);
    const flow = spotOf({ ...saved(), weather: full(1),
                          flowHours: { station: "S", before: null, at: { at: "x", discharge: 3 }, after: null } });
    expect([needsRefresh(flow), spotWantsRefresh(flow)]).toEqual([false, true]);
    expect(spotWantsRefresh(spotOf({ ...saved(), weather: full(1) }))).toBe(false);
  });
});

describe("visitReadings states its column times", () => {
  it("the weather's hours: the whole hour nearest each column (the earlier on the half hour)", () => {
    expect(windowHours(VISITED + 40 * 60_000)).toEqual([VISITED, VISITED + HOUR, VISITED + 2 * HOUR]);
    expect(windowHours(VISITED + 30 * 60_000)).toEqual([VISITED - HOUR, VISITED, VISITED + HOUR]);
  });

  it("the hour before, the visit, the hour after: the instants both rows are read at", () => {
    const t = VISITED + 40 * 60_000;
    expect(visitReadings({ visitedAt: t, weather: null, leadUp: null }).hours).toEqual([t - HOUR, t, t + HOUR]);
  });
});
