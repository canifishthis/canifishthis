/**
 * T1950 — AFTER A NIGHT WITH NO SIGNAL the gauges are not "not reporting": the phone could not ask (Dawson 2026-12-25, isbug-r57-eve-2).
 * Conditions says since when, keeps the last reading with its time, with no rank and no colour, and keeps the saved forecast. A gauge that
 * was already quiet when the readings were written is quiet still, and so is every gauge of a feed that stopped while the phone could ask.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { donorMapLabel, donorReads, donorRowLabel, GAUGE_FEED_FORMAT, quietWord, setFailureSink } from "@app/core";
import { answerFrom, httpFeed, type Panel, type SectionId, type StationId, type WaterSource } from "@app/data";
import { clearAnswers } from "./answers";
import { gaugeReadingVM } from "./gaugePage";
import { stationReading } from "./hooks";
import { clearPanelCache, currentFigure, donorView, useConditionsView } from "./panel";

const H = 3_600_000;
const WRITTEN = Date.parse("2026-12-24T21:20:00-07:00"), READ = "2026-12-24T21:05:00-07:00", LONG_AGO = "2026-12-23T04:00:00-07:00";
const MORNING = WRITTEN + 10 * H;
const SEC = 7 as unknown as SectionId;
const member = (station: string) => ({ station: station as StationId, role: "up" as const, areaKm2: 100, years: { discharge: 40, level: 40 }, regulated: false, sameRiver: true });
const PANEL: Panel = { areaKm2: 100, members: [member("LIVE"), member("QUIET")] };

const index = () => ({ format: GAUGE_FEED_FORMAT, fetchedAt: new Date(WRITTEN).toISOString(), stations: {
  LIVE: { percentile: 0.6, discharge: 0.6, parameter: "discharge", reports: ["discharge", "level"], observedAt: READ, forecast: true,
          ahead: { "1": { discharge: 0.4 }, "2": { discharge: 0.4 } }, aheadDays: { from: "2026-12-25", discharge: [0.4, 0.4] } },
  QUIET: { percentile: null, observedAt: LONG_AGO } } });
const file = (station: string) => ({ format: GAUGE_FEED_FORMAT, fetchedAt: new Date(WRITTEN).toISOString(), station,
  now: { discharge: 56, level: 2.09, at: station === "LIVE" ? READ : LONG_AGO, percentile: 0.6, parameter: "discharge" } });

/** A phone that read the feed at `at`; `line` is its signal: up, off by the device's own word, or dead while the device says online. */
function phone(indexHeld = false) {
  const s = { line: "up" as "up" | "off" | "dead" };
  const feed = httpFeed("http://x/g", (async (u: string) => {
    if (s.line === "dead") throw new TypeError("Failed to fetch");
    const name = u.split("/").pop()!;
    return { ok: true, status: 200, headers: new Headers(), json: async () => (name === "index.json" ? index() : file(name.slice(0, -5))) };
  }) as never, { indexHeld, online: () => s.line !== "off" });
  return { s, feed };
}
const readAll = async (feed: ReturnType<typeof phone>["feed"]) => { await feed.index(); await feed.now("LIVE" as StationId); await feed.now("QUIET" as StationId); };
const waterOf = (feed: ReturnType<typeof phone>["feed"], over: object = {}) => ({
  panelsFor: async () => new Map([[SEC, PANEL]]), panelRoutes: async () => [], lakeStationsFor: async () => new Map(), gaugesOnWater: async () => [],
  waterFor: async () => null, gaugePoints: async () => [], gaugeForSection: async () => null, traceToGauge: async () => [], gaugeSeries: async () => null,
  gaugeNow: (st: StationId) => feed.now(st), ...over }) as unknown as WaterSource;

beforeEach(() => { clearPanelCache(); clearAnswers(); vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(WRITTEN + 10 * 60_000); });
afterEach(() => { vi.useRealTimers(); setFailureSink(null as never); });

