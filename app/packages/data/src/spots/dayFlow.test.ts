/**
 * T170: a spot gets the flow of its own day — from the feed's daily series, else HYDAT from our data host when online;
 * never over a reading taken on the day; discharge only; offline waits. Whole values, LOCAL timestamps.
 */
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { percentileInBand, setFailureSink, type Band } from "@app/core";
import { capturePanelOnDay, dayFlowAskable, fillDayFlow, fillDayPanel, flowOnDay, storedHydat, needsDayFlow, needsDayPanel, panelOnDay, readingIsTheDays, savedGauges,
         type HydatDaily, type HydatDay } from "./dayFlow";
import { fastPorts } from "./fastFail";
import { needsRefresh, refreshReason, refreshSpot, spotWantsRefresh } from "./refresh";
import { visitConditions } from "./likeVisit";
import { DAY_FLOW_WORDS, dayFlowLine } from "./words";
import type { VisitSpot as Spot } from "./model";
import type { Aged, Parameter, WaterSource, Series } from "../index";

/** A stored station file (`hydat-daily/1`): 1995 and 1996 (a leap year), flow on a few days. */
const year = (set: Record<number, number>) => { const a: (number | null)[] = Array(366).fill(null); for (const [i, v] of Object.entries(set)) a[Number(i)] = v; return a; };
const STORED = { format: "hydat-daily/1", station: "08MH001", release: "20260717", from: 1995, q: [
  year({ 226: 19.6 }),                         // 1995: slot 226 = 15 Aug (slots are leap-year days, 1996 and 1995 alike: 227)
  year({ 59: 3.5, 227: 21.1 }),                // 1996: 29 Feb, 15 Aug (leap year: slot 227)
] };

describe("storedHydat — the station's file from our data host, no ECCC", () => {
  const port = (body: unknown, status = 200) => {
    const urls: string[] = [];
    const f = (async (url: string) => { urls.push(url); return { ok: status < 400, status, json: async () => body }; }) as
      unknown as typeof fetch;
    return { urls, hydat: storedHydat("https://data.example/feeds/hydat/", f) };
  };

  it("reads a day's flow from <base>/<station>.json, Feb 29 in slot 59, and asks once per station", async () => {
    const { urls, hydat } = port(STORED);
    expect(await hydat.day("08MH001", "1996-08-15")).toEqual({ kind: "day", discharge: 21.1, level: null });
    expect(await hydat.day("08MH001", "1996-02-29")).toEqual({ kind: "day", discharge: 3.5, level: null });
    expect(await hydat.day("08MH001", "1996-03-01")).toEqual({ kind: "day", discharge: null, level: null });
    expect(urls).toEqual(["https://data.example/feeds/hydat/08MH001.json"]);
    expect(urls.join()).not.toMatch(/weather\.gc\.ca/);
  });

  it("before the file is no record; after its last year is not published; no file is not published", async () => {
    const { hydat } = port(STORED);
    expect([await hydat.day("08MH001", "1990-08-15"), await hydat.day("08MH001", "2026-08-15")]).toEqual([
      { kind: "later", next: "1995-01-01" }, { kind: "none" }]);
    expect(await port({}, 404).hydat.day("08XX999", "1996-08-15")).toEqual({ kind: "none" });
  });

  it("(T1701) a day past the last one of the file's last year is not published yet; a hole before it is no record", async () => {
    const { hydat } = port(STORED);                                         // 1996 stops at 15 August
    expect([await hydat.day("08MH001", "1996-08-14"), await hydat.day("08MH001", "1996-08-16"), await hydat.day("08MH001", "1995-12-31")]).toEqual([
      { kind: "day", discharge: null, level: null }, { kind: "none" }, { kind: "day", discharge: null, level: null }]);
  });

  it("an HTTP failure rejects (the caller says offline), never 'nothing there'", async () => {
    await expect(port({}, 503).hydat.day("08MH001", "1996-08-15")).rejects.toThrow("HTTP 503");
  });
});

// ---------------------------------------------------------------------------------------------- the one read ----

