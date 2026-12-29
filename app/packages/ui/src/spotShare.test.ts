/** (T1572) What a spot's share link holds: the spot's own facts, its visits only on request, never a photo or a frozen record. */
import { describe, expect, it } from "vitest";
import { SITE_ORIGIN, parseSpotLink } from "@app/core";
import type { Spot } from "@app/data/spots";
import { sharedSpotOf, spotShareLink } from "./spotShare";

const visit = (id: string, visitedAt: number, extra: object = {}) => ({ id, visitedAt, createdAt: visitedAt, notes: `n-${id}`, photos: ["photos/a.jpg"], rating: 4, clarity: 2,
  reading: { station: "08MH001", discharge: 12, level: null, percentile: 50, at: null }, weather: { secret: "weather" }, trace: null, panel: null, ...extra });
const SPOT = { id: "s1", createdAt: Date.UTC(2026, 11, 14, 20), updatedAt: 0, lat: 49.0962, lon: -121.9651, item: "gnis:3062", waterName: "Vedder River", title: "Bar", about: "Gate.",
  parking: { lat: 49.1, lon: -121.9 }, folder: null, gauge: null, visits: [visit("a", 1_765_000_000_000), visit("b", 1_766_000_000_000)] } as unknown as Spot;

describe("the spot's share link", () => {
  it("without visits: the place, name, note, day, parking and water, and the station of its latest visit", () => {
    expect(sharedSpotOf(SPOT, false)).toEqual({ lat: 49.0962, lon: -121.9651, name: "Bar", note: "Gate.", date: "2026-12-14", parking: { lat: 49.1, lon: -121.9 },
                                                item: "gnis:3062", waterName: "Vedder River", station: "08MH001", visits: [] });
    const r = parseSpotLink(spotShareLink(SPOT, false));
    expect(r.ok && r.spot.visits).toEqual([]);
    expect(spotShareLink(SPOT, false).startsWith(`${SITE_ORIGIN}/spot/#v1.`)).toBe(true);
  });
  it("with visits: each one's day, stars, clarity and notes, and nothing else of it", () => {
    const r = parseSpotLink(spotShareLink(SPOT, true));
    expect(r.ok && r.spot.visits).toEqual([{ at: 1_765_000_000_000, rating: 4, clarity: 2, notes: "n-a" }, { at: 1_766_000_000_000, rating: 4, clarity: 2, notes: "n-b" }]);
    expect(spotShareLink(SPOT, true)).not.toMatch(/photo|secret/);
    expect(JSON.stringify(sharedSpotOf(SPOT, true))).not.toMatch(/photos|weather|secret|discharge/);
  });
  it("(T2118) says that the water is much smaller than its gauge's river: the kept gauge's warning, else the visit's the station is from", () => {
    const small = (gauge: object | null, extra: object) => sharedSpotOf({ ...SPOT, gauge, visits: [visit("a", 1_765_000_000_000, extra)] } as unknown as Spot, false).smallWater;
    expect([small(null, { smallWater: "x" }), small(null, {}), small({ station: "08XX999", smallWater: "x" }, {}), small({ station: "08XX999" }, { smallWater: "x" })])
      .toEqual([true, undefined, true, undefined]);
  });
  it("a spot with no title is named by its water; its own gauge wins over a visit's", () => {
    const s = { ...SPOT, title: "", gauge: { members: null, station: "08XX999", trace: null } } as unknown as Spot;
    expect(sharedSpotOf(s, false)).toMatchObject({ name: "Vedder River", station: "08XX999" });
  });
});