describe("no signal since the readings were written", () => {
  it.each(["off", "dead"] as const)("(%s) only the gauge that reported then is marked; it says no signal, the other is quiet", async (line) => {
    const { s, feed } = phone();
    await readAll(feed);
    s.line = line;
    vi.setSystemTime(MORNING);
    await feed.now("LIVE" as StationId);          // with a dead line it is the failed ask that shows it
    const idx = await feed.index(), got = answerFrom(PANEL, idx);
    expect(got.answer).toEqual({ ok: false, why: "no-signal" });
    const [live, quiet] = got.rows as [typeof got.rows[0], typeof got.rows[0]], ask = { ref: MORNING, now: MORNING };
    expect([donorReads(live, ask), donorMapLabel(live, ask), donorRowLabel(live, false, false, ask)]).toEqual([
      "No signal since 24 Dec, 21:20.", "no signal", "LIVE, upstream, same size, no signal, so it counts for nothing"]);
    expect([donorReads(quiet, ask), donorMapLabel(quiet, ask)]).toEqual(["Not reporting today.", "not reporting"]);
  });

  it("the panel says since when, in the quantity asked, and names only the quiet gauge", async () => {
    const { s, feed } = phone();
    await readAll(feed);
    s.line = "off";
    vi.setSystemTime(MORNING);
    const say = async (quantity: "discharge" | "level") => donorView(answerFrom(PANEL, await feed.index(), quantity),
      { day: new Date(MORNING), now: MORNING, horizon: 0, from: null, size: { width: 360, height: 210 }, selected: null, pickable: false, quantity });
    const flow = await say("discharge");
    if (flow.ok) throw new Error("expected no estimate");
    expect(flow.reason).toBe("No signal since 24 Dec, 21:20. The app cannot tell the flow now.");
    expect(flow.silent).toBe("Not reporting: QUIET (last 23 Dec, 04:00 PT)");
    expect(flow.horizons).not.toBeNull();         // the days with a saved forecast can still be picked
    const level = await say("level");
    expect(level.ok || level.reason).toBe("No signal since 24 Dec, 21:20. The app cannot tell the water level now.");
  });

  it("the saved forecast still answers its days", async () => {
    const { s, feed } = phone();
    await readAll(feed);
    s.line = "off";
    vi.setSystemTime(MORNING);
    // written on the 24th, read on the 25th: the day after today is the 26th
    const got = answerFrom(PANEL, await feed.index(), "discharge", 1);
    expect(got.answer.ok && got.answer.value.percentile).toBeCloseTo(0.4, 5);
    expect(got.rows[0]).not.toHaveProperty("noSignal");
  });

  it("the gauge's box keeps the last reading with its time: no rank, no colour, no count, and it is not the value now", async () => {
    const { s, feed } = phone();
    await readAll(feed);
    s.line = "off";
    vi.setSystemTime(MORNING);
    const { result } = renderHook(() => useConditionsView(waterOf(feed), SEC, null, 0, { feed, quantity: "discharge", start: "LIVE" as StationId }));
    await waitFor(() => expect(result.current.settled && result.current.reading).toBeTruthy());
    const r = result.current.reading!;
    expect([r.figure, r.standing, r.percentile, r.scope, r.others]).toEqual([56, "No signal since 24 Dec, 21:20.", null, null, {}]);
    expect(r.age).toBe("This gauge's own reading · observed 2026-12-24 at 21:05 PT · last checked 10h ago, may be out of date");
    expect([result.current.quiet, result.current.count, currentFigure(r, "discharge")]).toEqual([null, null, null]);
  });

  it("a lake says the whole sentence at its own gauge, with a kept reading and without one", async () => {
    const { s, feed } = phone();
    await readAll(feed);
    s.line = "off";
    vi.setSystemTime(MORNING);
    const lake = (over: object = {}) => waterOf(feed, { panelsFor: async () => new Map(), lakeStationsFor: async () => new Map([[SEC, "LIVE"]]), ...over });
    const held = renderHook(() => useConditionsView(lake(), SEC, null, 0, { feed, quantity: "discharge" }));
    await waitFor(() => expect(held.result.current.reading?.standing).toBe("No signal since 24 Dec, 21:20. The app cannot tell the flow now."));
    expect(held.result.current.own?.live ?? false).toBe(false);
    clearPanelCache(); clearAnswers();
    const none = renderHook(() => useConditionsView(lake({ gaugeNow: async () => null }), SEC, null, 0, { feed, quantity: "discharge" }));
    await waitFor(() => expect(none.result.current.quiet?.reads).toBe("No signal since 24 Dec, 21:20. The app cannot tell the water level now."));
  });

  it("(T2022) a weak line brings the new list and not the lake gauge's own file: never \"not reporting\", the last figure stays with its time", async () => {
    const TODAY = "2026-12-25T07:00:00-07:00";
    const lake = (now: object | null) => waterOf(listed as never, { panelsFor: async () => new Map(), lakeStationsFor: async () => new Map([[SEC, "LIVE"]]),
      gaugeWaters: async () => ({ waters: ["w"], gauges: new Map(), own: new Set(["LIVE"]) }), gaugeNow: async () => now });
    const listed = { index: async () => ({ stations: { LIVE: { percentile: 0.03, level: 0.03, parameter: "level", reports: ["level"], observedAt: TODAY } } }) };
    vi.setSystemTime(MORNING);
    const see = async (own: object | null) => {
      clearPanelCache(); clearAnswers();
      const { result } = renderHook(() => useConditionsView(lake(own), SEC, null, 0, { feed: listed as never, quantity: "level" }));
      await waitFor(() => expect(result.current.settled && result.current.sides).toBeTruthy());
      return result.current;
    };
    const old = await see({ fetchedAt: WRITTEN, value: { station: "LIVE", discharge: null, level: 344.77, parameter: "level", percentile: 0.05, standing: null, at: "2026-12-24T21:05:00-07:00" } });
    expect([old.reading?.figure, old.reading?.percentile, currentFigure(old.reading, "level"), old.quiet, old.count]).toEqual([344.77, null, null, null, "1 gauge on this water"]);
    expect(old.reading?.standing).toBe("The app compared the reading from 2026-12-25 at 07:00 PT with past years. This number is from 2026-12-24 at 21:05 PT.");
    const none = await see(null);
    expect([none.reading, none.quiet?.reads, none.quiet?.lastReport, none.count]).toEqual([null,
      "Reads far lower than normal · less water than on almost every day on record.", "Last reported 2026-12-25 at 07:00 PT.", "1 gauge on this water"]);
  });

  it("the gauge's own page: the last reading, its time, the sentence; no bar and no trend", async () => {
    const { s, feed } = phone();
    await readAll(feed);
    s.line = "off";
    vi.setSystemTime(MORNING);
    const c = await stationReading(waterOf(feed), "LIVE" as StationId), since = (await feed.index())!.stations.LIVE!.noSignal!;
    expect(gaugeReadingVM(c, null, MORNING, false, since)).toMatchObject({ figure: "56 m³/s", percentile: null, ranked: false, trend: null, noReading: null,
      standing: "No signal since 24 Dec, 21:20. The app cannot tell the flow now." });
    expect(gaugeReadingVM(null, null, MORNING, false, since)).toMatchObject({ figure: null, noReading: "No signal since 24 Dec, 21:20. The app cannot tell the flow now." });
  });
});

