/** (T1810) Where a water of several parts, picked in search, opens. Its reads are plain ones; the release's own are in the shell's test. */
import { describe, expect, it } from "vitest";
import { setFailureSink } from "@app/core";
import type { ItemId } from "@app/data";
import type { NavRows, PartPlaces, PartRow } from "@app/data/regs";
import { openWater, waterOpener } from "./openWater";
import type { RouteAction } from "./route";
import { searchPartOf } from "./searchPart";

const RIVER = "gnis:1" as ItemId;
interface P { shape: string; akey: number | null; tidal?: boolean; w: number; e: number }
/** A river along one parallel, its parts from west to east, a boundary mark between each two. */
function reads(parts: P[], places = true, shown = parts.length, siblings = 1) {
  const nav = {
    geo: parts.map((p, partIx) => ({ partIx, midSid: partIx, mid: [(p.w + p.e) / 2, 49], box: [p.w, 49, p.e, 49] })),
    marks: parts.slice(1).map((p, i) => ({ lon: p.w, lat: 49, token: null, down: i, up: [i + 1] })),
  } as unknown as NavRows;
  return async () => ({
    itemOrd: async (id: string) => (id === RIVER ? 7 : null),
    parts: async () => parts.map((p, partIx) => ({ partIx, akey: p.akey, tidal: !!p.tidal }) as unknown as PartRow),
    partPlaces: async () => (places ? { areas: {}, parts: new Map(parts.map((p, i) => [i, { shape: p.shape }])) } as unknown as PartPlaces : null),
    navRows: async () => nav,
    siblingOrds: async () => Array.from({ length: siblings }, (_, i) => 7 + i),
    entriesShown: async () => shown,
  });
}
// the Squamish's shape: the piece outside B.C.'s rules, side channels, then the river
const SQUAMISH: P[] = [{ shape: "outside", akey: null, w: -124.2, e: -124 }, { shape: "side", akey: 1, w: -124, e: -123.8 },
                       { shape: "stem", akey: 2, w: -123.8, e: -123.6 }, { shape: "stem", akey: 2, w: -123.6, e: -123.4 }];
const town = (lon: number, km: number) => ({ at: { lat: 49.01, lon }, km });