const BAND: Band = [10, 20, 40, 60, 100];
const NOW = new Date(2026, 9, 23, 12).getTime();          // the feed was written today
/** A "year" series for 2026: this year's means on the days given, 2025 in priorYears; the same envelope every day. */
function series(values: Record<string, number>, prior: Record<string, number> = {}, fetchedAt: number | null = NOW):
  Aged<Series> {
  const doy = (d: string) => Math.round((Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))
    - Date.UTC(+d.slice(0, 4), 0, 1)) / 86_400_000);
  const v: (number | null)[] = Array.from({ length: 366 }, () => null);
  const p: (number | null)[] = Array.from({ length: 366 }, () => null);
  for (const [d, x] of Object.entries(values)) v[doy(d)] = x;
  for (const [d, x] of Object.entries(prior)) p[doy(d)] = x;
  return { fetchedAt, value: { step: "1d", from: "2026-01-01", parameter: "discharge", at: [], values: v,
                               band: v.map(() => BAND), now: null, forecast: null, forecasts: [],
                               priorYears: [{ year: 2025, values: p }] } as unknown as Series };
}
const source = (s: Aged<Series> | null = series({ "2026-10-20": 30 }, { "2025-08-15": 50 }),
                params: readonly Parameter[] = ["discharge", "level"]): WaterSource =>
  ({ gaugeParameters: async () => params, gaugeSeries: async () => s } as unknown as WaterSource);
const hydat = (answer: HydatDay | Error): HydatDaily & { asked: string[] } => {
  const asked: string[] = [];
  return { asked, day: async (st, d) => { asked.push(`${st} ${d}`); if (answer instanceof Error) throw answer; return answer; } };
};