describe("(T2022) the box stays at the gauge it showed while there was signal", () => {
  // SILENT is the one the release matched to the reach and first in the panel; BIG carried the answer; BANK reads a level alone
  const water: Panel = { areaKm2: 100, members: [member("SILENT"), { ...member("SMALL"), areaKm2: 1 }, member("BIG"), member("BANK")] };
  const row = (over: object) => ({ percentile: null, observedAt: READ, ...over });
  const stations = { SILENT: row({ observedAt: LONG_AGO }), SMALL: row({ percentile: 0.5, parameter: "discharge" }), BIG: row({ percentile: 0.6, discharge: 0.6, level: 0.3, parameter: "discharge" }),
                     BANK: row({ percentile: 0.7, level: 0.7, parameter: "level" }) };
  const lead = async (idx: object, quantity: "discharge" | "level", noSignal: boolean, at: number) => {
    clearPanelCache(); clearAnswers(); vi.setSystemTime(WRITTEN + 60_000);
    let on = true;
    const feed = httpFeed("http://x/g", (async (u: string) => ({ ok: u.endsWith("index.json"), status: u.endsWith("index.json") ? 200 : 404, headers: new Headers(),
      json: async () => ({ format: GAUGE_FEED_FORMAT, fetchedAt: new Date(WRITTEN).toISOString(), stations: idx }) })) as never, { online: () => on });
    await feed.index();
    on = !noSignal;
    vi.setSystemTime(at);
    const { result } = renderHook(() => useConditionsView(waterOf(feed, { panelsFor: async () => new Map([[SEC, water]]), gaugeForSection: async () => ({ station: "SILENT" }) }),
      SEC, null, 0, { feed, quantity }));
    await waitFor(() => expect(result.current.settled).toBe(true));
    return [result.current.lead, result.current.estimateQuantity, result.current.panel.answer.ok || result.current.panel.answer.why];
  };
  it("the same gauge and quantity as before, for Flow and for Level", async () => {
    const soon = WRITTEN + 10 * 60_000;
    expect([await lead(stations, "discharge", false, soon), await lead(stations, "level", false, soon)]).toEqual([["BIG", "discharge", true], ["BIG", "level", true]]);
    expect([await lead(stations, "discharge", true, MORNING), await lead(stations, "level", true, MORNING)])
      .toEqual([["BIG", "discharge", "no-signal"], ["BIG", "level", "no-signal"]]);
  });
  it("a water whose gauges read a level alone stays in Level, and is not said to report no flow today", async () => {
    expect(await lead({ BANK: stations.BANK }, "discharge", true, MORNING)).toEqual(["BANK", "level", "no-signal"]);
  });
  it("some readings still young: they are the ones that lead, in their own quantity, as before", async () => {
    const YOUNG = "2026-12-24T21:19:00-07:00", between = Date.parse(YOUNG) + 8 * H - 30_000;   // the others are past their eight hours, this one is not
    const at = (st: object, q: "discharge" | "level") => lead(st, q, true, between);
    const old = "2026-12-24T19:00:00-07:00";
    expect(await at({ ...stations, BIG: { ...stations.BIG, observedAt: old }, SMALL: { ...stations.SMALL, observedAt: old }, BANK: { ...stations.BANK, observedAt: YOUNG } }, "discharge"))
      .toEqual(["BANK", "level", true]);
    expect(await at({ ...stations, BIG: { ...stations.BIG, observedAt: old }, SMALL: { ...stations.SMALL, observedAt: YOUNG }, BANK: { ...stations.BANK, observedAt: old } }, "level"))
      .toEqual(["SMALL", "discharge", true]);
  });
  it("a feed that stopped while the phone could ask: as before, no gauge is kept", async () => {
    expect(await lead(stations, "discharge", false, MORNING)).toEqual(["SILENT", "discharge", "no-record"]);
  });
});

