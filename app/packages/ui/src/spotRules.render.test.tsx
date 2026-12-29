/**
 * (T2035) The coming days a saved spot's water is closed to all fishing, on the regs fixture release: the Regulations page's own answer
 * for each part the spot can be on.
 * MUTATION: `partsBySpot` -> every part (the Nitinat above its closed stretches is no longer open); the closed-all-year filter off
 * (nothing is ever sure on a river with one such side channel); a part with no rules left out (a tidal spot is closed by the rules upstream);
 * DFO's closure not asked; no answer from the device while the feed is slow; every -> some ("partly" said as closed);
 * (T2088) `barredOf` never asked, or said as closed; `regsLapsedOn` -> false, or the last day itself taken for ended.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { likeDays, plain, setFailureSink, type CaveatVM, type SalmonFacts, type Who } from "@app/core";
import { openRegsFixture } from "@app/data/release/node";
import type { Spot } from "@app/data/spots";
import { FINFISH_FEED_MS, loadRegsStore } from "./regs";
import { closedDaysAt, useSpotRules, type ClosedDays } from "./spotRules";

const ADULT = { age: "adult", residency: "resident" } as const;
const VEDDER = "gnis:3062", NITINAT = "gnis:23318", WAHLEACH = "gnis:22472", COQUITLAM = "gnis:19986", PEACE = "gnis:14619", ZYMOETZ = "gnis:3137";
const LOW = "People from outside Canada may not fish here on Fridays, Saturdays and Sundays, Jul 24–May 31, without a licensed guide — downstream of the Limonite Creek confluence";
const HIGH = "People from outside Canada may not fish here on Fridays, Saturdays and Sundays, Jul 24–Dec 31, without a licensed guide — upstream of the Limonite Creek confluence";
const loader = openRegsFixture();
const at = async (item: string, spot: { lat: number; lon: number }, dates: string[], of: Parameters<typeof closedDaysAt>[0] = loader, who: Who = ADULT, until: string | null = null) => {
  const r = await closedDaysAt(of, await loadRegsStore(loader), { item, ...spot }, dates, who, until);
  return typeof r === "string" ? r : Object.fromEntries([...r].map(([d, x]) => [d, said(x)]));
};
/** (T2088) a day's note as its sentences */
const said = (x: "closed" | "partly" | CaveatVM) => (typeof x === "string" ? x : x.items.map((i) => plain(i.what)));

