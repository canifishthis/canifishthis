/**
 * The HTTP gauge feed.
 *
 * Every test here is really "what happens when the network is not there", because for this
 * app that is the ordinary case rather than the exception. A rejected promise on a river
 * bank turns into an error screen where "we could not check" is the truth.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { changeKind, changeRatio, codedChange, GAUGE_FEED_FORMAT } from "@app/core";
import { ageIndex, httpFeed, lastReportAt } from "./http";
import { answerFrom, panelStanding } from "../panel";
import { basinStandings } from "../standing";
import { draftSeriesOf, seriesOf } from "../sql/shared";
import type { StationId } from "../index";

const S = "08MH001" as StationId;

/** (T557) every file the publisher writes names its format first; a test file that names none is given it here */
const tagged = (v: unknown) =>
  v && typeof v === "object" && !Array.isArray(v) && !("format" in v) ? { format: GAUGE_FEED_FORMAT, ...v } : v;

const server = (files: Record<string, unknown>, spy?: (u: string) => void) =>
  (async (url: string) => {
    spy?.(url);
    const key = url.split("/").pop()!;
    return key in files
      ? { ok: true, json: async () => tagged(files[key]) }
      : { ok: false, status: 404, json: async () => ({}) };
  }) as unknown as typeof fetch;

const STATION = {
  fetchedAt: "2026-09-01T12:00:00Z", station: "08MH001",
  now: { discharge: 15.7, level: 1.487, at: "2026-09-01T11:30:00Z", percentile: 0.038 },
  recent: [["2026-09-01T10:00:00Z", 1.48, 15.9],
           ["2026-09-01T11:00:00Z", 1.49, 15.7]],
};
const INDEX = {
  fetchedAt: "2026-09-01T12:00:00Z",
  stations: { "08MH001": { percentile: 0.038, observedAt: "2026-09-01T11:30:00Z",
                           forecast: [0.04, 0.05, 0.07] } },
};

// (T1205) a reading is current by the clock: these fixtures are of 2026-09-01T12:00:00Z, so the clock is too
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(Date.parse("2026-09-01T12:00:00Z")); });
afterEach(() => { vi.useRealTimers(); });