describe("(T1810) a water of several parts picked in search", () => {
  it("by its name: the main river's first part, never a side channel below it, the list open", async () => {
    expect(await searchPartOf(reads(SQUAMISH))(RIVER, null)).toEqual({ part: 2, parts: true });
  });
  it("from a town's list: the part nearest that town, the list open", async () => {
    const part = searchPartOf(reads(SQUAMISH));
    expect(await part(RIVER, town(-123.5, 1.11))).toEqual({ part: 3, parts: true });
    expect(await part(RIVER, town(-123.7, 1.11))).toEqual({ part: 2, parts: true });
    // the town by the side channels: they are the nearest water
    expect(await part(RIVER, town(-123.9, 1.11))).toEqual({ part: 1, parts: true });
    // by the piece with no rules in the book: the nearest part that has some
    expect(await part(RIVER, town(-124.1, 1.11))).toEqual({ part: 1, parts: true });
  });
  it("one part, a tidal piece beside one part, or a water not in the release: as before, no list", async () => {
    const as = { part: null, parts: false };
    expect(await searchPartOf(reads(SQUAMISH.slice(2, 3)))(RIVER, null)).toEqual(as);
    expect(await searchPartOf(reads([{ ...SQUAMISH[0]!, tidal: true }, SQUAMISH[2]!]))(RIVER, town(-124, 0))).toEqual({ ...as, map: true });
    expect(await searchPartOf(reads(SQUAMISH))("gnis:404" as ItemId, null)).toEqual(as);
  });
  it("(T2100) what counts is what the water's Map lists: parts the screen joins are one part, a split lake's areas are several", async () => {
    expect(await searchPartOf(reads(SQUAMISH.slice(2), true, 1))(RIVER, null)).toEqual({ part: null, parts: false });
    expect(await searchPartOf(reads(SQUAMISH.slice(2, 3), true, 1, 2))(RIVER, null)).toEqual({ part: null, parts: true });
    expect(await searchPartOf(reads(SQUAMISH.slice(2), true, 1, 2))(RIVER, null)).toMatchObject({ parts: true });
  });
  it("(T2100, owner 2026-12-28: \"any with one part should go straight to regs\") one part opens on the tab it was searched from, several on the Map; (T2187) from Conditions always its Conditions", async () => {
    const open = async (parts: P[], at: { blk: number; m: number } | null, ...view: ("conditions" | "info")[]) => {
      const sent: RouteAction[] = [];
      await waterOpener({ itemForSection: async () => null }, (a) => sent.push(a),
                        { searchPart: searchPartOf(reads(parts)), placePart: async () => ({ part: parts.length > 1 ? 1 : null, missed: false }) })
        .searched(RIVER, at, null, ...view);
      return sent;
    };
    // MUTATION: `map` not looked at -> Tlell River, tidal for its lowest 5.8 km, opens on "Open" with no word of the tide
    expect(await open([{ ...SQUAMISH[0]!, tidal: true }, SQUAMISH[2]!], null)).toEqual([openWater({ item: RIVER, view: "map", fromSearch: true, part: null, parts: false })]);
    const one = SQUAMISH.slice(2, 3), place = { blk: 360000001, m: 10 };
    expect([await open(one, null), await open(one, null, "conditions"), await open(one, null, "info"), await open(SQUAMISH, null, "conditions"),
            await open(one, place, "conditions"), await open(SQUAMISH, place, "conditions")]).toEqual([
      [openWater({ item: RIVER, view: "regs", fromSearch: true })],
      [openWater({ item: RIVER, view: "conditions", fromSearch: true })],
      [openWater({ item: RIVER, view: "info", fromSearch: true })],
      [openWater({ item: RIVER, view: "conditions", fromSearch: true, part: 2, parts: true })],
      [openWater({ item: RIVER, view: "conditions", fromSearch: true })],
      [openWater({ item: RIVER, view: "conditions", fromSearch: true, part: 1 })]]);
    // the Rules search still asks which part: the rules differ by part
    expect(await open(SQUAMISH, null)).toEqual([openWater({ item: RIVER, view: "map", fromSearch: true, part: 2, parts: true })]);
  });
  it("no main river among the parts (a lake's), or a release cut before the place facts: the water's own first part", async () => {
    const lake = SQUAMISH.slice(2).map((p) => ({ ...p, shape: "piece" }));
    expect(await searchPartOf(reads(lake))(RIVER, null)).toEqual({ part: null, parts: true });
    expect(await searchPartOf(reads(SQUAMISH, false))(RIVER, null)).toEqual({ part: null, parts: true });
  });

  it("the opener: the Map on that part, its list open, the search consumed; a boundary place keeps its own part", async () => {
    const sent: RouteAction[] = [];
    const o = waterOpener({ itemForSection: async () => null }, (a) => sent.push(a),
                          { searchPart: searchPartOf(reads(SQUAMISH)), placePart: async () => ({ part: 3, missed: false }) });
    await o.searched(RIVER);
    await o.searched(RIVER, null, town(-123.5, 1.11));
    await o.searched(RIVER, { blk: 360000001, m: 10 });
    expect(sent).toEqual([
      openWater({ item: RIVER, view: "map", fromSearch: true, part: 2, parts: true }),
      openWater({ item: RIVER, view: "map", fromSearch: true, part: 3, parts: true }),
      openWater({ item: RIVER, view: "map", fromSearch: true, part: 3 })]);
    expect(sent[0]).toMatchObject({ view: "map", part: 2, parts: true, fromSearch: true });
  });
  it("a read that fails is reported, and the water still opens on its own first part", async () => {
    const seen: unknown[] = [], sent: RouteAction[] = [];
    const off = setFailureSink((e) => seen.push(e));
    try {
      await waterOpener({ itemForSection: async () => null }, (a) => sent.push(a),
                        { searchPart: searchPartOf(async () => { throw new Error("no store"); }) }).searched(RIVER);
    } finally { off(); }
    expect([sent, seen.map((e) => (e as Error).message)]).toEqual([[openWater({ item: RIVER, view: "map", fromSearch: true })], ["no store"]]);
  });
});
