/**
 * (T2035) The coming days a saved spot's water is closed to all fishing, on the regs fixture release: the Regulations page's own answer
 * for each part the spot can be on.
 * MUTATION: `partsBySpot` -> every part (the Nitinat above its closed stretches is no longer open); the closed-all-year filter off
 * (nothing is ever sure on a river with one such side channel); `n === shut.length` -> `n > 0` ("partly" said as closed).
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { likeDays, setFailureSink } from "@app/core";
import { openRegsFixture } from "@app/data/release/node";
import type { Spot } from "@app/data/spots";
import { loadRegsStore } from "./regs";
import { closedDaysAt, useSpotRules } from "./spotRules";

const ADULT = { age: "adult", residency: "resident" } as const;
const VEDDER = "gnis:3062", NITINAT = "gnis:23318", WAHLEACH = "gnis:22472";
const loader = openRegsFixture();
const at = async (item: string, spot: { lat: number; lon: number }, dates: string[]) => {
  const r = await closedDaysAt(loader, await loadRegsStore(loader), { item, ...spot }, dates, ADULT);
  return typeof r === "string" ? r : Object.fromEntries(r);
};

afterEach(cleanup);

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
