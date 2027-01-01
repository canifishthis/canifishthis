/**
 * T294 / T1317: a spot holds every visit (`spot.visits`, the first included); each visit reads as a spot and is written
 * back alone; a visit removed takes its photos; a refresh fills each visit as of its own day; a new visit is read the way
 * a spot is. The conversion of an older app's spots is `migrate.test.ts`.
 */
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { leadUpDays, percentileInBand, setFailureSink, type Band } from "@app/core";
import { panelOfAnswer, savedGauges } from "./dayFlow";
import { openSpotsWith, type SpotsFs } from "./core";
import { captureSpot } from "./capture";
import { openMeteo } from "./weather";
import { flowHoursOfOtherDay, refreshSpot, needsRefresh, refreshReason, spotWantsRefresh } from "./refresh";
import { visitConditions } from "./likeVisit";
import { spotFromSharedLink } from "./sharedSpot";
import { spotRowLines } from "./words";
import { addVisit, captureVisit, latestVisitId, onVisit, rateVisit, removeVisit, rereadVisitRecord, withRereadRecord, spotOf, spotOnly, spotVisits,
         visitIdOf, visitSpot, withVisit } from "./visits";
import { allPhotos } from "./photos";
import { answerFrom } from "../panel";
import type { Aged, Panel, WaterSource, SectionId, Series, StationId } from "../index";
import type { Spot, Visit, VisitSpot } from "./model";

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

const T = (d: number, h = 9) => new Date(2026, 9, d, h).getTime();
/** A stored spot of one visit (its id the spot's, as a converted or newly captured spot's first visit). */
const VISIT1: Visit = {
  id: "s1", createdAt: T(12, 18), visitedAt: T(12, 8), notes: "", rating: null, clarity: null,
  photos: ["photos/s1-1.jpg", "photos/s1-2-abc.jpg"],
  reading: { station: "08MH001", discharge: 41.2, level: null, parameter: "discharge", percentile: 0.42, at: new Date(T(12, 8)).toISOString() },
  weather: { tempC: 14, windKph: 9, windDir: 250, rain3h: 0, pressureHpa: 1012, code: 2, at: new Date(T(12, 8)).toISOString(), window: null },
  trace: { station: "08MH001", stationName: "Vedder", trust: "good", reaches: 3, metres: 1200, reachMagnitude: 4,
           gaugeMagnitude: 4, lon: -121.9, lat: 49.1 } as unknown as Visit["trace"],
  panel: null,
  leadUp: { weather: null, station: "08MH001", gauge: null },
};
const OLD: Spot = {
  id: "s1", createdAt: T(12, 18), updatedAt: T(13), lat: 49.0985, lon: -121.9585,
  item: "gnis:3062" as Spot["item"], waterName: "Vedder River", title: "Bridge pool", about: "Two on a bead.",
  folder: null, visits: [VISIT1],
};
const later = (id: string, visitedAt: number, over: Partial<Visit> = {}): Visit => ({
  id, createdAt: visitedAt, visitedAt, rating: null, clarity: null, notes: "", photos: [], reading: null, weather: null,
  trace: null, panel: null, leadUp: { weather: [], station: null, gauge: null }, ...over });

describe("a spot read as one visit", () => {
  it("is the spot's facts with that visit's record; written back unchanged it is the same spot", () => {
    const v = visitSpot(OLD, "s1");
    const { id: _id, ...record } = VISIT1;
    expect(v).toEqual({ id: "s1", updatedAt: T(13), lat: 49.0985, lon: -121.9585, item: "gnis:3062", waterName: "Vedder River",
                        title: "Bridge pool", about: "Two on a bead.", folder: null, ...record, visitId: "s1" });
    expect(withVisit(OLD, v.visitId, v)).toEqual(OLD);
  });

  it("a capture's draft is a spot of one visit (`spotOf`), and reads back as itself", () => {
    const v = visitSpot(OLD, "s1");
    expect(spotOf(v)).toEqual({ ...OLD, createdAt: VISIT1.createdAt });
    expect(visitSpot(spotOf(v), "s1")).toEqual(v);
  });
});

