/**
 * Weather must be right about WHEN, and honest when it does not know.
 *
 * The failure this guards: fetching today's weather for a spot pinned last October. It
 * would look completely plausible on the record and be entirely wrong.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { localDate } from "@app/core";
import { openMeteo, windowHours } from "./weather";
import { needsRefresh, refreshReason, refreshSpot, spotWantsRefresh, windowFillable } from "./refresh";
import { spotOf, visitSpot } from "./visits";
import type { VisitSpot as Spot } from "./model";

const spot = (over: Partial<Spot> = {}): Spot => ({
  id: "s1", createdAt: Date.parse("2026-08-30T09:00:00Z"), visitedAt: Date.parse("2026-08-30T09:00:00Z"), updatedAt: 0,
  lat: 49.09, lon: -121.96, item: null, waterName: null,
  title: "t", notes: "", photos: [], visitId: "s1", about: "", folder: null, rating: null, clarity: null,
  reading: null, weather: null, trace: null, panel: null, ...over,
});

const ok = (body: unknown) =>
  vi.fn(async (_url: string) => ({ ok: true, json: async () => body }) as unknown as Response);

describe("openMeteo", () => {
  it("asks the ARCHIVE for a date in the past, not the forecast", async () => {
    const fetchImpl = ok({ hourly: { time: ["2026-08-30T09:00"], temperature_2m: [14.2] } });
    await openMeteo(fetchImpl as never).at(49, -122, new Date("2026-08-30T09:00:00Z"));
    const url = String(fetchImpl.mock.calls[0]![0]);
    expect(url).toContain("archive-api");
    expect(url).toContain("start_date=2026-08-30");
  });

  it("marks an archived reading as backfilled", async () => {
    const fetchImpl = ok({ hourly: { time: ["2026-08-30T09:00"], temperature_2m: [14.2] } });
    const w = await openMeteo(fetchImpl as never).at(49, -122, new Date("2026-08-30T09:00:00Z"));
    expect(w!.tempC).toBe(14.2);
    expect(w!.backfilled).toBe(true);   // honest about being fetched after the fact
  });

  it("picks the HOUR the spot was pinned out of the day", async () => {
    const fetchImpl = ok({ hourly: {
      time: ["2026-08-30T07:00", "2026-08-30T08:00", "2026-08-30T09:00"],
      temperature_2m: [9.1, 11.4, 14.2],
    } });
    const w = await openMeteo(fetchImpl as never).at(49, -122, new Date("2026-08-30T09:00:00Z"));
    expect(w!.tempC).toBe(14.2);
  });

  describe("(T819 item 1) a visit in the last 36 hours takes ITS hour, not the live reading", () => {
    const body = {
      current: { time: "2026-11-16T04:30", temperature_2m: 6, wind_speed_10m: 3, rain: 0 },
      hourly: { time: ["2026-11-15T23:00", "2026-11-16T00:00", "2026-11-16T01:00"],
                temperature_2m: [7.5, 8, 7.8], wind_speed_10m: [4, 5, 6], rain: [0, 0.2, 0] },
    };
    const at = (visit: string, clock: string) => {
      vi.useFakeTimers({ now: Date.parse(clock) });
      try { const f = ok(body); return { f, w: openMeteo(f as never).at(49, -122, new Date(visit)) }; }
      finally { vi.useRealTimers(); }
    };

    it("a visit 4.5 hours ago (17:00 PT, saved at 21:30 PT) is the 17:00 reading, not 21:30's", async () => {
      const { f, w } = at("2026-11-16T00:00:00Z", "2026-11-16T04:30:00Z");
      const got = (await w)!;
      expect(got.tempC).toBe(8);
      expect(got.at).toBe("2026-11-16T00:00");
      expect(got.windKph).toBe(5);
      expect(got.backfilled).toBe(true);
      expect(String(f.mock.calls[0]![0])).not.toContain("current=");
    });

    it("a visit 30 hours ago (inside the 36-hour forecast window) is still its own hour", async () => {
      const { f, w } = at("2026-11-16T00:00:00Z", "2026-11-17T06:00:00Z");
      expect(String(f.mock.calls[0]![0])).toContain("api.open-meteo.com/v1/forecast");
      expect((await w)!.tempC).toBe(8);
    });

    it("a visit within the hour is the live reading", async () => {
      const { f, w } = at("2026-11-16T00:00:00Z", "2026-11-16T00:40:00Z");
      expect(String(f.mock.calls[0]![0])).toContain("current=");
      const got = (await w)!;
      expect(got.tempC).toBe(6);
      expect(got.backfilled).toBe(false);
      expect(got.window!.at!.tempC).toBe(8);
    });
  });

  it("returns null when offline rather than a plausible temperature", async () => {
    const fetchImpl = vi.fn(async () => { throw new Error("offline"); });
    expect(await openMeteo(fetchImpl as never).at(49, -122, new Date())).toBeNull();
  });

  it("returns null on a bad response rather than a partial record", async () => {
    const fetchImpl = vi.fn(async () => ({ ok: false }) as unknown as Response);
    expect(await openMeteo(fetchImpl as never).at(49, -122, new Date())).toBeNull();
  });
});

describe("refresh", () => {
  it("flags a spot that never got its weather", () => {
    expect(needsRefresh(spot())).toBe(true);
    expect(needsRefresh(spot({ weather: { window: null, tempC: 12, windKph: null, windDir: null,
                                          rain3h: null, pressureHpa: null, code: null,
                                          at: null },
                               leadUp: { weather: [], station: null, gauge: null } }))).toBe(false);
  });

  it("fetches for the day the spot was PINNED, not today", async () => {
    const at = vi.fn(async (_lat: number, _lon: number, _when: Date) => null);
    await refreshSpot(spot(), { at });
    expect(at.mock.calls[0]![2]).toEqual(new Date(Date.parse("2026-08-30T09:00:00Z")));
  });

  it("leaves the record alone when the retry also fails", async () => {
    const s = spot();
    expect(await refreshSpot(s, { at: async () => null })).toBe(s);
  });

  it("does not re-ask for a spot that already has weather", async () => {
    const at = vi.fn(async (_lat: number, _lon: number, _when: Date) => null);
    const s = spot({ weather: { window: null, tempC: 1, windKph: null, windDir: null, rain3h: null,
                                pressureHpa: null, code: null, at: null } });
    expect(await refreshSpot(s, { at })).toBe(s);
    expect(at).not.toHaveBeenCalled();
  });
});

describe("the cloud window", () => {
  const HOURLY = {
    time: ["2026-08-30T07:00", "2026-08-30T08:00", "2026-08-30T09:00",
           "2026-08-30T10:00", "2026-08-30T11:00"],
    temperature_2m: [11, 12, 14, 16, 17],
    cloud_cover: [20, 35, 60, 85, 90],
    wind_speed_10m: [4, 5, 6, 7, 8], wind_direction_10m: [200, 205, 210, 215, 220],
    rain: [0, 0, 0, 0, 0], pressure_msl: [1014, 1014, 1013, 1013, 1012],
    relative_humidity_2m: [78, 74, 68, 61, 58],
    weather_code: [1, 2, 3, 3, 3],
  };
  const archive = (body: unknown) =>
    openMeteo((async () => ({ ok: true, json: async () => body })) as unknown as typeof fetch);

  // 2026-08-30 is far enough in the past for `isHistoric`, so this exercises the archive.
  const at9 = new Date("2026-08-30T09:00:00Z");

  it("records the hour either side, not just the hour", async () => {
    const w = await archive({ hourly: HOURLY }).at(49, -121, at9);
    expect(w!.window!.before!.cloudPct).toBe(35);
    expect(w!.window!.at!.cloudPct).toBe(60);
    expect(w!.window!.after!.cloudPct).toBe(85);
  });

  it("carries pressure, humidity and temperature at every hour, not just cloud", async () => {
    // The level of any one of these is far less use than its direction, and a barometer
    // that was only sampled once cannot have a direction.
    const w = await archive({ hourly: HOURLY }).at(49, -121, at9);
    for (const s of [w!.window!.before!, w!.window!.at!, w!.window!.after!]) {
      expect(s.pressureHpa).not.toBeNull();
      expect(s.humidityPct).not.toBeNull();
      expect(s.tempC).not.toBeNull();
      expect(s.at).not.toBeNull();
    }
  });

  it("(T1317 B) keeps each hour's rain and wind, out of the same request: 0 mm is a reading, a value not sent null", async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, json: async () => ({ hourly: {
      ...HOURLY, rain: [0, 0, 1.4, null, 0], wind_speed_10m: [4, 0, 6, 7, null] } }) }));
    const w = await openMeteo(fetchImpl as never).at(49, -121, at9);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const { before, at, after } = w!.window!;
    expect([before!.rainMm, at!.rainMm, after!.rainMm]).toEqual([0, 1.4, null]);
    expect([before!.windKph, at!.windKph, after!.windKph]).toEqual([0, 6, 7]);
  });

  it("(T1317 review) asks for the days of the hour before and after: a visit near midnight UTC keeps both sides", async () => {
    const hours = ["2026-08-30T22:00", "2026-08-30T23:00", "2026-08-31T00:00", "2026-08-31T01:00"];
    const body = { hourly: { ...HOURLY, time: hours, temperature_2m: [20, 21, 22, 23], rain: [0, 0, 0, 0],
                             wind_speed_10m: [1, 2, 3, 4], cloud_cover: [1, 2, 3, 4], pressure_msl: [1, 2, 3, 4],
                             relative_humidity_2m: [1, 2, 3, 4], weather_code: [0, 0, 0, 0], wind_direction_10m: [0, 0, 0, 0] } };
    const fetchImpl = vi.fn(async (_url: string) => ({ ok: true, json: async () => body }));
    // 16:40 PDT: its hour after is on the next UTC day
    const w = await openMeteo(fetchImpl as never).at(49, -121, new Date("2026-08-30T23:40:00Z"));
    expect(String(fetchImpl.mock.calls[0]![0])).toContain("&start_date=2026-08-30&end_date=2026-08-31&");
    // the whole hour nearest the visit and either side
    expect([w!.window!.before!.at, w!.window!.at!.at, w!.window!.after!.at])
      .toEqual(["2026-08-30T23:00", "2026-08-31T00:00", "2026-08-31T01:00"]);
    // 17:20 PDT: its hour before is on the previous UTC day
    await openMeteo(fetchImpl as never).at(49, -121, new Date("2026-08-31T00:20:00Z"));
    expect(String(fetchImpl.mock.calls[1]![0])).toContain("&start_date=2026-08-30&end_date=2026-08-31&");
  });

  it("(T1701) every minute of a day asks for the days of all three hours its window holds", async () => {
    const urls: string[] = [];
    const src = openMeteo((async (u: string) => { urls.push(u); return { ok: false }; }) as never);
    const from = Date.parse("2026-08-30T00:00:00Z");
    for (let m = 0; m < 1440; m++) await src.at(49, -121, new Date(from + m * 60_000));
    const day = (t: number) => new Date(t).toISOString().slice(0, 10);
    const missed = urls.flatMap((u, m) => {
      const q = new URL(u).searchParams, [hb, , hn] = windowHours(from + m * 60_000);
      return q.get("start_date") === day(hb) && q.get("end_date") === day(hn) ? [] : [m];
    });
    expect(missed).toEqual([]);
    expect(new URL(urls[22 * 60 + 45]!).searchParams.get("end_date")).toBe("2026-08-31");      // 15:45 in B.C.: the hour after is 17:00
  });

  it("(T1317 review) a visit saved at the water keeps no forecast as a reading: an hour not yet over is empty", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-30T09:10:00Z"));
    try {
      const fetchImpl = vi.fn(async () => ({ ok: true, json: async () => ({ hourly: HOURLY,
        current: { time: "2026-08-30T09:10", temperature_2m: 13 } }) }));
      const w = await openMeteo(fetchImpl as never).at(49, -121, new Date("2026-08-30T09:10:00Z"));
      expect([w!.window!.before?.at, w!.window!.at?.at, w!.window!.after]).toEqual(["2026-08-30T08:00", "2026-08-30T09:00", null]);
      expect(w!.tempC).toBe(13);                                     // the live instant is still the live reading
    } finally {
      vi.useRealTimers();
    }
  });

  it("takes the hour that was asked for, not the first hour of the day", async () => {
    // The bug this guards: `findIndex` returning -1 and being clamped to 0, which reports
    // midnight's sky for an afternoon visit.
    const w = await archive({ hourly: HOURLY }).at(49, -121, at9);
    expect(w!.tempC).toBe(14);
    expect(w!.at).toBe("2026-08-30T09:00");
  });

  it("refuses to answer at all when the day came back without that hour", async () => {
    const w = await archive({ hourly: { ...HOURLY, time: ["2026-08-30T02:00"] } })
      .at(49, -121, at9);
    expect(w).toBeNull();
  });

  it("leaves an edge of the window null rather than repeating its neighbour", async () => {
    const w = await archive({ hourly: HOURLY }).at(49, -121,
      new Date("2026-08-30T07:00:00Z"));
    expect(w!.window!.before).toBeNull();   // nothing before the first hour returned
    expect(w!.window!.at!.cloudPct).toBe(20);
    expect(w!.window!.after!.cloudPct).toBe(35);
  });

  it("marks an archive answer as backfilled", async () => {
    const w = await archive({ hourly: HOURLY }).at(49, -121, at9);
    expect(w!.backfilled).toBe(true);
  });
});

describe("openMeteo: the week before a visit, DAILY (S1)", () => {
  const WEEK = ["2026-08-23", "2026-08-24", "2026-08-25", "2026-08-26", "2026-08-27", "2026-08-28", "2026-08-29"];
  const DAILY = {
    time: WEEK.filter((d) => d !== "2026-08-26"),
    temperature_2m_max: [16, 17, 18, 20, 21, null],
    temperature_2m_min: [8, 9, 9, 10, 11, 12],
    rain_sum: [0, 4.2, 0, 0, 12, 3],
    wind_speed_10m_max: [10, 22, 15, 9, 31, 18],
    weather_code: [1, 61, 3, 0, 63, 80],
    // (T1317 B) the day's mean cloud and pressure: 0 is a clear day (a reading), null a value not sent
    cloud_cover_mean: [40, 100, 0, 15, null, 70],
    pressure_msl_mean: [1015.2, 1008, 1012.4, 1019, 1004.1, null],
  };
  const fields = (rain: string) => `&daily=temperature_2m_max,temperature_2m_min,${rain},wind_speed_10m_max,weather_code,cloud_cover_mean,pressure_msl_mean`;
  // (T2036) the archive's rain holds its showers; the forecast sends them apart
  const ARCHIVED = fields("rain_sum"), RECENT = fields("rain_sum,showers_sum");

  it("asks the ARCHIVE for a week long past, for exactly those days, in the place's own time", async () => {
    const fetchImpl = ok({ daily: DAILY });
    await openMeteo(fetchImpl as never).days!(49.1, -121.9, WEEK);
    expect(String(fetchImpl.mock.calls[0]![0])).toBe(
      "https://archive-api.open-meteo.com/v1/archive?latitude=49.10&longitude=-121.90" +
      "&start_date=2026-08-23&end_date=2026-08-29" + ARCHIVED + "&timezone=auto");
  });

  it("asks the FORECAST with past_days for a recent week, which the archive does not have yet", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 7, 31, 12));
    try {
      const fetchImpl = ok({ daily: DAILY });
      await openMeteo(fetchImpl as never).days!(49.1, -121.9, WEEK);
      expect(String(fetchImpl.mock.calls[0]![0])).toBe(
        "https://api.open-meteo.com/v1/forecast?latitude=49.10&longitude=-121.90" + RECENT +
        "&timezone=auto&past_days=8&forecast_days=1");
    } finally {
      vi.useRealTimers();
    }
  });

  it("reads each day it was given and leaves the missing one out, and a null value null", async () => {
    const got = await openMeteo(ok({ daily: DAILY }) as never).days!(49.1, -121.9, WEEK);
    expect(got).toEqual([
      { date: "2026-08-23", maxC: 16, minC: 8, precipMm: 0, windMaxKph: 10, code: 1, cloudPct: 40, pressureHpa: 1015.2 },
      { date: "2026-08-24", maxC: 17, minC: 9, precipMm: 4.2, windMaxKph: 22, code: 61, cloudPct: 100, pressureHpa: 1008 },
      { date: "2026-08-25", maxC: 18, minC: 9, precipMm: 0, windMaxKph: 15, code: 3, cloudPct: 0, pressureHpa: 1012.4 },
      { date: "2026-08-27", maxC: 20, minC: 10, precipMm: 0, windMaxKph: 9, code: 0, cloudPct: 15, pressureHpa: 1019 },
      { date: "2026-08-28", maxC: 21, minC: 11, precipMm: 12, windMaxKph: 31, code: 63, cloudPct: null, pressureHpa: 1004.1 },
      { date: "2026-08-29", maxC: null, minC: 12, precipMm: 3, windMaxKph: 18, code: 80, cloudPct: 70, pressureHpa: null },
    ]);
  });

  /**
   * Owner bug 2026-10-22. The archive answers a week its data has not reached yet with the days present and every value
   * null (it lags real time by days). Those days must come from the forecast endpoint's `past_days`, which carries the
   * recent past, not be frozen empty.
   */
  describe("a week the archive has not caught up with", () => {
    const empty = { ...DAILY, time: WEEK,
      temperature_2m_max: [16, 17, 18, 19, 20, null, null], temperature_2m_min: [8, 9, 9, 10, 11, null, null],
      rain_sum: [0, 4.2, 0, 0, 12, null, null], wind_speed_10m_max: [10, 22, 15, 9, 31, null, null],
      weather_code: [1, 61, 3, 0, 63, null, null],
      cloud_cover_mean: [40, 100, 0, 15, 90, null, null], pressure_msl_mean: [1015, 1008, 1012, 1019, 1004, null, null] };
    const recent = { time: ["2026-08-28", "2026-08-29", "2026-08-30"], temperature_2m_max: [23, 24, 25],
      temperature_2m_min: [12, 13, 14], rain_sum: [0, 1.5, 0], wind_speed_10m_max: [8, 12, 9],
      weather_code: [1, 61, 0] };
    const twoAnswers = () => vi.fn(async (url: string) => ({
      ok: true, json: async () => ({ daily: url.includes("archive-api") ? empty : recent }) }));

    it("fills the days the archive left empty from the forecast's past days, and keeps the archive's own", async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 8, 6, 12));                 // 6 September: the week ended 8 days ago
      try {
        const fetchImpl = twoAnswers();
        const got = await openMeteo(fetchImpl as never).days!(49.1, -121.9, WEEK);
        expect(fetchImpl.mock.calls.map((c) => String(c[0]))).toEqual([
          "https://archive-api.open-meteo.com/v1/archive?latitude=49.10&longitude=-121.90" +
          "&start_date=2026-08-23&end_date=2026-08-29" + ARCHIVED + "&timezone=auto",
          "https://api.open-meteo.com/v1/forecast?latitude=49.10&longitude=-121.90" + RECENT +
          "&timezone=auto&past_days=14&forecast_days=1"]);
        expect(got!.map((d) => d.maxC)).toEqual([16, 17, 18, 19, 20, 23, 24]);
        expect(got![6]).toEqual({ date: "2026-08-29", maxC: 24, minC: 13, precipMm: 1.5, windMaxKph: 12, code: 61,
                                  cloudPct: null, pressureHpa: null });
      } finally {
        vi.useRealTimers();
      }
    });

    it("(T1317 B) a day the archive has only the mean cloud and pressure for is the archive's: not asked again", async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 8, 6, 12));
      try {
        const onlyMeans = { ...empty, temperature_2m_max: [16, 17, 18, 19, 20, null, 30],
          cloud_cover_mean: [40, 100, 0, 15, 90, 55, 60], pressure_msl_mean: [1015, 1008, 1012, 1019, 1004, 1011, 1010] };
        const fetchImpl = vi.fn(async (url: string) => ({
          ok: true, json: async () => ({ daily: url.includes("archive-api") ? onlyMeans : recent }) }));
        const got = await openMeteo(fetchImpl as never).days!(49.1, -121.9, WEEK);
        expect(got![5]).toMatchObject({ date: "2026-08-28", maxC: null, cloudPct: 55, pressureHpa: 1011 });
      } finally {
        vi.useRealTimers();
      }
    });

    it("past the forecast's reach (92 days), keeps what the archive had and asks nothing more", async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2027, 0, 6, 12));
      try {
        const fetchImpl = twoAnswers();
        const got = await openMeteo(fetchImpl as never).days!(49.1, -121.9, WEEK);
        expect(fetchImpl).toHaveBeenCalledTimes(1);
        expect(got!.map((d) => d.maxC)).toEqual([16, 17, 18, 19, 20, null, null]);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  it("is null offline, on a bad response, or with no daily series — never a plausible week", async () => {
    expect(await openMeteo(vi.fn(async () => { throw new Error("offline"); }) as never).days!(49, -122, WEEK))
      .toBeNull();
    expect(await openMeteo(vi.fn(async () => ({ ok: false })) as never).days!(49, -122, WEEK)).toBeNull();
    expect(await openMeteo(ok({ hourly: {} }) as never).days!(49, -122, WEEK)).toBeNull();
  });
});

