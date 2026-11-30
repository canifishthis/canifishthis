import { describe, expect, it, vi } from "vitest";
import type { Spot, Visit } from "@app/data/spots";

const captured = vi.hoisted(() => ({ visit: null as unknown }));
vi.mock("@app/data/spots", async (orig) => ({ ...(await orig<typeof import("@app/data/spots")>()), captureVisit: async () => captured.visit }));
const { rereadVisit } = await import("./visits");

const rec = (over: Partial<Visit> = {}): Visit => ({ id: "v", visitedAt: 1, createdAt: 1, notes: "mine", photos: ["photos/v-1.jpg"], reading: null,
  weather: { tempC: 1, windKph: null, windDir: null, rain3h: null, pressureHpa: null, code: null, window: null, at: "2026-11-28T08:00" },
  trace: null, panel: null, rating: 3, clarity: 2, ...over });
const spot: Spot = { id: "s", createdAt: 1, updatedAt: 1, lat: 1, lon: 1, item: null, waterName: null, title: "", about: "", folder: null, visits: [rec()] };

describe("rereadVisit", () => {
  it("replaces the record for the new day and keeps the visit's own notes, photos and ratings", async () => {
    captured.visit = rec({ id: "new", weather: { tempC: 9, windKph: null, windDir: null, rain3h: null, pressureHpa: null, code: null, window: null, at: "2026-11-26T08:00" } });
    const r = await rereadVisit(spot, "v", 5, { source: {} as never });
    expect(r.ok).toBe(true);
    expect(r.spot.visits[0]).toMatchObject({ id: "v", visitedAt: 5, notes: "mine", photos: ["photos/v-1.jpg"], rating: 3, clarity: 2, weather: { tempC: 9 } });
  });
  it("finding no weather at all (offline) keeps the OLD record, moves the day, and says it was not read", async () => {
    captured.visit = rec({ id: "new", weather: null, leadUp: null });
    const r = await rereadVisit(spot, "v", 5, { source: {} as never });
    expect(r.ok).toBe(false);
    expect(r.spot.visits[0]).toMatchObject({ visitedAt: 5, weather: { tempC: 1 } });
  });
});