describe("visits on a spot", () => {
  const two = addVisit(OLD, later("v1", T(20), { notes: "Slow.", rating: 2, photos: ["photos/v1-1.jpg"] }), T(21));

  it("(T1700) a visit saved again under its own id replaces the first: a save tried twice is one visit", () => {
    const again = addVisit(two, later("v1", T(20), { notes: "Slow, then two fish." }), T(22));
    expect(again.visits.map((v) => [v.id, v.notes])).toEqual(two.visits.map((v) => [v.id, v.id === "v1" ? "Slow, then two fish." : v.notes]));
  });

  it("lists oldest first and opens on the latest; each reads as a spot with its own record and the spot's place", () => {
    expect(spotVisits(two).map((v) => v.id)).toEqual(["s1", "v1"]);
    expect(latestVisitId(two)).toBe("v1");
    const v = visitSpot(two, "v1");
    expect([v.visitId, v.id, v.title, v.lat, v.notes, v.rating, v.visitedAt, v.reading]).toEqual(
      ["v1", "s1", "Bridge pool", 49.0985, "Slow.", 2, T(20), null]);
    expect(v).not.toHaveProperty("visits");
    expect(v).not.toHaveProperty("dayFlow");                // the first visit's optional fields never leak through
    expect(visitIdOf(v)).toBe("v1");
    expect(visitSpot(two, "gone").visitId).toBe("v1");      // an unknown id reads as the latest
  });

  it("rates one visit, clears it with null, refuses a non-rating; the others are untouched", () => {
    const r = rateVisit(two, "s1", 5, T(22));
    expect([r.visits[0]!.rating, r.visits[1]!.rating, r.updatedAt]).toEqual([5, 2, T(22)]);
    expect(rateVisit(r, "s1", null).visits[0]!.rating).toBeNull();
    expect(rateVisit(two, "v1", 9).visits[1]!.rating).toBeNull();
  });

  it("writes an edit back to that visit alone", () => {
    const e = withVisit(two, "v1", { ...visitSpot(two, "v1"), notes: "Slow, then two late.", title: "ignored", about: "x" });
    expect([e.about, e.visits[0]!.notes, e.visits[1]!.notes, e.title]).toEqual(["Two on a bead.", "", "Slow, then two late.", "Bridge pool"]);
    expect(withVisit(two, "gone", visitSpot(two, "v1"))).toBe(two);   // removed meanwhile: never brought back
  });

  it("removes any visit, the first too, with nothing moved", () => {
    expect(removeVisit(two, "v1", T(22)).visits.map((v) => v.id)).toEqual(["s1"]);
    const p = removeVisit(two, "s1", T(22));
    expect([p.id, p.about, p.updatedAt, p.visits]).toEqual(["s1", "Two on a bead.", T(22), [two.visits[1]]]);
    expect(p).not.toHaveProperty("gauge");                 // another visit still reads the water
    expect(removeVisit(OLD, "gone")).toBe(OLD);
  });

  it("(T1317 E) removes the LAST visit too: the spot stays, with no visit, and keeps what a later visit reads the water through", () => {
    const p = removeVisit(OLD, "s1", T(22));
    const { visits: _v, updatedAt: _u, ...facts } = OLD;
    expect(p).toEqual({ ...facts, updatedAt: T(22), visits: [],
                        gauge: { members: null, station: "08MH001", trace: VISIT1.trace } });
    expect([latestVisitId(p), spotVisits(p)]).toEqual([null, []]);
    expect(() => visitSpot(p, null)).toThrow("visitSpot: spot s1 has no visit to be read as");
    expect(() => visitIdOf(p)).toThrow("has no visit");
    // a gauge already kept is never replaced
    const kept = { members: PANEL, station: "08XX001", trace: null };
    expect(removeVisit({ ...OLD, gauge: kept }, "s1", T(22)).gauge).toBe(kept);
  });

  it("the store deletes the photos of a removed visit, and every visit's photos with the spot", async () => {
    const removed: string[] = [];
    const store = openSpotsWith(memFs(), "s.json", Date.now, { remove: async (r) => { removed.push(r); } });
    await store.put(two);
    expect(allPhotos(two)).toEqual(["photos/s1-1.jpg", "photos/s1-2-abc.jpg", "photos/v1-1.jpg"]);
    await store.put(removeVisit(two, "v1"));
    expect(removed).toEqual(["photos/v1-1.jpg"]);
    await store.remove("s1");
    expect(removed).toEqual(["photos/v1-1.jpg", "photos/s1-1.jpg", "photos/s1-2-abc.jpg"]);
  });

  it("onVisit changes one visit through a function written for a spot", async () => {
    const s = await onVisit(two, "v1", async (v) => ({ ...v, notes: "changed" }));
    expect([s.visits[0]!.notes, s.visits[1]!.notes]).toEqual(["", "changed"]);
    expect(await onVisit(two, "v1", async (v) => v)).toBe(two);
    // (T1317 E) a visit removed meanwhile, the spot's last too: nothing asked, nothing written to another visit, no throw
    const asked: string[] = [];
    const change = async (v: VisitSpot) => { asked.push(v.visitId); return { ...v, notes: "changed" }; };
    expect(await onVisit(two, "gone", change)).toBe(two);
    const bare = removeVisit(OLD, "s1");
    expect([await onVisit(bare, "s1", change), asked]).toEqual([bare, []]);
  });
});