describe("flowOnDay — the feed's record first, then HYDAT when online", () => {
  it("a day this year from the feed's daily series, ranked in that day's envelope; HYDAT not asked", async () => {
    const h = hydat({ kind: "none" });
    expect(await flowOnDay("08MH001", "2026-10-20", { source: source(), hydat: h })).toEqual(
      { kind: "flow", discharge: 30, percentile: percentileInBand(30, BAND), place: 0.375, source: "feed" });
    expect([percentileInBand(30, BAND), h.asked]).toEqual([0.375, []]);
  });

  it("a day of a complete year the feed carries (HYDAT's, in priorYears): no request either", async () => {
    const h = hydat({ kind: "none" });
    expect(await flowOnDay("08MH001", "2025-08-15", { source: source(), hydat: h })).toEqual(
      { kind: "flow", discharge: 50, percentile: 0.625, place: 0.625, source: "hydat" });
    expect(h.asked).toEqual([]);
  });

  it("older than the feed: ONE request to HYDAT, ranked in the same envelope", async () => {
    const h = hydat({ kind: "day", discharge: 19.6, level: 2.05 });
    expect(await flowOnDay("08MH001", "2024-08-15", { source: source(), hydat: h })).toEqual(
      { kind: "flow", discharge: 19.6, percentile: percentileInBand(19.6, BAND), place: 0.244, source: "hydat" });
    expect(h.asked).toEqual(["08MH001 2024-08-15"]);
  });

  it("says what is known: not published, no record, a level only that day, the day not over", async () => {
    const ask = (a: HydatDay, date = "2024-08-15") => flowOnDay("08MH001", date, { source: source(), hydat: hydat(a) });
    expect([await ask({ kind: "none" }), await ask({ kind: "later", next: "2024-08-20" }),
            await ask({ kind: "day", discharge: null, level: null }),
            await ask({ kind: "day", discharge: null, level: 2.05 }),
            await ask({ kind: "none" }, "2026-10-23")]).toEqual([
      { kind: "not-published" }, { kind: "no-record" }, { kind: "no-record" }, { kind: "no-discharge" },
      { kind: "pending" }]);
  });

  it("a level-only station gives no flow, and asks nothing — a level never stands in", async () => {
    const h = hydat({ kind: "day", discharge: null, level: 2.05 });
    expect(await flowOnDay("08MH016", "2024-08-15", { source: source(null, ["level"]), hydat: h }))
      .toEqual({ kind: "no-discharge" });
    expect(h.asked).toEqual([]);
  });

  it("offline waits: the device says offline, or HYDAT cannot be reached, or there is no HYDAT port", async () => {
    const h = hydat({ kind: "day", discharge: 19.6, level: null });
    expect([await flowOnDay("08MH001", "2024-08-15", { source: source(), hydat: h, online: () => false }),
            await flowOnDay("08MH001", "2024-08-15", { source: source(), hydat: hydat(new TypeError("Failed to fetch")) }),
            await flowOnDay("08MH001", "2024-08-15", { source: source() })])
      .toEqual([{ kind: "offline" }, { kind: "offline" }, { kind: "offline" }]);
    expect(h.asked).toEqual([]);
  });

  it("(T368, owner Q8) a real failure is not offline: HYDAT answering wrong, or the bundle's read failing, is thrown", async () => {
    await expect(flowOnDay("08MH001", "2024-08-15", { source: source(), hydat: hydat(new Error("HTTP 500")) }))
      .rejects.toThrow("HTTP 500");
    const broken = { ...source(), gaugeParameters: async () => { throw new Error("disk I/O error"); } } as never;
    await expect(flowOnDay("08MH001", "2024-08-15", { source: broken })).rejects.toThrow("disk I/O error");
  });

  it("(T1701) the phone's kept copy of the feed settles nothing: HYDAT is asked, else it is not known yet", async () => {
    const kept = source({ ...series({ "2026-10-20": 90 }), kept: true });
    expect([await flowOnDay("08MH001", "2026-10-20", { source: kept }),
            await flowOnDay("08MH001", "2026-10-20", { source: kept, hydat: hydat({ kind: "none" }) }),
            await flowOnDay("08MH001", "2026-10-20", { source: kept, hydat: hydat({ kind: "day", discharge: 50, level: null }) })]).toEqual([
      { kind: "offline" }, { kind: "offline" }, { kind: "flow", discharge: 50, percentile: 0.625, place: 0.625, source: "hydat" }]);
  });

  it("(T1701) one gauge of a panel answered from the kept copy: the panel waits, never settled without it", async () => {
    const src = (keptOne: boolean) => ({ gaugeParameters: async () => ["discharge"], gaugeSeries: async (st: string) =>
      ({ ...series({ "2026-10-20": 30 }), ...(keptOne && st === "08MH999" ? { kept: true } : {}) }) }) as unknown as WaterSource;
    const panel = { areaKm2: 40, members: ["08MH001", "08MH999"].map((station) => ({ station, role: "up", areaKm2: 60,
      years: { discharge: 40, level: 40 }, regulated: false, sameRiver: true })) } as never;
    expect(await panelOnDay(panel, "2026-10-20", { source: src(true), hydat: hydat({ kind: "none" }) })).toEqual({ state: "pending" });
    expect((await panelOnDay(panel, "2026-10-20", { source: src(false), hydat: hydat({ kind: "none" }) })).state).toBe("day");
  });

  it("(T2116) a day the archive has not published at any gauge is read and marked for later; one flow, or an old day, is final", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });   // the day the feed below was read: its days are over for good, whatever the real year
    onTestFinished(() => { vi.useRealTimers(); });
    const src = { gaugeParameters: async () => ["discharge"], gaugeSeries: async () => series({}) } as unknown as WaterSource;
    const panel = { areaKm2: 40, members: ["08MH001", "08MH999"].map((station) => ({ station, role: "up", areaKm2: 60,
      years: { discharge: 40, level: 40 }, regulated: false, sameRiver: true })) } as never;
    const on = async (one: HydatDay, other: HydatDay, ago = 1) => {
      const got = await panelOnDay(panel, `${new Date().getFullYear() - ago}-11-20`, { source: src, hydat: { day: async (st: string) => (st === "08MH001" ? one : other) } });
      return [got.state, got.state === "day" && !!got.unpublished];
    };
    const none = { kind: "none" } as const, q = { kind: "day", discharge: 50, level: null } as const, nothing = { kind: "day", discharge: null, level: null } as const;
    expect([await on(none, none), await on(none, nothing), await on(nothing, nothing), await on(none, q), await on(none, none, 3)])
      .toEqual([["day", true], ["day", true], ["day", false], ["day", false], ["day", false]]);
  });

  it("the feed unreachable (no age): its envelope still ranks HYDAT's value; its days are not read", async () => {
    const h = hydat({ kind: "day", discharge: 50, level: null });
    expect(await flowOnDay("08MH001", "2026-10-20", { source: source(series({ "2026-10-20": 30 }, {}, null)), hydat: h }))
      .toEqual({ kind: "flow", discharge: 50, percentile: 0.625, place: 0.625, source: "hydat" });
  });
});

// ------------------------------------------------------------------------------------------------ on a spot ----

