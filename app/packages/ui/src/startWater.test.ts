/** (T2099) What the add page starts with from a water's own page, read from the fixture release. */
import { beforeAll, describe, expect, it } from "vitest";
import type { ItemId, SectionId, WaterSource } from "@app/data";
import { openRegsFixture } from "@app/data/release/node";
import { openRegsStore, type RegsStore } from "@app/data/regs";
import type { WaterFrame } from "./route";
import { nearPart, startWaterOf } from "./startWater";

const CHILLIWACK = "gnis:8634" as ItemId;
const frame = (f: Partial<WaterFrame>): WaterFrame => ({ item: CHILLIWACK, part: null, tapSid: null, at: null, view: "regs", ...f });
let store: RegsStore, geo: Awaited<ReturnType<RegsStore["navRows"]>>["geo"], sids: SectionId[];
let source: Pick<WaterSource, "waterFor" | "water">;
beforeAll(async () => {
  store = await openRegsStore(openRegsFixture());
  const nav = await store.navRows((await store.itemOrd(CHILLIWACK))!);
  geo = nav.geo;
  sids = nav.sections.map((s) => s.sid as SectionId);
  source = { waterFor: async () => null, water: async (id) => (id === CHILLIWACK ? { name: "Chilliwack River", sections: sids } : null) as never };
});

describe("(T2099) startWaterOf", () => {
  it("the water of the page, whole, at the middle of the part it shows; the map on that part; each part's middle to measure from", async () => {
    const last = geo.at(-1)!, s = await startWaterOf(store, source, frame({ part: last.partIx }));
    expect(s.water).toEqual({ section: last.midSid, item: CHILLIWACK, name: "Chilliwack River", lit: sids });
    const [w, so, e, n] = s.box!, [a, b, c, d] = last.box!;
    expect(w <= a && so <= b && e >= c && n >= d).toBe(true);
    expect(s.near.map((x) => x.sid)).toEqual(geo.map((g) => g.midSid));
    expect(s.near[nearPart(s.near, { lon: last.mid[0], lat: last.mid[1] })!]!.sid).toBe(last.midSid);
    expect(s.on).toBe(geo.length - 1);
    expect(nearPart(s.near, null)).toBeNull();
  });
  // MUTATION: `Infinity` for the reach -> the straight line between the ends decides, and a place on the bend takes the next part's readings
  it("on a hard bend, the part whose box holds the place, not the one whose ends stand nearer", () => {
    const bent = { box: [-122, 49, -121.9, 49.2] as const, line: [{ lat: 49, lon: -122 }, { lat: 49, lon: -121.9 }] };
    const next = { box: [-121.88, 49, -121.8, 49.2] as const, line: [{ lat: 49, lon: -121.88 }, { lat: 49.2, lon: -121.88 }] };
    expect(nearPart([{ sid: 1 as SectionId, shape: bent }, { sid: 2 as SectionId, shape: next }], { lat: 49.18, lon: -121.95 })).toBe(0);
  });
  it("a page with no part named is on the part its Rules open; a tapped one on the section that was tapped", async () => {
    expect(geo.map((g) => g.midSid)).toContain((await startWaterOf(store, source, frame({}))).water!.section);
    expect((await startWaterOf(store, source, frame({ tapSid: sids[1]! }))).water!.section).toBe(sids[1]);
  });
  it("a reach with no name is that one section, the map where it was tapped", async () => {
    const at = { lat: 49.1, lon: -121.6 };
    expect(await startWaterOf(store, source, frame({ item: null, tapSid: sids[1]!, at })))
      .toEqual({ water: { section: sids[1], item: null, name: null, lit: [sids[1]] }, box: null, at, near: [], on: -1 });
  });
});