describe("(T1317) what the conversion carried survives every write", () => {
  const KEPT = { mood: "great", n: [1, { x: 2 }] }, VKEPT = { notes: 7, extra: { y: [3] } };
  const carried: Spot = { ...OLD, kept: KEPT, visits: [{ ...VISIT1, visitKept: VKEPT }, later("v1", T(20), { weather: null, visitKept: { z: 1 } })] };
  const keys = (s: Spot) => [s.kept, s.visits.map((v) => v.visitKept)];

  it("an edit, a rating, a refresh and a spot read as a visit and back keep `kept` and `visitKept` whole", async () => {
    expect(visitSpot(carried, "s1").visitKept).toEqual(VKEPT);
    expect(visitSpot(carried, "s1").kept).toEqual(KEPT);
    const edited = withVisit(carried, "s1", { ...visitSpot(carried, "s1"), notes: "edited" });
    const rated = rateVisit(edited, "v1", 4, T(22));
    const refreshed = await refreshSpot(rated, { at: async () => ({ tempC: 3 }) as never });
    for (const s of [edited, rated, refreshed]) expect(keys(s)).toEqual([KEPT, [VKEPT, { z: 1 }]]);
    expect(refreshed.visits[1]!.weather).toEqual({ tempC: 3 });
    expect(keys(spotOf(visitSpot(carried, "s1")))).toEqual([KEPT, [VKEPT]]);
  });
});

describe("a refresh fills each visit as of its own day", () => {
  it("asks the weather for the later visit's own instant and writes it to that visit only", async () => {
    const s = addVisit({ ...OLD, visits: [{ ...VISIT1, leadUp: { weather: [], station: null, gauge: null } }] },
                       later("v1", T(20, 7), { weather: null }), T(21));
    expect(needsRefresh(s)).toBe(true);
    expect(needsRefresh(visitSpot(s, "s1"))).toBe(false);   // read as one visit: that visit's own state
    expect(refreshReason(visitSpot(s, "v1"))).toMatch(/No weather/);
    const asked: number[] = [];
    const got = await refreshSpot(s, { at: async (_a, _b, when) => { asked.push(when.getTime()); return { tempC: 3 } as never; } });
    expect(asked).toEqual([T(20, 7)]);
    expect([got.visits[0]!.weather, got.visits[1]!.weather]).toEqual([VISIT1.weather, { tempC: 3 }]);
    expect(needsRefresh(got)).toBe(false);
  });
});

// ——— a new visit, read the way a spot is captured (fixtures as capture.tripday.test.ts) ———
const BAND: Band = [10, 20, 40, 60, 100];
const NOW = new Date(2026, 9, 23, 12).getTime();
function yearOf(values: Record<string, number>): Aged<Series> {
  const doy = (d: string) => Math.round((Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))
    - Date.UTC(+d.slice(0, 4), 0, 1)) / 86_400_000);
  const v: (number | null)[] = Array.from({ length: 366 }, () => null);
  for (const [d, x] of Object.entries(values)) v[doy(d)] = x;
  return { fetchedAt: NOW, value: { step: "1d", from: "2026-01-01", parameter: "discharge", at: [], values: v,
                                    band: v.map(() => BAND), now: null, forecast: null, forecasts: [],
                                    priorYears: [] } as unknown as Series };
}
const PANEL: Panel = { areaKm2: 40, members: ["08MH001", "08MH999"].map((station) => (
  { station: station as StationId, role: "up" as const, areaKm2: 60, years: { discharge: 40, level: 40 },
    regulated: false, sameRiver: true })) };