describe("httpFeed", () => {
  it("reads a reading addressed by station id alone", async () => {
    const f = httpFeed("http://x/feeds/gauge", server({ "08MH001.json": STATION }));
    const got = await f.now(S);
    expect(got!.value.discharge).toBe(15.7);
    expect(got!.value.percentile).toBe(0.038);
  });

  it("carries the declared quantity on the reading, and the series follows it — never the value present (T106)",
     async () => {
    // 08ME030 as the feed published it 2026-10-22: both quantities, the percentile about the level.
    const both = { ...STATION, station: "08ME030",
                   now: { discharge: 5.46, level: 4.162, at: "2026-10-22T18:40:00-08:00", percentile: 0.432,
                          parameter: "level" } };
    const f = httpFeed("http://x/feeds/gauge", server({ "08MH001.json": both }));
    expect((await f.now(S))!.value).toEqual({ discharge: 5.46, level: 4.162, at: "2026-10-22T18:40:00-08:00",
                                              percentile: 0.432, standing: "normal", parameter: "level" });
    expect((await f.observations(S))!.parameter).toBe("level");
    // A file from before the publisher declared one: null on the reading; the series reads core's default
    // (discharge) even where only a level was present — not a guess from which value is there.
    const old = { ...STATION, now: { discharge: null, level: 1.487, at: "2026-09-01T11:30:00Z", percentile: null } };
    const g = httpFeed("http://x/feeds/gauge", server({ "08MH001.json": old }));
    expect((await g.now(S))!.value.parameter).toBeNull();
    expect((await g.observations(S))!.parameter).toBe("discharge");
  });

  it("asks for exactly {base}/{station}.json — no query string, so an edge can cache it",
     async () => {
    const seen: string[] = [];
    const f = httpFeed("http://x/feeds/gauge", server({ "08MH001.json": STATION },
                                                      (u) => seen.push(u)));
    await f.now(S);
    // The index comes first — it says whether there is a file to ask for. Both URLs are
    // plain paths: no query string, so an edge can cache either.
    expect(seen).toEqual(["http://x/feeds/gauge/index.json",
                          "http://x/feeds/gauge/08MH001.json"]);
  });

  it("(the sync icon) refresh forgets the cache: the next index ask goes to the network again", async () => {
    const seen: string[] = [];
    const f = httpFeed("http://x/feeds/gauge", server({ "index.json": INDEX }, (u) => seen.push(u)));
    await f.index();
    await f.index();                 // cached: no second request
    f.refresh!();
    await f.index();
    expect(seen).toEqual(["http://x/feeds/gauge/index.json", "http://x/feeds/gauge/index.json"]);
  });

  it("(T1762) an index read while the phone's clock was ahead is asked for again once the clock is put right", async () => {
    const seen: string[] = [];
    const f = httpFeed("http://x/feeds/gauge", server({ "index.json": INDEX }, (u) => seen.push(u)));
    const right = Date.now(), clock = vi.spyOn(Date, "now").mockReturnValue(right + 26 * 3_600_000);
    try {
      await f.index();
      clock.mockReturnValue(right);
      await f.index();
      await f.index();               // and then held as usual
      expect(seen).toHaveLength(2);
    } finally { clock.mockRestore(); }
  });

  it("does not ask for a station the index does not list", async () => {
    /*
     * The bundle and the feed are built separately, so the bundle can name a station the
     * publisher never wrote — retired between builds, or short of the record threshold.
     * Every view of such a water fired a request that could only 404.
     */
    const seen: string[] = [];
    const f = httpFeed("http://x", server({ "index.json": INDEX }, (u) => seen.push(u)));
    await expect(f.now("08PA001" as StationId)).resolves.toBeNull();
    expect(seen).toEqual(["http://x/index.json"]);
  });

  it("still asks when the index itself could not be loaded", async () => {
    // A failed index must not read as "no station has data" — that turns one bad request
    // into a total outage.
    const seen: string[] = [];
    const f = httpFeed("http://x", server({ "08MH001.json": STATION }, (u) => seen.push(u)));
    expect((await f.now(S))!.value.discharge).toBe(15.7);
    expect(seen).toContain("http://x/08MH001.json");
  });

  it("returns null offline rather than throwing", async () => {
    const dead = (async () => { throw new Error("offline"); }) as unknown as typeof fetch;
    const f = httpFeed("http://x", dead);
    await expect(f.now(S)).resolves.toBeNull();
    await expect(f.live()).resolves.toBeNull();
    await expect(f.observations(S)).resolves.toBeNull();
  });

  it("treats a 404 as 'not transmitting', not as an error", async () => {
    const f = httpFeed("http://x", server({}));
    expect(await f.now(S)).toBeNull();
  });

  it("(T1769) which stations may report: the listed ones, quiet or not, and those with a reading; no list is not known", async () => {
    const of = (idx: object) => httpFeed("http://x", server({ "index.json": { fetchedAt: "2026-09-01T12:00:00Z", ...idx } })).realtime();
    expect(await of({ stations: { A: {} }, listed: ["A", "QUIET"] })).toEqual(new Set(["A", "QUIET"]));
    expect(await of({ stations: { B: {} }, listed: ["A"] })).toEqual(new Set(["A", "B"]));
    expect(await of({ stations: { A: {} } })).toBeNull();
    expect(await httpFeed("http://x", server({})).realtime()).toBeNull();
  });

  it("distinguishes 'could not check' from 'nobody is reporting'", async () => {
    // The whole reason `live` is nullable. An offline reader must not be told the
    // province's gauges have all shut down.
    const dead = (async () => { throw new Error("offline"); }) as unknown as typeof fetch;
    expect(await httpFeed("http://x", dead).live()).toBeNull();

    const empty = { fetchedAt: "2026-09-01T12:00:00Z", stations: {} };   // (T557) an index carries its time
    expect(await httpFeed("http://x", server({ "index.json": empty })).live())
      .toEqual(new Set());
  });

  it("says which stations are transmitting by their presence in the index", async () => {
    const f = httpFeed("http://x", server({ "index.json": INDEX }));
    const live = await f.live();
    expect(live!.has("08MH001")).toBe(true);
    expect(live!.has("08MH999")).toBe(false);
  });

  it("does not open three connections when three components ask at once", async () => {
    // One request PER URL, not per caller: three askers produce the index and the station
    // file once each, and the third asker adds nothing.
    let calls = 0;
    const f = httpFeed("http://x", server({ "08MH001.json": STATION }, () => { calls++; }));
    await Promise.all([f.now(S), f.now(S), f.now(S)]);
    expect(calls).toBe(2);
  });

  it("hands back both quantities and lets the caller pick", async () => {
    // The feed does NOT choose. 237 BC stations measure stage and never discharge, and a
    // feed that picked one would decide for them — so it publishes what it has, says which
    // one the station leads with, and the source joins it to the matching envelope.
    const f = httpFeed("http://x", server({ "08MH001.json": STATION }));
    const obs = (await f.observations(S))!;
    expect(obs.discharge.length).toBe(obs.level.length);
    expect(obs.at.length).toBe(obs.discharge.length);
    expect(["discharge", "level"]).toContain(obs.parameter);
  });

  it("carries the station's change (T144) from the file to the series, as the publisher wrote it", async () => {
    const change = { models: ["CLEVER", "COFFEE"], lowWater: false,
                     reach: { CLEVER: "2026-09-11", COFFEE: "2026-09-06" },
                     dir: "rise", base: 1, peak: { day: "2026-09-03", ratio: 6, value: 6, back: "2026-09-04" },
                     trough: { day: "2026-09-01", ratio: 1, value: 1, back: null },
                     days: [["2026-09-01", 1, 1], ["2026-09-03", 6, 6]] };
    const f = httpFeed("http://x", server({ "08MH001.json": { ...STATION, change } }));
    const obs = (await f.observations(S))!;
    expect(obs.change).toEqual(change);
    expect(seriesOf([], obs, "72h", "discharge")!.value.change).toEqual(change);
    // an older file carries none: null, never a guess
    const old = (await httpFeed("http://x", server({ "08MH001.json": STATION })).observations(S))!;
    expect([old.change, seriesOf([], old, "72h", "discharge")!.value.change]).toEqual([null, null]);
  });

  it("(T256) a draft series: the observations with no envelope — a year chart too, which seriesOf refuses with none", async () => {
    const obs = (await httpFeed("http://x", server({ "08MH001.json": STATION })).observations(S))!;
    expect(seriesOf([], obs, "year", "discharge")).toBeNull();
    const year = draftSeriesOf(obs, "year", "discharge")!.value;
    expect([year.step, year.band.every((b) => b === null)]).toEqual(["1d", true]);
    const h72 = draftSeriesOf(obs, "72h")!.value;
    expect([h72.parameter, h72.values]).toEqual([obs.parameter, obs.parameter === "level" ? obs.level : obs.discharge]);
    expect(draftSeriesOf(null, "72h")).toBeNull();
  });

  it("reports no reading when the station answered with no numbers", async () => {
    const blank = { ...STATION, now: { discharge: null, level: null, at: null,
                                       percentile: null } };
    const f = httpFeed("http://x", server({ "08MH001.json": blank }));
    expect(await f.now(S)).toBeNull();
  });

  it("takes the standing word from core rather than restating the thresholds", async () => {
    const f = httpFeed("http://x", server({ "08MH001.json": STATION }));
    // 0.038 is below the 0.10 floor -> "much-below" by @app/core's own definition.
    expect((await f.now(S))!.value.standing).toBe("much-below");
  });
});