describe("the lines that count gauges", () => {
  it("no line says how many report; the picker's fold says why, with the quiet ones", async () => {
    const { s, feed } = phone();
    await readAll(feed);
    s.line = "off";
    vi.setSystemTime(MORNING);
    const sided = waterOf(feed, { gaugeWaters: async () => ({ waters: ["w"], gauges: new Map(), own: new Set(["LIVE", "QUIET"]) }) });
    const { result } = renderHook(() => useConditionsView(sided, SEC, null, 0, { feed, quantity: "discharge", start: "LIVE" as StationId }));
    await waitFor(() => expect(result.current.settled && result.current.sides).toBeTruthy());
    expect(result.current.count).toBeNull();
    expect(result.current.gauges.map((g) => [g.station, g.share])).toEqual([["LIVE", "no signal"], ["QUIET", "not reporting"]]);
    expect(quietWord(["no-signal", "no-signal"])).toBe("with no signal");
    expect(quietWord(["no-signal", "quiet"])).toBe("with no signal, or not reporting");
  });
});

describe("where it is not the signal", () => {
  it("the feed stopped while the update service still got answers, then the signal went: quiet, as before", async () => {
    const { s, feed } = phone();
    await readAll(feed);
    vi.setSystemTime(MORNING);
    feed.asked!(true);                            // asked, the same index: ten hours old
    s.line = "off";
    expect(answerFrom(PANEL, await feed.index()).answer).toEqual({ ok: false, why: "no-record" });
  });
  it("the update service's own dead request is enough: no other has to fail first", async () => {
    const { feed } = phone(true);
    await readAll(feed);
    vi.setSystemTime(MORNING);
    feed.asked!(false);
    expect((await feed.index())!.stations.LIVE!.noSignal).toBe(new Date(WRITTEN).toISOString());
  });
  it("a feed that stopped while the phone could ask: the gauges are quiet, as before", async () => {
    vi.setSystemTime(MORNING);
    const { feed } = phone();
    await readAll(feed);
    expect(answerFrom(PANEL, await feed.index()).answer).toEqual({ ok: false, why: "no-record" });
  });
  it("and it stays so when the signal goes after that: the readings were old before", async () => {
    vi.setSystemTime(MORNING);
    const { s, feed } = phone();
    await readAll(feed);
    s.line = "off";
    expect(answerFrom(PANEL, await feed.index()).answer).toEqual({ ok: false, why: "no-record" });
  });
  it("no signal for an hour: the reading is still today's, ranked", async () => {
    const { s, feed } = phone();
    await readAll(feed);
    s.line = "off";
    vi.setSystemTime(WRITTEN + H);
    expect(answerFrom(PANEL, await feed.index()).answer.ok).toBe(true);
  });
  it("the signal comes back: the same readings are judged as a feed's again", async () => {
    const { s, feed } = phone();
    await readAll(feed);
    s.line = "off";
    vi.setSystemTime(MORNING);
    expect((await feed.index())!.stations.LIVE!.noSignal).toBeDefined();
    s.line = "up";
    expect((await feed.index())!.stations.LIVE!.noSignal).toBeUndefined();
  });
});