const LIVE = { stations: { "08MH001": { percentile: 0.05, discharge: 0.05, parameter: "discharge" as const },
                           "08MH999": { percentile: 0.05, discharge: 0.05, parameter: "discharge" as const } } };
const DAYS: Record<string, Record<string, number>> = { "08MH001": { "2026-10-20": 30 }, "08MH999": { "2026-10-20": 60 } };
const gaugeNow = vi.fn(async () => ({ fetchedAt: NOW, value: { discharge: 11.2, level: 1.38, parameter: "discharge",
  percentile: 0.05, at: new Date(2026, 9, 23, 11, 20).toISOString() } }) as never);
const SRC = {
  panelsFor: async () => new Map([[1 as SectionId, PANEL]]), lakeStationsFor: async () => new Map(),
  gaugeForSection: async () => null, traceToGauge: async () => [],
  gaugeParameters: async () => ["discharge", "level"], gaugeSeries: async (st: string) => yearOf(DAYS[st] ?? {}), gaugeNow,
} as unknown as WaterSource;
const sky = { at: async () => ({ tempC: 9 }) as never, days: async () => null };

describe("captureVisit — a new visit to a saved spot", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); });   // two saves compared whole: one clock (`unpublished` holds when it was asked)
  afterEach(() => { vi.useRealTimers(); });
  const saved = () => captureSpot({ source: SRC, weather: sky, at: { lat: 49.1, lon: -121.96 }, item: null,
    section: 1 as SectionId, waterName: "Chilliwack River", title: "", now: NOW, visitedAt: NOW,
    feed: { index: async () => LIVE }, id: () => "s1" }).then(spotOf);

  it("(T1317 E) a spot saved with no visit (`spotOnly`): the spot's facts, no day's record, and what a later visit reads", async () => {
    const read = await captureSpot({ source: SRC, weather: sky, at: { lat: 49.1, lon: -121.96 }, item: null,
      section: 1 as SectionId, waterName: "Chilliwack River", title: "", now: NOW, visitedAt: NOW,
      feed: { index: async () => LIVE }, id: () => "s1" });
    const bare = spotOnly({ ...read, smallWater: "Small next to its gauge." });
    expect(bare).toEqual({ id: "s1", createdAt: NOW, updatedAt: NOW, lat: 49.1, lon: -121.96, item: null, waterName: "Chilliwack River",
                           title: "Chilliwack River", about: "", folder: null, visits: [],
                           gauge: { members: panelOfAnswer(read.panel!), station: "08MH001", trace: read.trace, smallWater: "Small next to its gauge." } });
    // its first visit reads the water through it, as a visit to a spot saved with its visit reads it through that visit
    const v = await captureVisit(bare, { source: SRC, weather: sky, feed: { index: async () => LIVE }, now: NOW, id: () => "v1" });
    const w = await captureVisit(await saved(), { source: SRC, weather: sky, feed: { index: async () => LIVE }, now: NOW, id: () => "v1" });
    expect(v).toEqual({ ...w, smallWater: "Small next to its gauge." });
    expect(v.reading).toMatchObject({ station: "08MH001", discharge: 11.2 });
    expect(v.panel).toEqual(answerFrom(PANEL, LIVE, "discharge"));
  });

  it("(T1317 E) a spot with no visit and no gauge: the visit is read with none, and that is reported", async () => {
    const reported: unknown[] = [];
    const stop = setFailureSink((e) => { reported.push(e); });
    const { visits: _v, ...facts } = await saved();
    const v = await captureVisit({ ...facts, visits: [] }, { source: SRC, weather: sky, feed: { index: async () => LIVE }, now: NOW, id: () => "v1" });
    stop();
    expect([v.reading, v.panel, v.trace]).toEqual([null, null, null]);
    expect(reported.map((e) => (e as Error).message)).toEqual(
      ["captureVisit: spot s1: it has no visit and no gauge, so the new visit's gauge could not be read"]);
  });

  it("(T1317 E) a gauge none of ours wrote (a station that is not text): the visit holds no gauge, and that is reported", async () => {
    const reported: unknown[] = [];
    const stop = setFailureSink((e) => { reported.push(e); });
    const odd = { ...(await saved()), gauge: { members: null, station: 7, trace: null } } as unknown as Spot;
    const v = await captureVisit(odd, { source: SRC, weather: sky, feed: { index: async () => LIVE }, now: NOW, id: () => "v1" });
    stop();
    expect([v.reading, v.panel, v.trace]).toEqual([null, null, null]);
    expect(reported.map((e) => (e as Error).message)).toEqual(
      ["captureVisit: spot s1: its kept gauge is not one this app wrote, so the new visit's gauge could not be read"]);
  });

  it("(T1317 E) a spot holding both a gauge and visits (its last visit once removed): the GAUGE is read, never the visit", async () => {
    const spot = await saved();                                // its visit reads 08MH001
    const both: Spot = { ...spot, gauge: { members: null, station: "08XX999", trace: null } };
    const v = await captureVisit(both, { source: SRC, weather: sky, feed: { index: async () => LIVE }, now: NOW, id: () => "v1" });
    expect([v.reading?.station, v.panel]).toEqual(["08XX999", null]);
  });

  it("(T1317 E) saved offline (the panel pending): a later visit reads the same panel whether the spot kept its visit or skipped it", async () => {
    const offline = await captureSpot({ source: SRC, weather: sky, at: { lat: 49.1, lon: -121.96 }, item: null,
      section: 1 as SectionId, waterName: "Chilliwack River", title: "", now: NOW, visitedAt: NOW,
      feed: { index: async () => null }, id: () => "s1" });
    expect([offline.panel, offline.panelDay?.state]).toEqual([null, "pending"]);
    const input = { source: SRC, weather: sky, feed: { index: async () => LIVE }, now: NOW, id: () => "v1" };
    const kept = await captureVisit(spotOf(offline), input);
    const skipped = await captureVisit(spotOnly(offline), input);
    expect(kept.panel).toEqual(answerFrom(PANEL, LIVE, "discharge"));
    expect(skipped).toEqual(kept);
  });

  it("today: the live reading and the panel of the spot's own gauges, through answerFrom", async () => {
    const spot = await saved();
    const v = await captureVisit(spot, { source: SRC, weather: sky, feed: { index: async () => LIVE }, now: NOW, id: () => "v1" });
    expect([v.id, v.rating, v.notes, v.photos, v.visitedAt, v.weather]).toEqual(["v1", null, "", [], NOW, { tempC: 9 }]);
    expect(v.reading).toMatchObject({ station: "08MH001", discharge: 11.2, percentile: 0.05 });
    expect(v.panel).toEqual(spot.visits[0]!.panel);
    expect(v.panel).toEqual(answerFrom(PANEL, LIVE, "discharge"));
  });

  it("(T1317) carries the small-water warning of the visit made with the spot (the page showed it on every visit)", async () => {
    const spot = await saved();
    const warned: Spot = { ...spot, visits: [{ ...spot.visits[0]!, smallWater: "Small next to its gauge." }] };
    const v = await captureVisit(warned, { source: SRC, weather: sky, feed: { index: async () => LIVE }, now: NOW, id: () => "v1" });
    expect(v.smallWater).toBe("Small next to its gauge.");
    expect(v.clarity).toBeNull();
    expect(await captureVisit(spot, { source: SRC, weather: sky, now: NOW, id: () => "v1" })).not.toHaveProperty("smallWater");
  });

  it("(T1205) a reading not current by the clock (an offline phone's kept copy) is not frozen into the visit", async () => {
    const spot = await saved();
    const v = await captureVisit(spot, { source: SRC, weather: sky, feed: { index: async () => LIVE }, now: NOW + 9 * 3_600_000, id: () => "v3",
                                         visitedAt: NOW + 9 * 3_600_000 });
    expect(v.reading).toEqual({ station: "08MH001", discharge: null, level: null, percentile: null, at: null });
  });

  it("an earlier day: that day's record (Q161), never the live feed", async () => {
    const spot = await saved();
    const v = await captureVisit(spot, { source: SRC, weather: sky, feed: { index: async () => LIVE }, now: NOW,
                                         visitedAt: new Date(2026, 9, 20, 9, 30).getTime(), id: () => "v2" });
    expect(v.reading).toEqual({ station: "08MH001", discharge: null, level: null, percentile: null, at: null });
    expect(v.dayFlow).toMatchObject({ state: "filled", date: "2026-10-20", discharge: 30, percentile: percentileInBand(30, BAND) });
    expect(v.panelDay).toEqual({ state: "day", date: "2026-10-20" });
    expect(v.panel?.rows.map((r) => r.percentile)).toEqual([0.375, 0.75]);
  });
});