describe("record length and HYDAT provenance", () => {
  it("carries which HYDAT release the percentiles were measured against", async () => {
    // A percentile with no stated source claims more authority than it has.
    const idx = { ...INDEX, hydat: { release: "20260717", latest: "20260717",
                                     stale: false } };
    const f = httpFeed("http://x", server({ "index.json": idx }));
    expect((await f.index())!.hydat!.release).toBe("20260717");
  });

  it("carries the publisher's maintenance notices whole (owner 2026-10-22 late)", async () => {
    const notice = { kind: "hydat", since: "2026-10-22T21:00:00Z", current: "20260717", latest: "20261020",
                     action: "scripts/update-hydat.sh" };
    const idx = { ...INDEX, hydat: { release: "20260717", latest: "20261020", stale: true }, maintenance: [notice] };
    const f = httpFeed("http://x", server({ "index.json": idx }));
    expect((await f.index())!.maintenance).toEqual([notice]);
    // an index from before notices: absent, never an empty list (that would claim "checked, nothing due")
    const old = httpFeed("http://x", server({ "index.json": INDEX }));
    expect((await old.index())!.maintenance).toBeUndefined();
  });

  it("surfaces a stale envelope rather than hiding it", async () => {
    const idx = { ...INDEX, hydat: { release: "20250101", latest: "20260717",
                                     stale: true } };
    const f = httpFeed("http://x", server({ "index.json": idx }));
    expect((await f.index())!.hydat!.stale).toBe(true);
  });
});