const VISIT = new Date(2024, 7, 15, 9, 20).getTime();
const SAVED = new Date(2026, 9, 23, 11).getTime();
/** A spot saved today for a visit in August 2024: it froze TODAY's reading and panel (the S1 bug). */
const backdated = (over: Partial<Spot> = {}): Spot => ({
  id: "s1", createdAt: SAVED, updatedAt: SAVED, visitedAt: VISIT, lat: 49.1, lon: -121.96, item: null,
  waterName: "Chilliwack River", title: "", notes: "", photos: [], visitId: "s1", about: "", folder: null, rating: null, clarity: null, trace: null,
  reading: { station: "08MH001", discharge: 11.2, level: 1.38, percentile: 0.05, parameter: "discharge",
             at: "2026-10-23T11:20:00-08:00" },
  panel: { answer: { ok: false, why: "no-record" }, areaKm2: 100, routesReady: false,
           rows: [{ station: "08MH001", percentile: 0.05 }] } as never,
  weather: { at: "x" } as never,
  leadUp: { weather: [], station: "08MH001", gauge: [] },
  ...over,
});
const sky = { at: async () => null };

describe("the visit day's flow on a spot", () => {
  it("a backdated spot: today's reading is not the day's, so its flow then is none until filled", () => {
    const s = backdated();
    expect([readingIsTheDays(s), needsDayFlow(s), needsRefresh(s), refreshReason(s), visitConditions(s).flow])
      .toEqual([false, true, true, DAY_FLOW_WORDS.notRecorded, null]);
  });

  it("a refresh fills the day's percentile from HYDAT, marked with its source and date, and the strip compares it", async () => {
    const h = hydat({ kind: "day", discharge: 19.6, level: 2.05 });
    const got = await refreshSpot(backdated(), sky, source(), undefined, { hydat: h });
    expect(got.dayFlow).toEqual({ state: "filled", station: "08MH001", date: "2024-08-15", discharge: 19.6,
                                  percentile: percentileInBand(19.6, BAND), place: 0.244, source: "hydat",
                                  filledAt: got.dayFlow!.state === "filled" ? got.dayFlow!.filledAt : 0 });
    expect(dayFlowLine(got.dayFlow)).toBe("19.6 m³/s, less water than on 8 of 10 days at this time of year — filled in from the day's "
      + "record (HYDAT daily mean, Thu 15 Aug 2024).");
    // Q161: the refresh also refills the panel for the trip day (its member asked the same one read)
    expect([visitConditions(got).flow, needsRefresh(got), dayFlowAskable(got), h.asked])
      .toEqual([percentileInBand(19.6, BAND), false, false, ["08MH001 2024-08-15", "08MH001 2024-08-15"]]);
    // the frozen reading is kept as recorded (never shown for the trip day); the save-day panel is replaced by the day's
    expect([got.reading, got.panelDay, got.panel?.rows.map((r) => [r.station, r.percentile])]).toEqual([
      backdated().reading, { state: "day", date: "2024-08-15" }, [["08MH001", percentileInBand(19.6, BAND)]]]);
  });

  it("a spot whose reading was taken ON the day is untouched: nothing asked, the same object back", async () => {
    const day = new Date(2026, 9, 20, 9).getTime();
    const s = backdated({ visitedAt: day, createdAt: day, updatedAt: day,
                          reading: { ...backdated().reading!, at: new Date(2026, 9, 20, 8, 50).toISOString() } });
    const h = hydat({ kind: "day", discharge: 99, level: null });
    expect([readingIsTheDays(s), needsDayFlow(s), visitConditions(s).flow]).toEqual([true, false, 0.05]);
    expect(await refreshSpot(s, sky, source(), undefined, { hydat: h })).toBe(s);
    expect(await fillDayFlow(s, { source: source(), hydat: h })).toEqual({ spot: s, answer: null });
    expect(h.asked).toEqual([]);
  });

  it("a spot pinned with no reading at all asks too — from the feed's own daily mean once the day is over", async () => {
    const day = new Date(2026, 9, 20, 9).getTime();
    const s = backdated({ visitedAt: day, createdAt: day, updatedAt: day,
                          reading: { station: "08MH001", discharge: null, level: null, percentile: null, at: null } });
    const got = await fillDayFlow(s, { source: source(), hydat: hydat({ kind: "none" }) }, SAVED);
    expect(got.spot.dayFlow).toEqual({ state: "filled", station: "08MH001", date: "2026-10-20", discharge: 30,
                                       percentile: 0.375, place: 0.375, source: "feed", filledAt: SAVED });
    expect(dayFlowLine(got.spot.dayFlow)).toBe("30 m³/s, less water than on 6 of 10 days at this time of year — filled in from the day's "
      + "record (ECCC's daily mean, provisional, Tue 20 Oct 2026).");
  });

  // MUTATION: the members read back from the panel shown -> no weights in it, so the river's own gauge no longer leads
  it("(T2116) a panel the archive had nothing for: asked again after two weeks, it answers as a direct read, the leading gauge kept", async () => {
    const PANEL = { areaKm2: 100, members: [["08MH001", 35, 1], ["08MH002", 60], ["08MH003", 80], ["08MH004", 90]].map(([station, areaKm2, lead]) => ({ station, areaKm2,
      role: "up", years: { discharge: 40, level: 40 }, regulated: false, sameRiver: !!lead, ...(lead ? { lead } : {}) })) } as never;
    const src = { gaugeParameters: async () => ["discharge"], gaugeSeries: async () => series({}) } as unknown as WaterSource;
    const flows: Record<string, number> = { "08MH001": 70, "08MH002": 30, "08MH003": 35, "08MH004": 25 };
    const ports = (out: boolean) => ({ source: src, hydat: { day: async (st: string): Promise<HydatDay> => (out ? { kind: "day", discharge: flows[st]!, level: null } : { kind: "none" }) } });
    const visitedAt = new Date(2025, 10, 20, 9).getTime(), day = "2025-11-20";
    const direct = await capturePanelOnDay(PANEL, day, ports(true)), early = await capturePanelOnDay(PANEL, day, ports(false));
    const s = backdated({ visitedAt, ...early }), now = Date.now() + 15 * 86_400_000;
    expect([needsRefresh(s), direct.panel!.answer.ok, early.panel!.answer.ok, (await fillDayPanel(s, ports(true)))]).toEqual([expect.any(Boolean), true, false, s]);
    const got = await fillDayPanel(s, ports(true), now);
    expect([got.panel, got.panelDay]).toEqual([direct.panel, { state: "day", date: day }]);
    // still nothing: the members stay for the next time
    const again = await fillDayPanel(s, ports(false), now);
    expect(again.panelDay).toEqual({ state: "day", date: day, unpublished: { at: now, members: PANEL } });
  });

  it("(T1956) a series that missed its time is not an empty record: the day waits, and the next refresh fills it", async () => {
    const day = new Date(2026, 9, 20, 9).getTime();
    const s = backdated({ visitedAt: day, createdAt: day, updatedAt: day,
                          reading: { station: "08MH001", discharge: null, level: null, percentile: null, at: null } });
    const slow = { ...source(), gaugeSeries: () => new Promise<never>(() => {}) } as WaterSource;
    const undo = setFailureSink(() => {});
    const ports = fastPorts({ source: slow, history: { hydat: hydat({ kind: "none" }) } }, () => true, 5);
    const got = await fillDayFlow(s, { source: ports.source, ...ports.history }, SAVED);
    undo();
    expect([got.spot, got.answer, needsDayFlow(got.spot)]).toEqual([s, { kind: "offline" }, true]);
  });

  it("a level-only station settles as no flow, said; the strip compares no flow", async () => {
    const got = await fillDayFlow(backdated(), { source: source(null, ["level"]) }, SAVED);
    expect(got.spot.dayFlow).toEqual({ state: "none", station: "08MH001", date: "2024-08-15", why: "no-discharge",
                                       askedAt: SAVED });
    expect([dayFlowLine(got.spot.dayFlow), visitConditions(got.spot).flow, dayFlowAskable(got.spot)]).toEqual([
      "The record for Thu 15 Aug 2024 holds no flow for station 08MH001: it measures water level, and a level never "
        + "stands in for a flow.", null, false]);
  });

  it("not published yet is said, kept, and asked again; offline changes nothing and is asked again", async () => {
    const np = await fillDayFlow(backdated(), { source: source(), hydat: hydat({ kind: "none" }) }, SAVED);
    expect([np.spot.dayFlow, dayFlowLine(np.spot.dayFlow), dayFlowAskable(np.spot), needsRefresh(np.spot)]).toEqual([
      { state: "not-published", station: "08MH001", date: "2024-08-15", askedAt: SAVED },
      "The flow for Thu 15 Aug 2024 is not published yet: it is older than ECCC's recent record and not in HYDAT yet. "
        + "Try again later.", true, true]);    // still due a refresh: its save-day panel is not the trip day's (Q161)
    const later = await refreshSpot(np.spot, sky, source(), undefined, { hydat: hydat({ kind: "day", discharge: 19.6,
                                                                                          level: null }) });
    expect(later.dayFlow?.state).toBe("filled");
    const s = backdated();
    const off = await fillDayFlow(s, { source: source(), hydat: hydat({ kind: "day", discharge: 1, level: null }),
                                       online: () => false });
    expect([off.spot, off.answer, needsDayFlow(off.spot)]).toEqual([s, { kind: "offline" }, true]);
  });
});