describe("(T2036, owner 2026-12-26: \"Only rain counts as rain.\")", () => {
  const cold = { time: ["2026-12-28T16:00", "2026-12-28T17:00", "2026-12-28T18:00"], temperature_2m: [-5, -5, 1], precipitation: [1.2, 1.2, 2.5],
                 rain: [0, 0, 1.1], showers: [0, 0, 0.7], snowfall: [0.8, 0.8, 0.5] };
  const asked = (f: { mock: { calls: unknown[][] } }, what: string) => new URL(String(f.mock.calls[0]![0])).searchParams.get(what)!.split(",");
  const at = async (now: string, visit = "2026-12-28T17:00:00Z") => {
    vi.useFakeTimers({ now: Date.parse(now) });
    try { const f = ok({ hourly: cold }); return { f, w: (await openMeteo(f as never).at(50, -121, new Date(visit)))! }; }
    finally { vi.useRealTimers(); }
  };
  it("an hour of snow is no rain; an hour of rain, showers and snow is its rain and showers", async () => {
    const { f, w } = await at("2026-12-28T20:00:00Z");
    expect([w.rain3h, w.window!.before!.rainMm, w.window!.at!.rainMm, w.window!.after!.rainMm]).toEqual([0, 0, 0, 1.8]);
    expect(asked(f, "hourly").filter((k) => /precip|rain|showers|snow/.test(k))).toEqual(["rain", "showers"]);
  });
  it("the archive, whose rain holds its showers, is asked for rain alone", async () => {
    expect(asked((await at("2027-01-20T20:00:00Z")).f, "hourly").filter((k) => /precip|rain|showers|snow/.test(k))).toEqual(["rain"]);
  });
  it("the week before and the coming days: rain and showers, never the snow; no rain sent is not known", async () => {
    const days = { time: ["2026-12-26", "2026-12-27", "2026-12-28"], precipitation_sum: [28.8, 9, 4], rain_sum: [0, 5.1, null], showers_sum: [0, 0.2, 1] };
    vi.useFakeTimers({ now: Date.parse("2026-12-28T20:00:00Z") });
    try {
      expect((await openMeteo(ok({ daily: days }) as never).days!(50, -121, days.time))!.map((d) => d.precipMm)).toEqual([0, 5.3, null]);
      expect((await openMeteo(ok({ daily: days, hourly: { time: [] } }) as never).ahead!(50, -121))!.days.map((d) => d.precipMm)).toEqual([0, 5.3, null]);
    } finally { vi.useRealTimers(); }
  });
  it("(\"The box and the table say the same\") a visit at 8:45 takes the hour nearest it, 9:00, as the table does", async () => {
    const body = { hourly: { time: ["2026-08-30T14:00", "2026-08-30T15:00", "2026-08-30T16:00", "2026-08-30T17:00"], temperature_2m: [24, 26, 28, 30],
                             weather_code: [0, 1, 2, 3] } };
    const w = (await openMeteo(ok(body) as never).at(49, -122, new Date("2026-08-30T15:45:00Z")))!;
    expect([w.tempC, w.code, w.at, w.window!.at!.tempC]).toEqual([28, 2, "2026-08-30T16:00", 28]);
  });
});