describe("feed freshness (P02): no fabricated fetchedAt", () => {
  const withStamp = (fetchedAt: unknown) => {
    const file: Record<string, unknown> = { ...STATION };
    if (fetchedAt === undefined) delete file.fetchedAt; else file.fetchedAt = fetchedAt;
    return httpFeed("http://x/feeds/gauge", server({ "08MH001.json": file }));
  };
  it("a station file without fetchedAt has an UNKNOWN age, never now", async () => {
    const f = withStamp(undefined);
    expect((await f.now(S))!.fetchedAt).toBeNull();
    expect((await f.observations(S))!.fetchedAt).toBeNull();
  });
  it("a malformed fetchedAt is unknown too", async () => {
    expect((await withStamp("garbage").now(S))!.fetchedAt).toBeNull();
  });
  it("a well-formed fetchedAt is that instant", async () => {
    expect((await withStamp("2026-09-01T12:00:00Z").now(S))!.fetchedAt).toBe(Date.parse("2026-09-01T12:00:00Z"));
  });
});

describe("when a quiet gauge last reported (owner 2026-10-21)", () => {
  it("is the file's own reading time, then its last recent row with a value, then its last daily mean's day", () => {
    expect(lastReportAt({ now: { at: "2026-09-25T21:35:00-08:00" },
                          recent: [["2026-09-25T21:30:00-08:00", 3.9, null]] }))
      .toBe("2026-09-25T21:35:00-08:00");
    expect(lastReportAt({ now: { at: null },
                          recent: [["2026-09-25T21:00:00-08:00", 3.9, null],
                                   ["2026-09-25T21:30:00-08:00", null, null]] }))
      .toBe("2026-09-25T21:00:00-08:00");
    expect(lastReportAt({ now: null, recent: [], daily: [["2026-09-24", 1, null], ["2026-09-25", null, null]] }))
      .toBe("2026-09-24");
    expect(lastReportAt({})).toBeNull();
    expect(lastReportAt(null)).toBeNull();
  });

  it("reads the station's file even when the index has dropped it — a dropped station is the quiet one", async () => {
    const f = httpFeed("http://x/feeds/gauge", server({
      "index.json": { fetchedAt: "2026-10-21T05:00:00Z", stations: {} },
      "08MH001.json": { ...STATION, now: { ...STATION.now, at: "2026-09-25T21:35:00-08:00" } } }));
    expect(await f.now(S)).toBeNull();
    expect(await f.lastReport(S)).toBe("2026-09-25T21:35:00-08:00");
  });

  it("is undefined — not known, never \"nothing\" — when there is no file to ask or the network is not there", async () => {
    // A 404 or an offline blip says nothing about the station's history: the silent line must not hear
    // "has never reported" from it (review 2026-10-22).
    const missing = httpFeed("http://x/feeds/gauge", server({ "index.json": { fetchedAt: "x", stations: {} } }));
    expect(await missing.lastReport(S)).toBeUndefined();
    const offline = httpFeed("http://x/feeds/gauge", (async () => { throw new TypeError("offline"); }) as never);
    expect(await offline.lastReport(S)).toBeUndefined();
  });

  it("is null only when the station's own file was read and holds nothing", async () => {
    const f = httpFeed("http://x/feeds/gauge", server({
      "08MH001.json": { fetchedAt: "x", station: "08MH001",
                        now: { discharge: null, level: null, at: null, percentile: null }, recent: [] } }));
    expect(await f.lastReport(S)).toBeNull();
  });
});