describe("(T310) parking is the spot's, notes and photos are each visit's", () => {
  const P = { lat: 49.1, lon: -121.96 };
  it("a stored spot with parking round-trips; every visit reads the same parking; a visit edit leaves it alone", async () => {
    const two: Spot = addVisit({ ...OLD, parking: P }, later("v2", T(20), { notes: "Second trip", photos: ["photos/v2-1.jpg"] }), T(21));
    const fs = memFs({ "s.json": JSON.stringify([two]) });
    const [loaded] = await openSpotsWith(fs, "s.json").list();
    expect(loaded).toEqual(two);
    expect(visitSpot(loaded!, "v2").parking).toEqual(P);
    expect(visitSpot(loaded!, "v2").notes).toBe("Second trip");
    expect(visitSpot(loaded!, "s1").photos).toEqual(VISIT1.photos);
    const edited = withVisit(loaded!, "v2", { ...visitSpot(loaded!, "v2"), notes: "Edited", parking: { lat: 1, lon: 1 } });
    expect(edited.parking).toEqual(P);
    expect(spotVisits(edited).find((v) => v.id === "v2")!.notes).toBe("Edited");
    expect("parking" in spotVisits(edited)[0]!).toBe(false);                 // not a visit field: never copied into one
  });
});

describe("rereadVisitRecord — a visit's day was changed (T1317 review)", () => {
  const saved = () => captureSpot({ source: SRC, weather: sky, at: { lat: 49.1, lon: -121.96 }, item: null,
    section: 1 as SectionId, waterName: "Chilliwack River", title: "", now: NOW, visitedAt: NOW,
    feed: { index: async () => LIVE }, id: () => "s1" }).then(spotOf);
  const mine = async () => { const s = await saved(); const v = s.visits[0]!; return { ...s, visits: [{ ...v, notes: "mine", rating: 3, clarity: 2, photos: ["photos/s1-1.jpg"] }] }; };

  it("replaces the record for the new day and keeps the visit's id, notes, photos and ratings", async () => {
    const spot = await mine();
    const day = NOW - 86_400_000;
    const r = await rereadVisitRecord(spot, "s1", { source: SRC, weather: { at: async () => ({ tempC: 2 }) as never, days: async () => [] }, visitedAt: day, now: NOW });
    expect(r.ok).toBe(true);
    expect(r.spot.visits[0]).toMatchObject({ id: "s1", visitedAt: day, notes: "mine", rating: 3, clarity: 2, photos: ["photos/s1-1.jpg"], weather: { tempC: 2 } });
  });

  it("reading no weather at all (offline) keeps the OLD record with the new day, and says it was not read", async () => {
    const spot = await mine();
    const day = NOW - 86_400_000;
    const r = await rereadVisitRecord(spot, "s1", { source: SRC, weather: { at: async () => null as never, days: async () => null }, visitedAt: day, now: NOW });
    expect(r.ok).toBe(false);
    expect(r.spot.visits[0]).toMatchObject({ visitedAt: day, weather: spot.visits[0]!.weather });
  });

  it("(T1658) the read's record goes onto the spot as it is now: a visit removed, or moved to another day, meanwhile is left alone", async () => {
    const spot = await mine();
    const day = NOW - 86_400_000;
    const at = (s: Spot, over: Partial<Spot["visits"][number]>) => ({ ...s, visits: [{ ...s.visits[0]!, ...over }] });
    const r = await rereadVisitRecord(spot, "s1", { source: SRC, weather: { at: async () => ({ tempC: 2 }) as never, days: async () => [] }, visitedAt: day, now: NOW });
    const now = at(spot, { visitedAt: day, notes: "newer", photos: ["photos/s1-1.jpg", "photos/s1-2.jpg"] });
    expect(withRereadRecord(now, r.spot, "s1", day).visits[0]).toEqual({ ...r.spot.visits[0]!, notes: "newer", photos: ["photos/s1-1.jpg", "photos/s1-2.jpg"] });
    const gone = { ...now, visits: [] }, moved = at(now, { visitedAt: day - 86_400_000 });
    expect(withRereadRecord(gone, r.spot, "s1", day)).toBe(gone);
    expect(withRereadRecord(moved, r.spot, "s1", day)).toBe(moved);
  });
});