describe("(T371, owner 2026-11-04) a spot's exact point never leaves the device for weather", () => {
  it("every request asks about the point rounded to 0.01° (~1 km)", async () => {
    const urls: string[] = [];
    const fake = (async (u: string) => { urls.push(u); return { ok: false } as Response; }) as unknown as typeof fetch;
    const om = openMeteo(fake);
    await om.ahead!(49.123456, -121.987654);
    await om.at(49.123456, -121.987654, new Date(Date.UTC(2020, 5, 1)));
    await om.days!(49.123456, -121.987654, ["2020-05-25", "2020-05-31"]);
    await om.days!(49.123456, -121.987654, [localDate(Date.now() - 3 * 86_400_000), localDate(Date.now() - 86_400_000)]);
    expect(urls.length).toBeGreaterThanOrEqual(3);
    for (const u of urls) expect(u).toContain("latitude=49.12&longitude=-121.99");
    expect(urls.some((u) => /49\.1234|121\.9876/.test(u))).toBe(false);
  });
});

/** The bug hunt's F1: the archive answers an hour it has not reached with the hour present and every value null. */
describe("(T2086) an answer with no values is not weather", () => {
  const VISIT = Date.parse("2026-12-26T18:00:00Z"), DAY = 86_400_000, HOUR = 3_600_000;
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  type Has = number | null | ((hour: number) => number | null);
  const hourly = (has: Has) => {
    const hours = Array.from({ length: 24 }, (_, i) => i), v = hours.map((h) => (typeof has === "function" ? has(h) : has));
    return { time: hours.map((h) => `2026-12-26T${String(h).padStart(2, "0")}:00`), temperature_2m: v, relative_humidity_2m: v, rain: v,
             weather_code: v, wind_speed_10m: v, wind_direction_10m: v, pressure_msl: v, cloud_cover: v };
  };
  /** The two endpoints, `days` after the visit: what each holds, or "down". Only the visit's own hour is asked about (no `days`). */
  const service = (days: number, has: { archive: Has | "down"; forecast: Has | "down" }) => {
    vi.setSystemTime(VISIT + days * DAY);
    const asked: string[] = [];
    const src = openMeteo((async (u: string) => {
      const which = u.includes("archive-api") ? "archive" : "forecast";
      asked.push(which);
      const h = has[which];
      return h === "down" ? { ok: false } : { ok: true, json: async () => ({ hourly: hourly(h) }) };
    }) as never);
    return { asked, src: { at: src.at } };
  };
  const at = (s: ReturnType<typeof service>) => s.src.at(49.1, -121.9, new Date(VISIT));
  const NONE = { at: "2026-12-26T18:00", tempC: null, cloudPct: null, pressureHpa: null, humidityPct: null, rainMm: null, windKph: null };
  /** What 1.0.0 stored for such an answer, word for word. */
  const EMPTY = { tempC: null, windKph: null, windDir: null, rain3h: null, pressureHpa: null, code: null, at: "2026-12-26T18:00",
                  window: { before: NONE, at: NONE, after: NONE }, backfilled: true };
  const week = { weather: [], station: null, gauge: null };
  const visit = (over: Partial<Spot> = {}) => spot({ visitedAt: VISIT, createdAt: VISIT + 2 * DAY, leadUp: week, ...over });

  it("a visit of two days ago is asked of the forecast service, once", async () => {
    const s = service(2, { archive: null, forecast: 7 });
    expect([(await at(s))?.tempC, s.asked]).toEqual([7, ["forecast"]]);
  });

  it("an older visit the archive has not reached takes the forecast service's hour; one it has is asked once", async () => {
    const late = service(6, { archive: null, forecast: 7 }), there = service(6, { archive: 5, forecast: 7 });
    expect([(await at(late))?.tempC, late.asked]).toEqual([7, ["archive", "forecast"]]);
    expect([(await at(there))?.tempC, there.asked]).toEqual([5, ["archive"]]);
  });

  it("the archive ends at the visit's hour: its own values stay, only the hour after comes from the forecast service", async () => {
    const got = await at(service(6, { archive: (h) => (h <= 18 ? 5 : null), forecast: 7 }));
    expect([got!.tempC, got!.window!.before!.tempC, got!.window!.at!.tempC, got!.window!.after!.tempC]).toEqual([5, 5, 5, 7]);
  });

  it("neither has it: not recorded, still asked for, and filled when it comes", async () => {
    const v = visit();
    const a = await refreshSpot(v, service(2, { archive: null, forecast: null }).src);
    expect([a, a.weather, needsRefresh(a)]).toEqual([v, null, true]);
    const b = await refreshSpot(a, service(10, { archive: 6, forecast: null }).src);
    expect([b.weather?.tempC, needsRefresh(b), spotWantsRefresh(b)]).toEqual([6, false, false]);
  });

  it("a visit 1.0.0 saved with an empty answer is asked for again, on its spot too, and then is not", async () => {
    const saved = spotOf(JSON.parse(JSON.stringify(visit({ weather: EMPTY }))) as Spot);
    const s = service(10, { archive: 6, forecast: 7 });
    expect([needsRefresh(saved), refreshReason(saved)]).toEqual([true, refreshReason(visit())]);
    const got = await refreshSpot(saved, s.src);
    expect([visitSpot(got, null).weather?.tempC, needsRefresh(got), spotWantsRefresh(got), s.asked]).toEqual([6, false, false, ["archive"]]);
  });

  it("a failed ask leaves the empty record and settles nothing, however old the visit is", async () => {
    const v = visit({ weather: EMPTY });
    const s = service(200, { archive: "down", forecast: "down" });
    expect([await refreshSpot(v, s.src), needsRefresh(v), s.asked]).toEqual([v, true, ["archive"]]);
  });

  it("the asking ends: long after the archive should have the day, its empty answer is settled and never asked again", async () => {
    const s = service(100, { archive: null, forecast: 7 });
    const got = await refreshSpot(visit({ weather: EMPTY }), s.src);
    expect([got.weather?.none, got.weather?.tempC, needsRefresh(got), spotWantsRefresh(got), s.asked])
      .toEqual([true, null, false, false, ["archive"]]);
    expect([await refreshSpot(got, s.src), s.asked.length]).toEqual([got, 1]);
  });

  it("a value that is there is never overwritten: only the empty hour of a partly filled visit is filled", async () => {
    const has = { ...NONE, tempC: 3, cloudPct: 0 };
    const v = visit({ weather: { ...EMPTY, tempC: 3, window: { before: has, at: has, after: NONE } } });
    const s = service(10, { archive: 6, forecast: 7 });
    expect([needsRefresh(v), spotWantsRefresh(v), windowFillable(v, VISIT + 93 * DAY)]).toEqual([false, true, false]);
    const got = await refreshSpot(v, s.src);
    expect([got.weather!.tempC, got.weather!.window!.before, got.weather!.window!.at, got.weather!.window!.after!.tempC, spotWantsRefresh(got)])
      .toEqual([3, has, has, 6, false]);
    // and the other way round: the visit's own hour empty, the hour before kept
    const w = await refreshSpot(visit({ weather: { ...EMPTY, window: { before: has, at: NONE, after: NONE } } }), s.src);
    expect([w.weather!.tempC, w.weather!.window!.before, w.weather!.window!.after!.tempC]).toEqual([6, has, 6]);
  });

  it("one refresh asks once for one visit, also when the answer is empty", async () => {
    const s = service(3, { archive: null, forecast: null });
    await refreshSpot(visit({ weather: EMPTY }), s.src);
    expect(s.asked).toEqual(["forecast"]);
  });

  it("the hour after a visit saved at the water stays open on an empty answer", async () => {
    const has = { ...NONE, tempC: 3 };
    const v = visit({ createdAt: VISIT, weather: { ...EMPTY, tempC: 3, window: { before: has, at: has, after: null } } });
    const s = service(0, { archive: null, forecast: null });
    vi.setSystemTime(VISIT + 2 * HOUR);
    expect(await refreshSpot(v, s.src)).toBe(v);
    expect([windowFillable(v), s.asked]).toEqual([true, ["forecast"]]);
  });
});