// (T254) a dead line: the feed's request is cut (never hangs), and the last good copy this session read is what it says
describe("httpFeed on a bad line (T254)", () => {
  it("a dead request is cut and tried once more; then the last good copy stands, its own age saying how old", async () => {
    const index = { format: GAUGE_FEED_FORMAT, fetchedAt: "2026-10-29T06:00:00Z", stations: { "08MH001": { percentile: 0.5, observedAt: "2026-10-29T05:00:00Z" } } };
    let up = true, asked = 0;
    const fetchImpl = (async (_url: string, init?: RequestInit) => {
      asked++;
      if (up) return { ok: true, status: 200, json: async () => index } as unknown as Response;
      // the line is dead: no answer until the request is cut
      return new Promise((_, fail) => init?.signal?.addEventListener("abort", () => fail(new Error("aborted"))));
    }) as typeof fetch;
    const f = httpFeed("http://x/feeds/gauge", fetchImpl, { limits: { firstByteMs: 200, stallMs: 200, totalMs: 200 } });
    expect((await f.index())?.fetchedAt).toBe(index.fetchedAt);
    up = false; f.refresh?.();
    const t0 = Date.now();
    const again = await f.index();
    expect(again?.fetchedAt).toBe(index.fetchedAt);          // the last good copy, not "could not check"
    expect(asked).toBe(3);                                    // the first read, then two tries
    expect(Date.now() - t0).toBeLessThan(5_000);
  });
});

describe("(T1685) flow and level each with its own time", () => {
  const NOW = Date.parse("2026-09-01T12:00:00Z"), H = 3_600_000;
  const at = (hours: number) => new Date(NOW - hours * H).toISOString();
  const file = (now: object) => ({ ...STATION, now: { ...STATION.now, at: at(0.5), parameter: "discharge", ...now } });
  const row = (o: object) => ({ fetchedAt: at(0.2), stations: { "08MH001": {
    percentile: 0.4, parameter: "discharge", reports: ["discharge", "level"], discharge: 0.4, level: 0.5, observedAt: at(0.5), ...o } } });

  it("gives the flow its own time where it is older than the reading's", async () => {
    const f = httpFeed("http://x/g", server({ "index.json": row({ dischargeAt: at(3) }), "08MH001.json": file({ dischargeAt: at(3) }) }));
    expect((await f.now(S))!.value).toMatchObject({ discharge: 15.7, dischargeAt: at(3), level: 1.487, at: at(0.5), percentile: 0.4, reports: ["discharge", "level"] });
    expect((await f.now(S))!.value).not.toHaveProperty("levelAt");
  });
  it("drops the flow, and its rank, once its own time is past the line; the level is shown", async () => {
    const f = httpFeed("http://x/g", server({ "index.json": row({ dischargeAt: at(8.1) }), "08MH001.json": file({ dischargeAt: at(8.1) }) }));
    expect((await f.index())!.stations["08MH001"]).toEqual({ percentile: 0.5, parameter: "level", reports: ["level"], level: 0.5, observedAt: at(0.5) });
    const { value } = (await f.now(S))!;
    expect(value).toMatchObject({ discharge: null, level: 1.487, parameter: "level", percentile: 0.5, reports: ["level"] });
    expect(value).not.toHaveProperty("dischargeAt");
  });
  it("drops a flow the publisher has taken off the index, though the station's file still has it", async () => {
    const f = httpFeed("http://x/g", server({ "index.json": row({ discharge: undefined, percentile: null, reports: ["level"] }), "08MH001.json": file({ dischargeAt: at(7) }) }));
    expect((await f.now(S))!.value).toMatchObject({ discharge: null, level: 1.487 });
  });
  it("an old water temperature goes and the reading stays; the same index is judged again as time passes", async () => {
    const f = httpFeed("http://x/g", server({ "index.json": row({ temperatureC: 9.1, temperatureAt: at(7.9), temperatureBand: "cool" }) }));
    expect((await f.index())!.stations["08MH001"]).toMatchObject({ temperatureC: 9.1, percentile: 0.4 });
    vi.setSystemTime(NOW + 0.2 * H);
    const s = (await f.index())!.stations["08MH001"]!;
    expect(s).toMatchObject({ percentile: 0.4, discharge: 0.4, level: 0.5 });
    for (const k of ["temperatureC", "temperatureAt", "temperatureBand"]) expect(s).not.toHaveProperty(k);
  });
});

