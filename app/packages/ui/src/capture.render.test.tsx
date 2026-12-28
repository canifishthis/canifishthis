/**
 * useCaptureSpot (P12b): the visit's day and hour, the capture and the save, out of the SpotCapture component.
 *
 * The clamp is the part that matters: a spot records weather and flow for an instant, and an instant that has not
 * happened yet has neither. Every timestamp is built from local parts so the test holds in any time zone.
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import type { WaterSource, SectionId } from "@app/data";
import type { Spot } from "@app/data/spots";
import { pickedWater, useCaptureSpot, type CaptureOptions } from "./capture";

afterEach(cleanup);
const settle = () => act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });

const NOW = new Date(2026, 7, 30, 14, 20).getTime();

const source = (over: Partial<WaterSource> = {}): WaterSource => ({
  gaugeForSection: async () => null, gaugeNow: async () => null, traceToGauge: async () => [],
  panelsFor: async () => new Map(), lakeStationsFor: async () => new Map(), ...over,
} as unknown as WaterSource);

type Api = ReturnType<typeof useCaptureSpot>;
function Probe({ opts, out }: { opts: CaptureOptions; out: { api?: Api } }) {
  out.api = useCaptureSpot(opts);
  const a = out.api;
  return <p>{a.steps.dayText} {a.steps.hourLabel}|{a.steps.dayOffset}|{a.busy ? "busy" : ""}|{a.error ?? ""}</p>;
}

const mount = (over: Partial<CaptureOptions> = {}) => {
  const out: { api?: Api } = {};
  const r = render(<Probe opts={{ source: source(), now: () => NOW, ...over }} out={out} />);
  act(() => out.api!.start());
  return { out, r };
};
const water = { section: 7 as SectionId, item: null, name: "Chilliwack River" };
const point = { lat: 49.0974, lon: -121.9675 };
const SPOT = { title: "", about: "", parking: null, folder: null };
const VISIT = { notes: "", rating: null, clarity: null };

describe("useCaptureSpot", () => {
  it("opens on now, and will not step to a later day", () => {
    const { out, r } = mount();
    act(() => out.api!.shiftDay(1));
    expect(r.container.textContent).toBe(`Sun 30 Aug 2 pm|0||`);
  });

  it("steps back a day, and a quick chip goes to that day from wherever it is", () => {
    const { out, r } = mount();
    act(() => out.api!.shiftDay(-1));
    expect(r.container.textContent).toBe(`Sat 29 Aug 2 pm|-1||`);
    act(() => out.api!.toDay(-2));
    expect(r.container.textContent).toBe(`Fri 28 Aug 2 pm|-2||`);
  });

  it("clamps an hour later than now to now", () => {
    const { out } = mount();
    act(() => out.api!.setHour(16));
    expect(out.api!.visitedAt).toBe(NOW);
  });

  it("records a whole spot for the chosen instant: description, folder, parking and its one visit's stars, clarity and notes; no section id", async () => {
    const { out } = mount();
    act(() => out.api!.shiftDay(-1));
    const saved: Spot[] = [];
    await act(async () => {
      await out.api!.recordSpot(water, point,
        { title: "Tamihi run", about: "park at the pull-out", parking: { lat: 49.1, lon: -121.9 }, folder: "f1" },
        { notes: "two on a bead", rating: 4, clarity: 3 }, async (s) => { saved.push(s); });
    });
    await settle();
    const s = saved[0]!;
    expect([s.title, s.about, s.parking, s.folder, s.waterName, s.updatedAt]).toEqual(
      ["Tamihi run", "park at the pull-out", { lat: 49.1, lon: -121.9 }, "f1", "Chilliwack River", NOW]);
    expect(s.visits).toHaveLength(1);
    expect([s.visits[0]!.notes, s.visits[0]!.rating, s.visits[0]!.clarity, s.visits[0]!.visitedAt, s.visits[0]!.id])
      .toEqual(["two on a bead", 4, 3, new Date(2026, 7, 29, 14, 20).getTime(), s.id]);
    expect(JSON.stringify(s)).not.toMatch(/"section"/);
  });

  it("a spot with no name of its own is named for its water", async () => {
    const { out } = mount();
    const saved: Spot[] = [];
    await act(async () => { await out.api!.recordSpot(water, point, SPOT, VISIT, async (s) => { saved.push(s); }); });
    expect([saved[0]!.title, saved[0]!.parking, saved[0]!.folder]).toEqual(["Chilliwack River", undefined, null]);
  });

  it("a save that fails says why, whole, and the page keeps what it has", async () => {
    const { out, r } = mount();
    await act(async () => { await out.api!.recordSpot(water, point, SPOT, VISIT, async () => { throw new Error("disk full"); }); });
    expect(r.container.textContent)
      .toBe(`Sun 30 Aug 2 pm|0||This spot was not saved (disk full). It is still on screen; try again.`);
  });

  it("a read that fails says why, whole, and saves nothing", async () => {
    const { out, r } = mount({ source: source({ gaugeForSection: async () => { throw new Error("offline"); } }) });
    const saved: Spot[] = [];
    await act(async () => { await out.api!.recordSpot(water, point, SPOT, VISIT, async (s) => { saved.push(s); }); });
    expect([saved.length, r.container.textContent])
      .toEqual([0, `Sun 30 Aug 2 pm|0||This spot was not saved (offline). It is still on screen; try again.`]);
  });

  it("(T1315) a visit to a saved spot appends one visit with its own stars, clarity and notes, and changes none of the spot's facts", async () => {
    const { out } = mount();
    const first: Spot[] = [];
    await act(async () => { await out.api!.recordSpot(water, point, { ...SPOT, title: "Tamihi run", about: "about it" }, VISIT, async (s) => { first.push(s); }); });
    const spot = first[0]!;
    const second = mount();
    act(() => second.out.api!.shiftDay(-1));
    const next: Spot[] = [];
    await act(async () => { await second.out.api!.recordVisit(spot, { notes: "again", rating: 5, clarity: 2 }, async (_id, change) => { next.push(change(spot)); }); });
    const n = next[0]!;
    expect(n.visits.map((v) => [v.notes, v.rating, v.clarity])).toEqual([["again", 5, 2], ["", null, null]]);
    expect([n.title, n.about, n.id, n.lat, n.lon]).toEqual([spot.title, spot.about, spot.id, spot.lat, spot.lon]);
    expect(n.visits[0]!.id).not.toBe(spot.visits[0]!.id);
  });
});

describe("useCaptureSpot: the draft's photographs (S1)", () => {
  const photos = () => {
    const removed: string[] = [];
    return {
      removed,
      photos: {
        sources: ["library"] as const,
        pick: async () => ({ uri: "file:///cache/a.jpg", mimeType: "image/jpeg" }),
        store: {
          add: async (id: string, _p: unknown, taken: readonly string[]) => `photos/${id}-${taken.length + 1}.jpg`,
          remove: async (ref: string) => { removed.push(ref); },
          uri: async () => null,
        },
      },
    };
  };

  it("photos added BEFORE anything is read are the saved visit's, filed under the spot's own id, with no section id", async () => {
    const f = photos();
    const { out } = mount({ photos: f.photos });
    await act(async () => { await out.api!.photos.add("library"); });
    const saved: Spot[] = [];
    await act(async () => { await out.api!.recordSpot(water, point, SPOT, VISIT, async (s) => { saved.push(s); }); });
    expect(saved[0]!.visits[0]!.photos).toEqual([`photos/${saved[0]!.id}-1.jpg`]);
    expect(JSON.stringify(saved[0])).not.toMatch(/"section"|file:\/\//);
  });

  it("a failed save keeps the photos (nothing is deleted), and cancelling deletes the ones the draft added", async () => {
    const f = photos();
    const { out } = mount({ photos: f.photos });
    await act(async () => { await out.api!.photos.add("library"); });
    const refs = [...out.api!.photos.refs];
    await act(async () => { await out.api!.recordSpot(water, point, SPOT, VISIT, async () => { throw new Error("disk full"); }); });
    expect([out.api!.photos.refs, f.removed]).toEqual([refs, []]);
    await act(async () => { await out.api!.cancel(); });
    expect(f.removed).toEqual(refs);
  });

  it("(T1317 E) 'Save spot only': the spot of step 2 with NO visit, and step 3's photos deleted ONLY once it is saved", async () => {
    const f = photos();
    const { out } = mount({ photos: f.photos });
    await act(async () => { await out.api!.photos.add("library"); });
    const refs = [...out.api!.photos.refs];
    // a failed save deletes nothing
    await act(async () => { await out.api!.recordSpotOnly(water, point, SPOT, async () => { throw new Error("disk full"); }); });
    expect([out.api!.error, f.removed]).toEqual([expect.stringContaining("disk full"), []]);
    const saved: Spot[] = [];
    await act(async () => {
      await out.api!.recordSpotOnly(water, point, { title: "Tamihi run", about: "park at the gate", parking: { lat: 49.1, lon: -121.9 }, folder: "f1" },
                                    async (s) => { saved.push(s); });
    });
    const s = saved[0]!;
    expect([s.title, s.about, s.parking, s.folder, s.waterName, s.lat, s.createdAt, s.updatedAt, s.visits, s.gauge]).toEqual(
      ["Tamihi run", "park at the gate", { lat: 49.1, lon: -121.9 }, "f1", "Chilliwack River", point.lat, NOW, NOW, [],
       { members: null, station: null, trace: { station: null, stationName: null, trust: null, reaches: 0, metres: null,
                                                 reachMagnitude: null, gaugeMagnitude: null, lon: null, lat: null } }]);
    expect(JSON.stringify(s)).not.toMatch(/"section"|photos\/|"weather"|"reading"|"visitedAt"/);
    expect(f.removed).toEqual(refs);
  });

  it("(review) a visit to a saved spot saves the photos added, its stars and its clarity, filed under the visit's own id", async () => {
    const first = mount();
    const made: Spot[] = [];
    await act(async () => { await first.out.api!.recordSpot(water, point, SPOT, VISIT, async (s) => { made.push(s); }); });
    cleanup();
    const f = photos();
    const { out } = mount({ photos: f.photos });
    await act(async () => { await out.api!.photos.add("library"); });
    const next: Spot[] = [];
    await act(async () => { await out.api!.recordVisit(made[0]!, { notes: "again", rating: 3, clarity: 4 }, async (_id, change) => { next.push(change(made[0]!)); }); });
    const added = next[0]!.visits.find((v) => v.id !== made[0]!.visits[0]!.id)!;
    expect([added.photos, added.rating, added.clarity, added.notes]).toEqual([[`photos/${added.id}-1.jpg`], 3, 4, "again"]);
    // and the first visit's own record is untouched
    expect(next[0]!.visits.find((v) => v.id === made[0]!.visits[0]!.id)!.photos).toEqual([]);
  });

  it("a draft cancelled and begun again is a new spot with a new id", async () => {
    const { out } = mount({ photos: photos().photos });
    const a: Spot[] = [], b: Spot[] = [];
    await act(async () => { await out.api!.recordSpot(water, point, SPOT, VISIT, async (s) => { a.push(s); }); });
    await act(async () => { await out.api!.cancel(); });
    act(() => out.api!.start());
    await act(async () => { await out.api!.recordSpot(water, point, SPOT, VISIT, async (s) => { b.push(s); }); });
    expect(b[0]!.id).not.toBe(a[0]!.id);
  });

  it("a save before the draft is begun is refused loudly, never an id made up on the spot", async () => {
    const out: { api?: Api } = {};
    render(<Probe opts={{ source: source(), now: () => NOW }} out={out} />);
    await act(async () => { await out.api!.recordSpot(water, point, SPOT, VISIT, async () => {}); });
    expect(out.api!.error).toBe("This spot was not saved (the draft was not begun). It is still on screen; try again.");
  });
});

describe("pickedWater (T1317): the pick step lights the whole water, not the tapped section", () => {
  const stream = source({
    waterFor: async (s: SectionId) => (s === (11 as SectionId) ? { item: "gnis:1", name: "Long Creek", kind: "stream" } : null),
    water: async () => ({ sections: [10, 11, 12, 13] as SectionId[] }),
  } as unknown as Partial<WaterSource>);

  it("a tap on one section of a stream lights every section of that water", async () => {
    const w = await pickedWater(stream, 11 as SectionId);
    expect(w).toMatchObject({ section: 11, item: "gnis:1", name: "Long Creek" });
    expect(w.lit).toEqual([10, 11, 12, 13]);
  });

  it("a section that belongs to no water lights only what was tapped", async () => {
    const w = await pickedWater(stream, 99 as SectionId);
    expect(w).toEqual({ section: 99, item: null, name: null, lit: [99] });
  });
});