describe("(T1701) a stored answer is of the visit's own day", () => {
  it("a 'no record' stored before HYDAT's part years were told apart is asked once more, then settled", async () => {
    const old = backdated({ dayFlow: { state: "none", station: "08MH001", date: "2024-08-15", why: "no-record", askedAt: SAVED } });
    expect([dayFlowAskable(old), spotWantsRefresh(old)]).toEqual([true, true]);
    const again = await fillDayFlow(old, { source: source(), hydat: hydat({ kind: "day", discharge: null, level: null }) }, SAVED);
    expect([again.spot.dayFlow, dayFlowAskable(again.spot)]).toEqual([
      { state: "none", station: "08MH001", date: "2024-08-15", why: "no-record", askedAt: SAVED, settled: true }, false]);
    const waits = await fillDayFlow(old, { source: source(), hydat: hydat({ kind: "none" }) }, SAVED);
    expect(waits.spot.dayFlow?.state).toBe("not-published");
  });

  it("a visit moved to another day while offline: the old day's flow and panel are not this day's, and are read again", async () => {
    const h = hydat({ kind: "day", discharge: 19.6, level: null });
    const was = await refreshSpot(backdated(), sky, source(), undefined, { hydat: h });
    const moved: Spot = { ...was, visitedAt: VISIT - 3 * 86_400_000, leadUp: null };
    expect([savedGauges(was), savedGauges(moved), needsDayPanel(moved), needsDayFlow(moved), visitConditions(moved).flow])
      .toEqual(["day", "pending", true, true, null]);
    const off = await fillDayPanel(moved, { source: source() });
    expect(off.panelDay).toMatchObject({ state: "pending", date: "2024-08-12" });
    const got = await refreshSpot(moved, sky, source(), undefined, { hydat: h });
    expect([got.dayFlow?.date, got.panelDay, savedGauges(got)]).toEqual(["2024-08-12", { state: "day", date: "2024-08-12" }, "day"]);
  });
});