describe("(T1701) a visit whose day was changed holds nothing of the day it had", () => {
  const H = 3_600_000, DAY = 24 * H;
  const iso = (t: number) => new Date(t).toISOString();
  const hours = (at: number, q: number) => ({ station: "08MH001", before: { at: iso(at - H), discharge: q - 1 },
    at: { at: iso(at), discharge: q }, after: { at: iso(at + H), discharge: q + 1 } });
  /** every day's weather is the day's own: `rain` mm a day, unless the line is down */
  const wx = (rain: number, up = true) => ({
    at: async (_a: number, _b: number, when: Date) => (up ? { tempC: 5, at: iso(when.getTime()).slice(0, 16), window: null } as never : null as never),
    days: async (_a: number, _b: number, days: readonly string[]) =>
      (up ? days.map((date) => ({ date, maxC: 9, minC: 1, precipMm: rain, windMaxKph: 5, code: 3, cloudPct: 50, pressureHpa: 1010 })) : null) });
  /** a spot saved for an earlier day (so its reading is not the day's), with 30 mm a day behind it */
  const saved = async () => {
    const s = spotOf(await captureSpot({ source: SRC, weather: wx(30), at: { lat: 49.1, lon: -121.96 }, item: null, section: 1 as SectionId,
      waterName: "Chilliwack River", title: "", now: NOW, visitedAt: NOW - 3 * DAY, feed: { index: async () => LIVE }, id: () => "s1" }));
    return { ...s, visits: [{ ...s.visits[0]!, notes: "mine", flowHours: hours(NOW - 3 * DAY, 30) }] } as Spot;
  };
  const visit = (s: Spot) => visitSpot(s, "s1");

  it("read again: the flow hours go with the rest of the record", async () => {
    const r = await rereadVisitRecord(await saved(), "s1", { source: SRC, weather: wx(0), visitedAt: NOW - 10 * DAY, now: NOW });
    expect([r.ok, visit(r.spot).flowHours, visit(r.spot).notes]).toEqual([true, undefined, "mine"]);
  });

  it("moved offline: not compared with the coming days, and read again by the refresh when back online", async () => {
    const r = await rereadVisitRecord(await saved(), "s1", { source: SRC, weather: wx(0, false), visitedAt: NOW - 5 * DAY, now: NOW });
    expect(r.ok).toBe(false);
    expect(visitConditions(visit(r.spot))).toEqual({ flow: null, tempC: null, rainMm: null, windKph: null, cloudPct: null, pressureHpa: null });
    expect(spotWantsRefresh(r.spot, NOW)).toBe(true);
    const got = await refreshSpot(r.spot, wx(0), SRC, { index: async () => LIVE });
    expect([visitConditions(visit(got)).rainMm, visit(got).leadUp!.weather!.map((d) => d.date), visit(got).notes, got.visits.length])
      .toEqual([0, leadUpDays(NOW - 5 * DAY), "mine", 1]);
    // the line still down: the record is kept as it was
    expect(visit(await refreshSpot(r.spot, wx(0, false), SRC)).weather).toEqual(visit(r.spot).weather);
  });

  it("(T2086) moved to a day the weather service has no values for yet: the old day's weather goes, and the new day's is asked for again", async () => {
    // the weather service reads the clock itself: two days after the trip, whatever day the test runs (past 92 its empty answer is settled)
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    onTestFinished(() => { vi.useRealTimers(); });
    const DAY_NEW = NOW - 2 * DAY, time = [-1, 0, 1].map((k) => iso(Math.round(DAY_NEW / H) * H + k * H).slice(0, 16)), none = [null, null, null];
    const empty = openMeteo((async () => ({ ok: true, json: async () => ({ hourly: { time, temperature_2m: none, rain: none, cloud_cover: none } }) })) as never);
    const r = await rereadVisitRecord(await saved(), "s1", { source: SRC, weather: { ...wx(0), at: empty.at }, visitedAt: DAY_NEW, now: NOW });
    expect([r.ok, visit(r.spot).weather, needsRefresh(r.spot)]).toEqual([true, null, true]);
    expect(visit(await refreshSpot(r.spot, wx(0), SRC)).weather).toMatchObject({ tempC: 5, at: iso(DAY_NEW).slice(0, 16) });
  });

  it("never a visit whose reading was taken on its day, whatever its week says", async () => {
    const s = await captureSpot({ source: SRC, weather: wx(30), at: { lat: 49.1, lon: -121.96 }, item: null, section: 1 as SectionId,
      waterName: "Chilliwack River", title: "", now: NOW, visitedAt: NOW, feed: { index: async () => LIVE }, id: () => "s1" }).then(spotOf);
    const odd: Spot = { ...s, visits: [{ ...s.visits[0]!, leadUp: { ...s.visits[0]!.leadUp!, weather: await wx(30).days(0, 0, leadUpDays(NOW - DAY)) } }] };
    const got = await refreshSpot(odd, wx(0), SRC, { index: async () => LIVE });
    expect([visit(got).reading, visit(got).leadUp!.weather]).toEqual([visit(odd).reading, visit(odd).leadUp!.weather]);
  });

  it("flow hours kept from the old day by an earlier app are cleared by a refresh; a visit's own are not, a minute from midnight too", async () => {
    const s = await saved();
    const moved: Spot = { ...s, visits: [{ ...s.visits[0]!, flowHours: hours(NOW - 4 * DAY, 99) }] };
    expect([flowHoursOfOtherDay(visit(s)), flowHoursOfOtherDay(visit(moved)), spotWantsRefresh(moved, NOW)]).toEqual([false, true, true]);
    const got = visit(await refreshSpot(moved, wx(30), SRC));
    expect([got.flowHours?.at?.discharge ?? null, got.notes]).toEqual([null, "mine"]);
    const midnight = new Date(2026, 9, 20, 0, 1).getTime();
    expect(flowHoursOfOtherDay({ visitedAt: midnight, flowHours: hours(midnight - 5 * 60_000, 30) })).toBe(false);
  });
});