// (T1689) the days ahead are keyed from the publisher's day: read on another B.C. day they are keyed again from today
describe("the forecast days of an index read on a later day", () => {
  const when = (iso: string) => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(Date.parse(iso)); };
  afterEach(() => { vi.useRealTimers(); });
  const AHEAD = { 1: { discharge: 0.9 }, 2: { discharge: 0.95, move: 1.2 }, 3: { discharge: 0.4 } };
  /** published 10 PM on Dec 21 in B.C.: key "1" is the 22nd */
  const index = (o: object, top: object = {}) => ({ format: GAUGE_FEED_FORMAT, fetchedAt: "2026-12-22T05:00:00Z", ...top, stations: {
    "08MH001": { percentile: 0.5, parameter: "discharge", observedAt: "2026-12-22T04:55:00Z", ahead: AHEAD, ...o } } });
  const read = async (body: object) => (await httpFeed("https://feed.test", (async () => new Response(JSON.stringify(body))) as typeof fetch)
    .index())!.stations["08MH001"]!;
  const DAYS = { from: "2026-12-22", discharge: [0.9, 0.95, 0.4], model: ["CLEVER", "CLEVER", "ELF"] };

  it("the same B.C. day: as published", async () => {
    when("2026-12-22T06:40:00Z");
    expect((await read(index({ aheadDays: DAYS }))).ahead).toEqual(AHEAD);
  });
  it("after B.C. midnight the day that has begun is dropped, and tomorrow is tomorrow", async () => {
    when("2026-12-22T07:30:00Z");
    expect((await read(index({ aheadDays: DAYS }))).ahead).toEqual({ 1: { discharge: 0.95, move: 1.2 }, 2: { discharge: 0.4 } });
  });
  it("a station with no list of dated days goes by when it was read, a carried one by when it was last answered", async () => {
    when("2026-12-22T07:30:00Z");
    expect((await read(index({}))).ahead).toEqual({ 1: { discharge: 0.95, move: 1.2 }, 2: { discharge: 0.4 } });
    expect((await read(index({ stale: true, staleSince: "2026-12-21T05:00:00Z" }))).ahead).toEqual({ 1: { discharge: 0.4 } });
  });
  it("(T1956) the change says which day it compares with once that is not today, and is gone when its day or its last day is past", async () => {
    const rise = { ratio: 3, day: "2026-12-24", dir: "rise", ends: "2026-12-30" }, flat = { ...rise, ratio: 1.05, dir: "steady" };
    const at = async (iso: string, change: object) => { when(iso); return (await read(index({ aheadDays: DAYS, change }))).change; };
    expect([await at("2026-12-22T06:40:00Z", rise), await at("2026-12-23T20:00:00Z", rise), await at("2026-12-24T20:00:00Z", rise)])
      .toEqual([rise, { ...rise, from: "2026-12-21" }, { ...rise, from: "2026-12-21" }]);
    expect([await at("2026-12-25T20:00:00Z", rise), await at("2026-12-25T20:00:00Z", flat), await at("2026-12-31T20:00:00Z", flat)])
      .toEqual([undefined, { ...flat, from: "2026-12-21" }, undefined]);
  });
  it("(T2022) the change does not go another way because the main gauge's day is past and small ones are left", async () => {
    const m = (station: string, areaKm2: number) => ({ station, role: "up", areaKm2, years: { discharge: 40, level: 40 }, regulated: false, sameRiver: true });
    const panel = { areaKm2: 100, members: [m("MAIN", 100), m("SMALL", 60)] } as never;
    const c = (ratio: number, day: string, ends = "2026-12-30") => ({ ratio, discharge: codedChange(ratio), day, dir: changeKind(ratio), ends });
    const say = async (iso: string, small: number, mainEnds?: string) => {
      when(iso);
      const one = index({ aheadDays: DAYS, change: c(0.3, "2026-12-24", mainEnds) }), row = one.stations["08MH001"]!;
      const idx = ageIndex({ ...one, stations: { MAIN: row, SMALL: { ...row, change: c(small, "2026-12-28") } } } as never, Date.now());
      const a = answerFrom(panel, idx, "discharge", "change").answer;
      expect(panelStanding(panel, idx!, "discharge", "change")).toBe(a.ok ? a.value.percentile : -0.01);   // the map says the same
      const group = basinStandings(new Map([["g", [m("MAIN", 100), m("SMALL", 60)]]]) as never, idx, "discharge", "change");
      expect(group.has("g")).toBe(a.ok);                                                                    // and so does the watershed
      return a.ok ? changeKind(changeRatio(a.value.percentile)).replace("big-", "") : a.why;
    };
    expect([await say("2026-12-22T06:40:00Z", 1), await say("2026-12-24T20:00:00Z", 1), await say("2026-12-26T20:00:00Z", 1)]).toEqual(["fall", "fall", "forecast-old"]);
    expect(await say("2026-12-27T20:00:00Z", 1, "2026-12-26")).toBe("forecast-old");   // the main gauge's own forecast has ended too
    expect(await say("2026-12-26T20:00:00Z", 0.5)).toBe("fall");      // what is left still falls
    expect(await say("2026-12-31T20:00:00Z", 1)).toBe("forecast-old");
  });
  it("every day passed: an empty block, which is not a missing record", async () => {
    when("2026-12-26T20:00:00Z");
    expect((await read(index({ aheadDays: DAYS }))).ahead).toEqual({});
  });
  it("B.C. is an hour past the Centre all year: between its midnight and the Centre's, the Centre's tomorrow is today", async () => {
    const july = { fetchedAt: "2026-07-02T06:30:00Z" }, of = { observedAt: "2026-07-02T06:25:00Z", aheadDays: { ...DAYS, from: "2026-07-02" } };
    when("2026-07-02T06:40:00Z");   // 11:40 PM on the 1st
    expect((await read(index(of, july))).ahead).toEqual(AHEAD);
    when("2026-07-02T07:20:00Z");   // 12:20 AM on the 2nd
    expect((await read(index(of, july))).ahead).toEqual({ 1: { discharge: 0.95, move: 1.2 }, 2: { discharge: 0.4 } });
  });
  it("one feed held across midnight is judged again", async () => {
    when("2026-12-22T06:59:00Z");
    const f = httpFeed("https://feed.test", (async () => new Response(JSON.stringify(index({ aheadDays: DAYS })))) as typeof fetch);
    expect((await f.index())!.stations["08MH001"]!.ahead).toEqual(AHEAD);
    vi.setSystemTime(Date.parse("2026-12-22T07:00:30Z"));
    expect((await f.index())!.stations["08MH001"]!.ahead).toEqual({ 1: { discharge: 0.95, move: 1.2 }, 2: { discharge: 0.4 } });
  });
});
