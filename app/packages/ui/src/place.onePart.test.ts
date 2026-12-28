/**
 * (T1651) A PLAIN LINK COUNTS A RIVER'S PARTS AS ITS MAP LISTS THEM, on the regs fixture release: two parts the salmon reads
 * alike are one (its Regulations open), else several (its Map, `place.test.ts` T1140).
 */
import { describe, expect, it } from "vitest";
import { setFailureSink } from "@app/core";
import type { ItemId } from "@app/data";
import { openRegsStore } from "@app/data/regs";
import { openRegsFixture } from "@app/data/release/node";
import { linkSearch, placeReads, plainLandsOnMap, resolveStartLink, type PlaceReads } from "./place";
import { parseStartLink } from "./startLink";
import { HOME, reduce, waterFrame } from "./route";
import { openWater } from "./openWater";

describe("(T1651) a river the screen shows as ONE part is a water of one part (owner 2026-11-25: \"if it is a single part then it could open regulations directly\")", () => {
  /** The regs fixture's Vedder: two parts of one run, cut where the DFO salmon chain changes. */
  const VEDDER = "gnis:3062" as ItemId, CHILLIWACK = "gnis:8634" as ItemId;
  const lined = openRegsFixture();
  /** The fixture's loader with a salmon file of two chains (`m` tells them apart): the reading `chainOf` gives each section. */
  const withSalmon = (chainOf: (sid: number) => number, asked: string[] = []) => ({
    manifest: lined.manifest, db: lined.db.bind(lined), regionsOf: async () => ["2"],
    // (review) the live DFO feed's reading: a start that waited for it would hang here
    salmon: () => new Promise(() => undefined),
    shippedSalmon: async () => {
      asked.push("salmon");
      return { chainOf, loaded: ["2"], payload: { shards: ["2"], verdicts: [], gears: [],
                                                 chains: [{ sp: [], g: [], m: 0 }, { sp: [], g: [], m: 1 }] } };
    } }) as unknown as Parameters<typeof placeReads>[1];
  const store = openRegsStore(lined);
  const reads = async (loader: Parameters<typeof placeReads>[1]) => placeReads(await store, loader);
  const open = async (r: PlaceReads, item: ItemId) => {
    const l = await resolveStartLink(parseStartLink(`?regs=${item}`)!, r, { itemForSection: async () => null });
    return waterFrame(l.route);
  };
  const ONMAP = { part: null, tapSid: null, at: null, view: "map", parts: true };

  it("the release cuts it in two and the salmon reads both alike: its Regulations, and its address comes back to them however the salmon reads then", async () => {
    const r = await reads(withSalmon(() => 0));
    expect((await r.parts((await r.itemOrd(VEDDER))!)).filter((p) => !p.tidal).length).toBe(2);
    expect(await plainLandsOnMap(r, VEDDER)).toBe(false);
    expect(await open(r, VEDDER)).toEqual({ item: VEDDER, part: null, tapSid: null, at: null, view: "regs" });
    const q = await linkSearch(r, reduce(HOME, openWater({ item: VEDDER, view: "regs" })));
    expect(q).toBe(`?regs=${VEDDER}&view=regs`);
    // reloaded where nothing joins (no salmon): Regulations still
    const later = await resolveStartLink(parseStartLink(q)!, await reads(lined), { itemForSection: async () => null });
    expect(waterFrame(later.route)).toEqual({ item: VEDDER, part: null, tapSid: null, at: null, view: "regs" });
  });

  it("the salmon reads its parts differently, or the release has none: several parts, its Map with the list open", async () => {
    const st = await store, ord = (await st.itemOrd(VEDDER))!;
    const upper = new Set((await st.navRows(ord)).sections.filter((s) => s.partIx === 1).map((s) => s.sid));
    const apart = await reads(withSalmon((sid) => (upper.has(sid) ? 1 : 0)));
    expect(await open(apart, VEDDER)).toEqual({ item: VEDDER, ...ONMAP });
    expect(await linkSearch(apart, reduce(HOME, openWater({ item: VEDDER, view: "regs" })))).toBe(`?regs=${VEDDER}&view=regs`);
    expect(await open(await reads(lined), VEDDER)).toEqual({ item: VEDDER, ...ONMAP });
  });

  it("a river of several parts whatever the salmon says: its Map, and the salmon is not read for it", async () => {
    const asked: string[] = [];
    expect(await open(await reads(withSalmon(() => 0, asked)), CHILLIWACK)).toEqual({ item: CHILLIWACK, ...ONMAP });
    expect(asked).toEqual([]);
  });

  it("a salmon read that fails is REPORTED and nothing joins, as on the screen: its Map", async () => {
    const seen: string[] = [];
    const undo = setFailureSink((e) => seen.push((e as Error).message));
    try {
      const bad = { ...withSalmon(() => 0), shippedSalmon: async () => { throw new Error("salmon slice unread"); } } as Parameters<typeof placeReads>[1];
      expect(await open(await reads(bad), VEDDER)).toEqual({ item: VEDDER, ...ONMAP });
    } finally { undo(); }
    expect(seen).toEqual(["salmon slice unread"]);
  });
});