describe("(T1701) a visit that came with a share link is read from the spot's own gauge", () => {
  it("its flow and week are filled from the station the spot keeps, also when an earlier refresh settled it with none", async () => {
    const day = new Date(2026, 9, 21, 9).getTime();
    const spot = spotFromSharedLink({ v: 1, name: "Pool", note: "", lat: 49.1, lon: -121.96, station: "08MH001",
      visits: [{ at: day, stars: null, clarity: null, notes: "" }] } as never, NOW, () => "s1");
    const src = { ...SRC, gaugeSeries: async () => yearOf({ "2026-10-20": 30, "2026-10-21": 18 }) } as unknown as WaterSource;
    const id = spot.visits[0]!.id;
    const settled: Spot = { ...spot, visits: [{ ...spot.visits[0]!, leadUp: { weather: [], station: null, gauge: null } }] };
    for (const s of [spot, settled]) {
      expect(needsRefresh(s)).toBe(true);
      const v = visitSpot(await refreshSpot(s, sky, src), id);
      expect([v.leadUp?.station, v.leadUp?.gauge?.at(-1)?.discharge, v.dayFlow]).toMatchObject(["08MH001", 30, { state: "filled", discharge: 18 }]);
      expect(spotRowLines(v, NOW)[1]).not.toBe("No gauge");
    }
  });
});