/** One chain on every section: DFO closes it to all fishing on Oct 10 (day 283) alone. */
const DFO = { handles: "0".repeat(16), chains: 1, chainOf: () => 0, loaded: [], payload: {
  format: "salmon/4", credit: "Fisheries and Oceans Canada (DFO)", default: 0, regions: {}, scopes: {}, unmapped: [], gears: [],
  verdicts: [{ s: "closed", t: "Not opened by DFO", d: 1 }, { s: "closed", t: "Finfish closure", f: 1 }],
  chains: [{ r: [], w: "", l: [], sp: [0, 1, 2, 3, 4].map(() => [0, 0, 283, 1, 284, 0]), g: [0, -1], m: [0, 3] }] } } as unknown as SalmonFacts;

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("closedDaysAt", () => {
  it("a river closed for part of the year: closed on the days of its closure, and on no other", async () => {
    expect(await at(VEDDER, { lat: 49.0974, lon: -121.9658 }, ["2027-04-30", "2027-05-31", "2027-06-01", "2027-06-30", "2027-07-01"]))
      .toEqual({ "2027-06-01": "closed", "2027-06-30": "closed" });
  });
  it("where the parts near the spot differ that day, it is not said to be closed; up the river, away from them, it is open", async () => {
    expect(await at(NITINAT, { lat: 48.8466, lon: -124.6494 }, ["2027-07-01", "2027-08-31"])).toEqual({ "2027-08-31": "partly" });
    expect(await at(NITINAT, { lat: 48.8799, lon: -124.6012 }, ["2027-07-01", "2027-08-31"])).toEqual({});
  });
  it("a part closed all year counts where the spot is on it, and not for a spot on the open part", async () => {
    expect(await at(WAHLEACH, { lat: 49.19, lon: -121.6529 }, ["2027-02-28", "2027-08-31"])).toEqual({ "2027-02-28": "closed", "2027-08-31": "closed" });
    expect(await at(WAHLEACH, { lat: 49.283, lon: -121.6182 }, ["2027-02-28", "2027-08-31"])).toEqual({});
  });
  it("a spot on tidal water, or outside B.C., is not said to be closed by the rules of the parts beside it", async () => {
    // the Coquitlam's lowest part is tidal, and the part above it is closed in May; the Peace above the border is closed all year
    expect(await at(COQUITLAM, { lat: 49.2257, lon: -122.8054 }, ["2027-05-15", "2027-07-15"])).toEqual({ "2027-05-15": "partly" });
    expect(await at(PEACE, { lat: 56.146, lon: -120.0007 }, ["2027-02-28", "2027-05-15"])).toEqual({});
  });
  it("a day DFO closes to all fishing is closed, though the book is open: from the live feed, from the device when the feed is lost or slow", async () => {
    const vedder = { lat: 49.0974, lon: -121.9658 }, dates = ["2026-10-09", "2026-10-10", "2026-10-11"], shut = { "2026-10-10": "closed" };
    expect(await at(VEDDER, vedder, dates, { salmon: async () => DFO })).toEqual(shut);
    const seen: unknown[] = [], undo = setFailureSink((e) => { seen.push(e); });
    expect(await at(VEDDER, vedder, dates, { salmon: async () => { throw new Error("feed: damaged"); }, salmonOnDevice: async () => DFO })).toEqual(shut);
    undo();
    expect(seen.map(String)).toContain("Error: feed: damaged");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const slow = at(VEDDER, vedder, dates, { salmon: () => new Promise(() => {}), salmonOnDevice: async () => DFO });
    await vi.advanceTimersByTimeAsync(FINFISH_FEED_MS);
    vi.useRealTimers();
    expect(await slow).toEqual(shut);
  });
  it("(T2088) a day the water is closed to this angler says who may not fish and when, never that it is closed; to another angler it is an open day", async () => {
    // below Limonite Creek: nobody from outside Canada without a guide on Fridays, Saturdays and Sundays, Jul 24-May 31 (Jan 1, 2027 is a Friday)
    const low = { lat: 54.543239, lon: -128.481069 }, days = ["2026-12-31", "2027-01-01", "2027-01-03", "2027-01-04"];
    expect(await at(ZYMOETZ, low, days, loader, { age: "adult", residency: "non_resident_alien" })).toEqual({ "2027-01-01": [LOW], "2027-01-03": [LOW] });
    // on the zones' border (Limonite Creek) the spot can be on either: both sentences, once each
    expect(await at(ZYMOETZ, { lat: 54.4988, lon: -127.96 }, ["2026-12-25"], loader, { age: "adult", residency: "non_resident_alien" })).toEqual({ "2026-12-25": [LOW, HIGH] });
    for (const residency of ["resident", "non_resident"] as const) expect(await at(ZYMOETZ, low, days, loader, { age: "adult", residency })).toEqual({});
  });
  it("(T2088) a lake for young and disabled anglers, all year (Idlewild Lake): every day is so for an adult, and open to a child", async () => {
    // no fixture release holds such a water: the Zymoetz's visitors' closure is given the book's own `closed_to` of one
    const real = await loadRegsStore(loader), rules = new Map([...await real.rules()].map(([ix, r]) => [ix, r.export.fields.closed_to
      ? { ...r, export: { ...r.export, fields: { ...r.export.fields, closed_to: { age: ["16_plus"] } } } } : r]));
    const youth = new Proxy(real, { get: (t, k) => { const v = k === "rules" ? async () => rules : Reflect.get(t, k, t) as unknown; return typeof v === "function" ? v.bind(t) as unknown : v; } });
    const ask = async (age: Who["age"]) => closedDaysAt(loader, youth, { item: ZYMOETZ, lat: 54.543239, lon: -128.481069 }, ["2027-01-01"], { age, residency: "resident" }, null);
    expect([await ask("adult"), await ask("u16")].map((r) => [...(r as ClosedDays)].map(([d, x]) => [d, said(x)]))).toEqual([[["2027-01-01", [LOW]]], []]);
  });
  it("(T2088) after the book's last day no day is judged by it: not closed, and not one that may be marked; through that day it is", async () => {
    const all = { lat: 49.19, lon: -121.6529 }, days = ["2027-03-30", "2027-03-31", "2027-04-01", "2027-04-02"];   // closed all year
    expect(await at(WAHLEACH, all, days, loader, ADULT, "2027-03-31"))
      .toEqual({ "2027-03-30": "closed", "2027-03-31": "closed", "2027-04-01": "partly", "2027-04-02": "partly" });
    const open = { lat: 49.283, lon: -121.6182 };
    expect(await at(WAHLEACH, open, days, loader, ADULT, "2027-03-31")).toEqual({ "2027-04-01": "partly", "2027-04-02": "partly" });
  });
  it("a water the release does not hold: there are no rules to ask", async () => {
    expect(await at("gnis:404", { lat: 49, lon: -122 }, ["2027-06-01"])).toBe("none");
  });
});

describe("useSpotRules", () => {
  const spot = (over: Partial<Spot> = {}) => ({ id: "s", item: VEDDER, lat: 49.0974, lon: -121.9658, visits: [{}], ...over }) as unknown as Spot;
  it("nothing is known until it is read, then the days; a spot with no water kept, or no visit, asks nothing", async () => {
    const { result } = renderHook(() => useSpotRules(loader as never, spot()));
    expect(result.current).toBe("unknown");
    await waitFor(() => expect(typeof result.current).toBe("object"));
    expect([...(result.current as ReadonlyMap<string, string>).keys()].every((d) => likeDays(Date.now()).includes(d))).toBe(true);
    for (const over of [{ item: null }, { visits: [] }]) expect(renderHook(() => useSpotRules(loader as never, spot(over))).result.current).toBe("none");
    expect(renderHook(() => useSpotRules(null, spot())).result.current).toBe("none");
  });
  it("(T2088) the hook asks with the release's own last day: once it is past, no coming day is judged by its rules", async () => {
    const ended = { ...loader, release: "ended", manifest: { ...loader.manifest, regulations: { ...loader.manifest.regulations, valid_until: "2020-03-31" } } };
    const { result } = renderHook(() => useSpotRules(ended as never, spot()));
    await waitFor(() => expect(typeof result.current).toBe("object"));
    expect([...(result.current as ReadonlyMap<string, string>)]).toEqual(likeDays(Date.now()).map((d) => [d, "partly"]));
  });
  it("a read that fails is reported and leaves it unknown: never taken for open", async () => {
    const seen: unknown[] = [];
    const undo = setFailureSink((e) => { seen.push(e); });
    const broken = { ...loader, manifest: loader.manifest, release: "broken", db: () => Promise.reject(new Error("damaged")) };
    const { result } = renderHook(() => useSpotRules(broken as never, spot()));
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect([result.current, seen.length > 0]).toEqual(["unknown", true]);
    undo();
  });
});