describe("storedHydat format check (T994 finding 12)", () => {
  const hydatOf = (body: unknown) => storedHydat("https://data.example/feeds/hydat", (async () =>
    ({ ok: true, status: 200, json: async () => body })) as unknown as typeof fetch);
  it("refuses a file of another format or without an integer from, by name, instead of answering none", async () => {
    await expect(hydatOf({ ...STORED, format: "hydat-daily/2" }).day("08MH001", "1996-08-15")).rejects.toThrow(/not hydat-daily\/1/);
    await expect(hydatOf({ ...STORED, from: undefined }).day("08MH001", "1996-08-15")).rejects.toThrow(/from is not an integer/);
    await expect(hydatOf({ ...STORED, q: [1, 2] }).day("08MH001", "1996-08-15")).rejects.toThrow(/array of arrays/);
    expect(await hydatOf(STORED).day("08MH001", "1996-08-15")).toMatchObject({ kind: "day", discharge: 21.1 });
  });
});

// (T1951, bug hunt r63-dawn-1) the day's flow asked the plain source under the limited one: two minutes of "Reading the water" on a line that hangs
describe("a visit of an earlier day, saved on a line that never answers", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  it("does not wait for the day's flow past the 2.5 seconds each ask has (T307)", async () => {
    const plain: WaterSource = { ...source(), gaugeSeries: () => new Promise<never>(() => {}) };
    const fed: WaterSource = { ...plain, toKeep: () => fed };
    const ports = fastPorts({ source: fed }, () => true);
    let got: unknown = "waiting";
    void fillDayFlow(backdated(), { source: ports.source }, SAVED).then((r) => { got = r.answer; });
    await vi.advanceTimersByTimeAsync(2_600);
    expect(got).toEqual({ kind: "offline" });
  });
});