// here for its feed and water: the other state that no count of gauges is true of
describe("(T2082) a forecast that can't tell a rise from a fall", () => {
  it.each([["its own gauge alone, beside one with no forecast", {}], ["another water's gauge answers", { change: { discharge: 0.6 } }]])(
    "no count says that this water's gauge has no forecast: %s", async (_name, other) => {
      const row = { percentile: 0.6, discharge: 0.6, parameter: "discharge", reports: ["discharge"], observedAt: READ, forecast: true };
      const see = async (mark: object) => {
        clearPanelCache(); clearAnswers();
        const listed = { index: async () => ({ stations: { LIVE: { ...row, ...mark }, QUIET: { ...row, ...other } } }) };
        const water = waterOf(listed as never, { gaugeWaters: async () => ({ waters: ["w"], gauges: new Map(), own: new Set(["LIVE"]) }), gaugeNow: async () => null });
        const { result } = renderHook(() => useConditionsView(water, SEC, null, "change", { feed: listed as never, quantity: "discharge" }));
        await waitFor(() => expect(result.current.settled && result.current.sides).toBeTruthy());
        return result.current.count;
      };
      expect(await see({ changeUnknown: true })).toBeNull();
      expect(await see({})).toMatch(/^No gauge on this water with a forecast now · /);   // unmarked, the old words stay
    });
});
