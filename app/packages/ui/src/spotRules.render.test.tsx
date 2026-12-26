/**
 * (T2035) The coming days a saved spot's water is closed to all fishing, on the regs fixture release: the Regulations page's own answer
 * for each part the spot can be on.
 * MUTATION: `partsBySpot` -> every part (the Nitinat above its closed stretches is no longer open); the closed-all-year filter off
 * (nothing is ever sure on a river with one such side channel); a part with no rules left out (a tidal spot is closed by the rules upstream);
 * DFO's closure not asked; no answer from the device while the feed is slow; `n === shut.length` -> `n > 0` ("partly" said as closed).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { likeDays, setFailureSink, type SalmonFacts } from "@app/core";
import { openRegsFixture } from "@app/data/release/node";
import type { Spot } from "@app/data/spots";
import { FINFISH_FEED_MS, loadRegsStore } from "./regs";
import { closedDaysAt, useSpotRules } from "./spotRules";

const ADULT = { age: "adult", residency: "resident" } as const;
const VEDDER = "gnis:3062", NITINAT = "gnis:23318", WAHLEACH = "gnis:22472", COQUITLAM = "gnis:19986", PEACE = "gnis:14619";
const loader = openRegsFixture();
const at = async (item: string, spot: { lat: number; lon: number }, dates: string[], of: Parameters<typeof closedDaysAt>[0] = loader) => {
  const r = await closedDaysAt(of, await loadRegsStore(loader), { item, ...spot }, dates, ADULT);
  return typeof r === "string" ? r : Object.fromEntries(r);
};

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