it("(T1701) the list's word is the day's flow on a visit moved to a later day too", () => {
  const v = visitSpot({ ...OLD, visits: [later("v1", T(20), { createdAt: T(19), dayFlow: { state: "filled", station: "08MH001", date: "2026-10-20",
    discharge: 20, percentile: null, place: null, source: "feed", filledAt: NOW } })] }, "v1");
  expect(spotRowLines(v, NOW)[1]).toBe("20 m³/s");
});

it("(T1701) a visit moved to a later day with no line: the old day's reading is not this day's, in the list or on the page", () => {
  const reading = { station: "08MH001", discharge: 90, level: null, parameter: "discharge" as const, percentile: 0.95, at: new Date(T(20)).toISOString() };
  const at = (visitedAt: number, r: Visit["reading"] = reading) => visitSpot({ ...OLD, visits: [later("v1", visitedAt, { createdAt: T(20), reading: r })] }, "v1");
  expect([spotRowLines(at(T(21)), NOW)[1], savedGauges(at(T(21)))]).toEqual(["Flow that day not read yet", "flow"]);
  expect(savedGauges(at(T(20)))).toBe("live");
  // ten minutes past midnight, read from the hour before: still the visit's own
  const midnight = new Date(2026, 9, 21, 0, 10).getTime();
  expect(savedGauges(at(midnight, { ...reading, at: new Date(midnight - 20 * 60_000).toISOString() }))).toBe("live");
  // a gauge that is known but not read yet is not "No gauge"
  expect(spotRowLines(at(T(20), { ...reading, discharge: null, at: null }), NOW)[1]).toBe("Flow that day not read yet");
});
