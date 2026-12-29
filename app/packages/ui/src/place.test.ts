/**
 * (T369, owner 2026-11-03) A LINK ADDRESSES A PLACE, NOT A PART NUMBER — across a RE-SPLIT. Two releases of one river,
 * held as plain reads (`PlaceReads`): in the second a section is split and a new part cut, so every part index above
 * it moves. The place a link made in the first resolves in the second to the part that now holds it; the old `part=`
 * index would name another part (it opens the whole water, said: startLink.test.ts).
 */
import { describe, expect, it } from "vitest";
import type { ItemId, SectionId } from "@app/data";
import type { NavRows, PartLine, PartRow } from "@app/data/regs";
import type { SectionLine } from "@app/data/regs/place";
import { setFailureSink } from "@app/core";
import { landWater, linkSearch, placeOf, placePartOf, plainLandsOnMap, resolvePartPlace, resolvePlace, resolveStartLink, runAtPlace, type PlaceReads } from "./place";
import { parseStartLink, routeSearch } from "./startLink";
import { HOME, reduce, waterFrame, type Route, type RouteAction, type WaterFrame, type WaterRoute } from "./route";
import { carryRoute } from "./carry";
import { parseAppLink, resolveAppLink, type AppLinkOpen } from "./appLink";
import { shareLink } from "./share";
import { openWater, waterOpener } from "./openWater";
import { askOfLink, type WaterAsk } from "./openAsk";

const BLK = 360000001, RIVER = "gnis:1" as ItemId, ORD = 7;
/** A release: each section's handle, line and part. `runs`: its `part_line` (T388; every water/2 release has it),
 *  by default each part's sections on BLK merged (`runsOf`). */
interface Sec { h: number; from: number; to: number; part: number | null }
/** The runs of a release's sections: each part's sections on BLK merged, + `extra`. */
const runsOf = (secs: Sec[], extra: PartLine[] = []): PartLine[] => {
  const out: PartLine[] = [];
  for (const s of secs) {
    if (s.part === null) continue;
    const last = out[out.length - 1];
    if (last && last.partIx === s.part && last.m1 === s.from) out[out.length - 1] = { ...last, m1: s.to };
    else out.push({ partIx: s.part, blk: BLK, m0: s.from, m1: s.to });
  }
  return [...out, ...extra];
};
function release(secs: Sec[], mids: Record<number, number>, runs: PartLine[] = runsOf(secs)): PlaceReads {
  const line = (h: number): SectionLine | null => {
    const s = secs.find((x) => x.h === h);
    return s ? { blk: BLK, from: s.from, to: s.to } : null;
  };
  const parts = [...new Set(secs.flatMap((s) => (s.part === null ? [] : [s.part])))];
  const nav: NavRows = {
    geo: parts.map((p) => ({ partIx: p, midSid: mids[p]!, mid: [0, 0], box: null })),
    marks: [], exit: null, continuesAs: null, continuesFrom: null,
    sections: secs.filter((s) => s.part !== null).map((s) => ({ sid: s.h, partIx: s.part! })),
  };
  return {
    hasLines: async () => true,
    itemOrd: async (id) => (id === RIVER ? ORD : null),
    parts: async () => parts.map((p) => ({ partIx: p, tidal: false }) as unknown as PartRow),
    navRows: async () => nav,
    sectionPart: async (_o, sid) => secs.find((s) => s.h === sid)?.part ?? null,
    partLines: async () => runs,
    entriesShown: async () => parts.length,
    siblingOrds: async (o) => [o], item: async (o) => ({ ord: o, id: RIVER }) as never,
    sectionLine: async (h) => line(h),
    sectionAt: async (blk, m) => (blk === BLK ? secs.find((s) => s.from <= m && m < s.to)?.h ?? null : null),
  };
}
const itemFor = (secs: Sec[]) => ({ itemForSection: async (sid: SectionId) => (secs.find((s) => s.h === sid)?.part !== null ? RIVER : null) });

// release A: three parts, mouth up
const A: Sec[] = [{ h: 10, from: 0, to: 1000, part: 0 }, { h: 11, from: 1000, to: 3000, part: 1 },
                  { h: 12, from: 3000, to: 5000, part: 2 }, { h: 13, from: 5000, to: 6000, part: null }];
// release B: section 11 split at 1800 and a new part cut there — part 1 is now [1000, 1800), the old part 1's upper
// half (where its middle was) part 2, the old part 2 part 3; handles renumbered
const B: Sec[] = [{ h: 20, from: 0, to: 1000, part: 0 }, { h: 21, from: 1000, to: 1800, part: 1 },
                  { h: 22, from: 1800, to: 3000, part: 2 }, { h: 23, from: 3000, to: 5000, part: 3 },
                  { h: 24, from: 5000, to: 6000, part: null }];

describe("(T369) a place across a re-split", () => {
  const relA = release(A, { 0: 10, 1: 11, 2: 12 }), relB = release(B, { 0: 20, 1: 21, 2: 22, 3: 23 });

  it("A's part 1 is the middle of its run; in B that place is part 2 (the index 1 is another part now)", async () => {
    const frame = waterFrame(reduce(HOME, openWater({ item: RIVER, part: 1, view: "map" })));
    const place = (await placeOf(relA, frame))!;
    expect(place).toEqual({ blk: BLK, m: 2000 });
    expect(await resolvePlace(relA, itemFor(A), place)).toEqual({ sid: 11, item: RIVER, part: 1 });
    expect(await resolvePlace(relB, itemFor(B), place)).toEqual({ sid: 22, item: RIVER, part: 2 });
    // the whole round trip: A's address, opened on B
    const url = routeSearch(reduce(HOME, openWater({ item: RIVER, part: 1, view: "map" })), "", place);
    expect(url).toBe(`?regs=${RIVER}&blk=${BLK}&m=2000&view=map`);
    const opened = await resolveStartLink(parseStartLink(url)!, relB, itemFor(B));
    expect([waterFrame(opened.route), opened.notice]).toEqual([
      waterFrame(reduce(HOME, openWater({ item: RIVER, part: 2, view: "map" }))), null]);
  });

  it("a place past the water's sections is an unnamed reach by `lines`; a named link no part holds is gone, said", async () => {
    const reach = (await resolvePlace(relB, itemFor(B), { blk: BLK, m: 5500 }))!;
    expect(reach).toEqual({ sid: 24, item: null, part: null });
    const gone = await resolveStartLink(parseStartLink(`?regs=${RIVER}&blk=${BLK}&m=9000&view=map`)!, relB, itemFor(B));
    expect([waterFrame(gone.route), gone.notice]).toEqual([
      waterFrame(reduce(HOME, openWater({ item: RIVER, part: null, view: "map", whole: true }))), "place-gone"]);
  });

  it("no place where none is needed: browsing, a whole water, a water of one part; a release with no lines says so", async () => {
    const one = release([{ h: 1, from: 0, to: 10, part: 0 }], { 0: 1 });
    expect(await Promise.all([
      placeOf(relA, null),
      placeOf(relA, waterFrame(reduce(HOME, openWater({ item: RIVER, view: "map", whole: true })))),
      placeOf(one, waterFrame(reduce(HOME, openWater({ item: RIVER, part: 0, view: "map" }))))])).toEqual([null, null, null]);
    // an unnamed reach's place is the tapped section's middle, from `lines`: a release with none says so
    const none: PlaceReads = { ...relA, hasLines: async () => false };
    await expect(placeOf(none, waterFrame(reduce(HOME, openWater({ item: null, tapSid: 13 as SectionId })))))
      .rejects.toThrow("this release has no section_line");
  });
});

describe("(T386, owner 2026-11-04) an unnamed reach open across a data update: carried by its place", () => {
  const relA = release(A, { 0: 10, 1: 11, 2: 12 }), relB = release(B, { 0: 20, 1: 21, 2: 22, 3: 23 });
  const unnamed = (sid: number): WaterRoute => ({ mode: "water", from: HOME,
    stack: [{ item: null, part: null, tapSid: sid as SectionId, at: { lat: 49, lon: -122 }, view: "regs" }] });

  it("still unnamed in the new release: the section there, the frame kept", async () => {
    const a = await carryRoute(unnamed(13), relA, relB, { was: relA, now: relB, itemFor: itemFor(B) });
    expect(a).toEqual({ type: "carry", stack: [
      { item: null, part: null, tapSid: 24, at: { lat: 49, lon: -122 }, view: "regs" }] });
  });

  it("now a named water's part: opened on it; no section spans it any more: dropped; no place reads: dropped", async () => {
    const named: Sec[] = [...B.slice(0, 4), { h: 24, from: 5000, to: 6000, part: 3 }];
    const relN = release(named, { 0: 20, 1: 21, 2: 22, 3: 23 });
    expect(await carryRoute(unnamed(13), relA, relN, { was: relA, now: relN, itemFor: itemFor(named) })).toEqual({ type: "carry",
      stack: [{ item: RIVER, part: 3, tapSid: 24, at: { lat: 49, lon: -122 }, view: "regs" }] });
    const gone = release(B.slice(0, 4), { 0: 20, 1: 21, 2: 22, 3: 23 });
    expect(await carryRoute(unnamed(13), relA, gone, { was: relA, now: gone, itemFor: itemFor(B) }))
      .toEqual({ type: "carry", stack: [] });
    // MUTATION PIN: without the place reads the old rule (dropped) is what runs
    expect(await carryRoute(unnamed(13), relA, relB)).toEqual({ type: "carry", stack: [] });
  });
});

/**
 * (T388, owner 2026-11-04) A NAMED WATER NEVER FETCHES `lines`: its places are made from and opened by the water file's
 * own `part_line`. Every release below has the runs, and every `lines` read THROWS and is counted — so a named place that
 * touched `lines` fails here, not only in the browser walk.
 */
describe("(T388) a named water's place comes from part_line, never lines", () => {
  const SIDE = 360000002;
  /** `rel` with every `lines` read refused and counted. */
  const noLines = (rel: PlaceReads) => {
    const asked: string[] = [];
    const refuse = (what: string) => async (): Promise<never> => { asked.push(what); throw new Error(`lines read: ${what}`); };
    return { asked, reads: { ...rel, hasLines: refuse("hasLines"), sectionLine: refuse("sectionLine"),
                             sectionAt: refuse("sectionAt") } as PlaceReads };
  };
  // part 1 also has a side channel on its own blue line, shorter than its main stem
  const relA = release(A, { 0: 10, 1: 11, 2: 12 }, runsOf(A, [{ partIx: 1, blk: SIDE, m0: 0, m1: 300 }]));
  const relB = release(B, { 0: 20, 1: 21, 2: 22, 3: 23 });
  const AT = { lat: 49.2, lon: -122.1 };

  it("writing: a part's place is the middle of its longest run; a TAPPED frame says its part's, not the tap's", async () => {
    const { asked, reads } = noLines(relA);
    const part = waterFrame(reduce(HOME, openWater({ item: RIVER, part: 1, view: "map" })));
    const tapped = waterFrame(reduce(HOME, openWater({ item: RIVER, part: 1, view: "regs", tapSid: 11 as SectionId, at: AT })));
    // a tap whose part is not set yet: the tapped section's part (12 → part 2)
    const loose: WaterFrame = { ...waterFrame(reduce(HOME, openWater({ item: RIVER, part: 2, view: "regs" })))!,
                                part: null, tapSid: 12 as SectionId, at: AT };
    expect(await Promise.all([placeOf(reads, part), placeOf(reads, tapped), placeOf(reads, loose)]))
      .toEqual([{ blk: BLK, m: 2000 }, { blk: BLK, m: 2000 }, { blk: BLK, m: 4000 }]);
    expect(asked).toEqual([]);
  });

  it("one part: no place, tapped or not", async () => {
    const one = noLines(release([{ h: 1, from: 0, to: 10, part: 0 }], { 0: 1 }, []));
    expect(await Promise.all([
      placeOf(one.reads, waterFrame(reduce(HOME, openWater({ item: RIVER, part: 0, view: "map" })))),
      placeOf(one.reads, waterFrame(reduce(HOME, openWater({ item: RIVER, part: 0, view: "regs", tapSid: 1 as SectionId, at: AT }))))]))
      .toEqual([null, null]);
    expect(one.asked).toEqual([]);
  });

  it("opening: the part of THAT water whose run holds the place — across a re-split too — with no lines read", async () => {
    const a = noLines(relA), b = noLines(relB);
    const url = `?regs=${RIVER}&blk=${BLK}&m=2000&view=map`;
    const here = await resolveStartLink(parseStartLink(url)!, a.reads, itemFor(A));
    const there = await resolveStartLink(parseStartLink(url)!, b.reads, itemFor(B));
    expect([waterFrame(here.route), waterFrame(there.route), here.notice, there.notice]).toEqual([
      waterFrame(reduce(HOME, openWater({ item: RIVER, part: 1, view: "map" }))),
      waterFrame(reduce(HOME, openWater({ item: RIVER, part: 2, view: "map" }))), null, null]);
    // the side channel is part 1's too
    expect(await resolvePartPlace(a.reads, RIVER, ORD, await relA.partLines(ORD), { blk: SIDE, m: 150 }))
      .toEqual({ sid: 11, item: RIVER, part: 1 });
    expect([a.asked, b.asked]).toEqual([[], []]);
  });

  it("a tapped link reopens the tap on its part's midpoint section, at its `here=` point", async () => {
    const { asked, reads } = noLines(relA);
    const r = reduce(HOME, openWater({ item: RIVER, part: 1, view: "regs", tapSid: 10 as SectionId, at: AT }));
    const url = routeSearch(r, "", await placeOf(reads, waterFrame(r)));
    expect(url).toBe(`?regs=${RIVER}&blk=${BLK}&m=2000&here=49.20000,-122.10000`);
    const opened = await resolveStartLink(parseStartLink(url)!, reads, itemFor(A));
    expect(waterFrame(opened.route)).toEqual(
      waterFrame(reduce(HOME, openWater({ item: RIVER, part: 1, view: "regs", tapSid: 11 as SectionId, at: AT }))));
    expect(asked).toEqual([]);
  });

  it("a place no run of THAT water holds is 'not on this map' — never another water, never the unnamed reach there", async () => {
    const { asked, reads } = noLines(relB);
    const whole = waterFrame(reduce(HOME, openWater({ item: RIVER, part: null, view: "map", whole: true })));
    // 5500 is section 24, an unnamed reach in B: an unnamed link (`?blk=&m=`, below) opens it by `lines`; the named link does not
    for (const m of [5500, 9000]) {
      const gone = await resolveStartLink(parseStartLink(`?regs=${RIVER}&blk=${BLK}&m=${m}&view=map`)!, reads, itemFor(B));
      expect([m, waterFrame(gone.route), gone.notice]).toEqual([m, whole, "place-gone"]);
    }
    expect(asked).toEqual([]);
  });

  it("(T2096) a link to a water this release does not have says nothing of its place: the page says the water is not there", async () => {
    const link = `?regs=gnis:99999999&blk=${BLK}&m=2000`;
    const web = await resolveStartLink(parseStartLink(link)!, relB, itemFor(B));
    expect([waterFrame(web.route)?.item, web.notice]).toEqual(["gnis:99999999", null]);
    const phone = waterOpener(itemFor(B), () => {}, { land: (w) => landWater(w, relB, itemFor(B)) });
    expect(await phone.ask({ item: "gnis:99999999" as ItemId, place: { blk: BLK, m: 2000 }, view: "regs" })).toMatchObject({ routed: true, missed: null });
  });

  it("an UNNAMED reach is unchanged: its place and its link still read lines", async () => {
    const { asked, reads } = noLines(relB);
    const reach = waterFrame(reduce(HOME, openWater({ item: null, part: null, view: "regs", tapSid: 24 as SectionId, at: AT })));
    await expect(placeOf(reads, reach)).rejects.toThrow("lines read");
    await expect(resolveStartLink(parseStartLink(`?blk=${BLK}&m=5500`)!, reads, itemFor(B))).rejects.toThrow("lines read");
    expect(asked).toEqual(["hasLines", "sectionAt"]);
    expect(await placeOf(relB, reach)).toEqual({ blk: BLK, m: 5500 });
  });
});

describe("(T927) a boundary place picked in search opens its water on the part it stands on", () => {
  const relA = release(A, { 0: 10, 1: 11, 2: 12 });
  // MUTATION: ask only the run that HOLDS the place (m < m1) -> Revelstoke and Duncan Dam open no part
  it("(T1658) a dam at the top end of a stretch, or a little past it, opens that stretch; the nearest one on ITS stream", () => {
    const run = (partIx: number, m0: number, m1: number, blk = BLK): PartLine => ({ partIx, blk, m0, m1 });
    const runs = [run(4, 0, 1000), run(5, 2000, 9000), run(6, 0, 9999, BLK + 1)];
    const at = (m: number, blk = BLK) => runAtPlace(runs, { blk, m })?.partIx ?? null;
    expect([at(9000), at(9122), at(10500), at(10501)]).toEqual([5, 5, 5, null]);     // on the end, past it, the limit, too far
    expect([at(1000), at(1400), at(1600), at(2000)]).toEqual([4, 4, 5, 5]);          // a gap (a lake) between two: the nearer
    expect([at(500, BLK + 1), at(500, BLK + 2)]).toEqual([6, null]);
    // two stretches that meet: the one above the cut, whichever is listed first (as before)
    const meet = [run(0, 0, 1000), run(1, 1000, 3000)];
    expect([meet, [...meet].reverse()].map((r) => runAtPlace(r, { blk: BLK, m: 1000 })?.partIx)).toEqual([1, 1]);
  });
  it("(T1658) a water of one part: nothing to choose, nothing missed", async () => {
    const one = placePartOf(async () => release([{ h: 1, from: 0, to: 10, part: 0 }], { 0: 1 }, []));
    expect(await one(RIVER, { blk: BLK + 1, m: 99_999 })).toEqual({ part: null, missed: false });
  });
  // MUTATION: count the release's own parts alone -> the Vedder's "Cable car crossing" opens the Map of a river of one part
  it("(T2100) parts the Map lists as one are one; an area of a split lake keeps its part", async () => {
    const at = { blk: BLK, m: 3500 };
    const ask = (more: object) => placePartOf(async () => ({ ...relA, entriesShown: async () => 1, ...more }))(RIVER, at);
    expect([await ask({}), await ask({ siblingOrds: async () => [1, 2] })]).toEqual([{ part: null, missed: false }, { part: 2, missed: false }]);
  });
  it("the part the place stands on; none (or not this release's water): missed, and the miss is REPORTED", async () => {
    const seen: unknown[] = [];
    const undo = setFailureSink((e) => seen.push(e));
    try {
      const part = placePartOf(async () => relA);
      expect(await part(RIVER, { blk: BLK, m: 1000 })).toEqual({ part: 1, missed: false });       // a cut at 1000: the part above it
      expect(await part(RIVER, { blk: BLK, m: 4999 })).toEqual({ part: 2, missed: false });
      expect(await part(RIVER, { blk: BLK, m: 5500 })).toEqual({ part: 2, missed: false });    // 500 m past the last run
      expect(seen).toEqual([]);
      expect(await part(RIVER, { blk: BLK, m: 9000 })).toEqual({ part: null, missed: true });    // far past every part's run
      expect(await part("gnis:404" as ItemId, { blk: BLK, m: 10 })).toEqual({ part: null, missed: true });
      expect(seen.map((e) => (e as Error).message)).toEqual([
        `place: ${RIVER} has no part near ${BLK} @ 9000 m`, "place: gnis:404 is not in this release"]);
    } finally { undo(); }
  });
  it("the opener: searched(item, place) opens the Map on that part, search consumed; no place: as a name opens", async () => {
    const sent: RouteAction[] = [];
    const o = waterOpener({ itemForSection: async () => null }, (a) => sent.push(a),
                          { placePart: placePartOf(async () => relA) });
    await o.searched(RIVER, { blk: BLK, m: 3500 });
    await o.searched(RIVER);
    expect(sent).toEqual([
      { type: "openWater", item: RIVER, tapSid: null, at: null, part: 2, view: "map", fromSearch: true },
      { type: "openWater", item: RIVER, tapSid: null, at: null, part: null, view: "map", fromSearch: true }]);
  });
  // MUTATION: open a missed place without `whole` -> the water's first part stands on screen as the answer for the place
  it("(T1658) the opener: a place on no part, or one that could not be read, opens the WHOLE water and says why", async () => {
    const undo = setFailureSink(() => {});
    try {
      const sent: RouteAction[] = [], said: unknown[] = [];
      const open = (placePart: ReturnType<typeof placePartOf>) =>
        waterOpener({ itemForSection: async () => null }, (a) => sent.push(a),
                    { placePart, placeMissed: (...a) => { said.push(a); } }).searched(RIVER, { blk: BLK, m: 9000 });
      await open(placePartOf(async () => relA));
      await open(async () => { throw new Error("offline"); });
      const whole = { type: "openWater", item: RIVER, tapSid: null, at: null, part: null, view: "map", whole: true, parts: true, fromSearch: true };
      expect(sent).toEqual([whole, whole]);
      expect(said).toEqual([[RIVER, "gone"], [RIVER, "unread"]]);
    } finally { undo(); }
  });
});

describe("(T1140, owner 2026-12-16 \"B: first part + list\") a PLAIN link to a water of several parts lands on its Map", () => {
  const relA = release(A, { 0: 10, 1: 11, 2: 12 });
  const one = release([{ h: 1, from: 0, to: 10, part: 0 }], { 0: 1 });
  const open = (rel: PlaceReads, q: string) => resolveStartLink(parseStartLink(q)!, rel, itemFor(A));
  const top = (l: { route: Route }) => waterFrame(l.route);

  it("its Map on the part the Regulations view would open (not whole), the list of parts open, no page start", async () => {
    const l = await open(relA, `?regs=${RIVER}`);
    expect(top(l)).toEqual({ item: RIVER, part: null, tapSid: null, at: null, view: "map", parts: true });
    expect(l.regs).toBeNull();
    // a day or an angler beside it still leaves it plain
    expect(top(await open(relA, `?regs=${RIVER}&date=2026-07-01&age=adult`))).toEqual({ item: RIVER, part: null, tapSid: null, at: null, view: "map", parts: true });
    expect(await plainLandsOnMap(relA, RIVER)).toBe(true);
  });

  it("(review) its Regulations tab, reloaded or shared, comes back to Regulations: the address says view=regs", async () => {
    const landed = await open(relA, `?regs=${RIVER}`);
    const onRegs = reduce(landed.route, { type: "view", view: "regs" });
    const q = await linkSearch(relA, onRegs);
    expect(q).toBe(`?regs=${RIVER}&view=regs`);
    expect(top(await open(relA, q))).toEqual({ item: RIVER, part: null, tapSid: null, at: null, view: "regs" });
    // a water of one part keeps its short address
    expect(await linkSearch(one, reduce(HOME, openWater({ item: RIVER, view: "regs" })))).toBe(`?regs=${RIVER}`);
  });

  it("(review) one live part and one tidal part is a water of one part: it opens its Regulations", async () => {
    const tidal: PlaceReads = { ...one, parts: async () => [{ partIx: 0, tidal: false }, { partIx: 1, tidal: true }] as unknown as PartRow[] };
    expect(await plainLandsOnMap(tidal, RIVER)).toBe(false);
    expect(top(await open(tidal, `?regs=${RIVER}`))).toEqual({ item: RIVER, part: 0, tapSid: null, at: null, view: "regs" });
  });

  it("a water of one part, and a link naming a view, part, page start or whole, open as they ask", async () => {
    expect(top(await open(one, `?regs=${RIVER}`))).toEqual({ item: RIVER, part: 0, tapSid: null, at: null, view: "regs" });
    expect(await plainLandsOnMap(one, RIVER)).toBe(false);
    expect(await plainLandsOnMap(relA, "gnis:2" as ItemId)).toBe(false);
    for (const q of ["&view=regs", "&view=conditions", "&tab=keep", "&ix=1", "&view=map&whole=1"]) {
      const f = top(await open(relA, `?regs=${RIVER}${q}`));
      expect(f?.parts, q).toBeUndefined();
    }
    expect(top(await open(relA, `?regs=${RIVER}&view=regs`))).toEqual({ item: RIVER, part: null, tapSid: null, at: null, view: "regs" });
  });
});

describe("(T1703) links that opened the wrong part, or nothing", () => {
  it("a part with no line is addressed by its number, and its link opens that part again", async () => {
    // part 1's sections all lie in a river's polygon: no run (five creeks of the release have such a part)
    const rel = release(A, { 0: 10, 1: 11, 2: 12 }, runsOf(A).filter((r) => r.partIx !== 1));
    const at = (part: number, tapSid: SectionId | null = null) =>
      linkSearch(rel, reduce(HOME, openWater({ item: RIVER, part, view: "map", ...(tapSid ? { tapSid, at: { lat: 49.2, lon: -122.1 } } : {}) })));
    const link = await at(1);
    expect([link, await at(1, 11 as SectionId), await at(2)]).toEqual([
      `?regs=${RIVER}&part=1&view=map`, `?regs=${RIVER}&part=1&view=map`, `?regs=${RIVER}&blk=${BLK}&m=4000&view=map`]);
    expect(waterFrame((await resolveStartLink(parseStartLink(link)!, rel, itemFor(A))).route))
      .toEqual({ item: RIVER, part: 1, tapSid: null, at: null, view: "map" });
  });

  it("a link to a lake the book splits, which has no part of its own, opens its first half's Map with the list of halves", async () => {
    const LAKE = "wbk:1" as ItemId, HALF = "wbk:1#n" as ItemId;
    const rel: PlaceReads = { ...release(A, { 0: 10, 1: 11, 2: 12 }),
      itemOrd: async (id) => (id === LAKE ? 10 : id === HALF ? 11 : null), siblingOrds: async () => [10, 11, 12],
      parts: async (o) => (o === 10 ? [] : [{ partIx: 0, tidal: false }] as unknown as PartRow[]), item: async (o) => ({ id: o === 11 ? HALF : "wbk:1#s" }) as never };
    for (const q of ["", "&view=regs", "&part=0"]) {
      const l = await resolveStartLink(parseStartLink(`?regs=${LAKE}${q}`)!, rel, itemFor(A));
      expect([waterFrame(l.route), l.arrive, l.regs]).toEqual([
        { item: HALF, part: null, tapSid: null, at: null, view: "map", parts: true }, HALF, null]);
    }
    // (T200) but its Facts, which a stocking alert asks for, are the same on every half: they open
    const at = await landWater({ item: LAKE, view: "info" }, rel, itemFor(A));
    expect(waterFrame(reduce(HOME, at.action!))).toEqual({ item: HALF, part: 0, tapSid: null, at: null, view: "info" });
  });
});

// (T1922) MUTATION: open the piece outside B.C. again
describe("(T1922) an old link to a piece outside B.C. opens the nearest part in B.C.", () => {
  const base = release(A, { 0: 10, 1: 11, 2: 12 });
  const reads: PlaceReads = { ...base, parts: async () => [0, 1, 2].map((p) => ({ partIx: p, tidal: false, akey: p === 0 ? null : p }) as unknown as PartRow) };
  it("by its part number, by its place, from search's border place, and in the address of a saved one", async () => {
    const at = async (q: string, r: PlaceReads) => { const f = waterFrame((await resolveStartLink(parseStartLink(q)!, r, itemFor(A))).route)!; return [f.item, f.part]; };
    const m = A.find((s) => s.part === 0)!.from;
    for (const q of [`?regs=${RIVER}&part=0&view=map`, `?regs=${RIVER}&blk=${BLK}&m=${m}&view=map`]) {
      expect(await at(q, base)).toEqual([RIVER, 0]);
      expect(await at(q, reads)).toEqual([RIVER, 1]);
    }
    expect(await placePartOf(async () => reads)(RIVER, { blk: BLK, m })).toEqual({ part: 1, missed: false });
    expect((await resolvePlace(reads, itemFor(A), { blk: BLK, m }))!.part).toBe(1);
  });
});

describe("(T1609) `?regs=X&part=N` opens the same frame on the web as the phone's app link", () => {
  const relA = release(A, { 0: 10, 1: 11, 2: 12 });
  const open = (q: string) => resolveStartLink(parseStartLink(q)!, relA, itemFor(A));

  it("a part the water has is opened, on the link's view, never a plain landing on the Map", async () => {
    const l = await open(`?regs=${RIVER}&part=1`);
    expect(waterFrame(l.route)).toEqual({ item: RIVER, part: 1, tapSid: null, at: null, view: "regs" });
    expect(waterFrame((await open(`?regs=${RIVER}&part=2&view=map`)).route)).toEqual({ item: RIVER, part: 2, tapSid: null, at: null, view: "map" });
    // the phone's reading of the same link
    const phone = parseAppLink(`https://canifishthis.ca/?regs=${RIVER}&part=1`);
    expect([phone?.item, phone?.part, phone?.plain]).toEqual([RIVER, 1, undefined]);
  });

  it("a part the water has not is said (reported) and the water opens without it, as the phone's does", async () => {
    const seen: string[] = [];
    const undo = setFailureSink((e) => seen.push((e as Error).message));
    try {
      const l = await open(`?regs=${RIVER}&part=9&view=map`);
      expect(waterFrame(l.route)).toEqual({ item: RIVER, part: null, tapSid: null, at: null, view: "map" });
      expect(seen).toEqual([`link: part=9 but ${RIVER} has 3 part(s): opened without a part`]);
    } finally { undo(); }
  });
});

/** the water a phone's link asks for */
const askedWater = (l: AppLinkOpen): WaterAsk => { const a = askOfLink(l); if (a.to !== "water") throw new Error("not a water"); return a.water; };

describe("(T1698) the phone opens a link's place, by the web's own lookup", () => {
  const rels = { A: release(A, { 0: 10, 1: 11, 2: 12 }), B: release(B, { 0: 20, 1: 21, 2: 22, 3: 23 }) };
  const phone = (rel: PlaceReads, secs: Sec[]) => {
    const sent: RouteAction[] = [];
    return { sent, opener: waterOpener(itemFor(secs), (a) => sent.push(a), { land: (w) => landWater(w, rel, itemFor(secs)) }) };
  };

  it.each(["map", "regs", "conditions"] as const)("the app's own Share of a river's part (view %s) opens that part, in a release that numbers it another way too", async (view) => {
    const frame = reduce(HOME, openWater({ item: RIVER, part: 1, view }));
    const url = (await shareLink(rels.A, frame, null))!;
    const link = (await resolveAppLink(url))!;
    if (!("item" in link)) throw new Error("not a water");
    expect(link).toMatchObject({ item: RIVER, place: { blk: BLK, m: 2000 }, view, part: null });
    for (const [rel, secs, part] of [[rels.A, A, 1], [rels.B, B, 2]] as const) {
      const p = phone(rel, secs);
      expect(await p.opener.ask(askedWater(link))).toEqual({ routed: true, missed: null, paged: true, arrive: RIVER });
      const web = await resolveStartLink(parseStartLink(new URL(url).search)!, rel, itemFor(secs));
      expect([p.sent.map((a) => waterFrame(reduce(HOME, a))), waterFrame(web.route)?.part]).toEqual([[waterFrame(web.route)], part]);
    }
  });

  it("an unnamed reach's link (a place alone) opens the reach; a place on no map says so: the water whole, or nothing", async () => {
    const reach = (await resolveAppLink(`https://canifishthis.ca/?blk=${BLK}&m=5500&view=regs`))!;
    expect(reach).toMatchObject({ item: null, place: { blk: BLK, m: 5500 }, view: "regs" });
    const p = phone(rels.B, B);
    expect((await p.opener.ask({ item: null, place: { blk: BLK, m: 5500 }, view: "regs" })).missed).toBeNull();
    expect((await p.opener.ask({ item: null, place: { blk: BLK, m: 9000 }, view: "regs" })).missed).toBe("place-gone");
    expect((await p.opener.ask({ item: RIVER, place: { blk: BLK, m: 9000 }, view: "map" })).missed).toBe("place-gone");
    const back = phone(rels.B, B);
    expect([(await back.opener.ask({ item: RIVER, place: { blk: BLK, m: 9000 }, view: "regs", missedView: "map" })).missed, back.sent]).toEqual(["place-gone", [openWater({ item: RIVER, view: "map", whole: true })]]);
    expect(p.sent).toEqual([openWater({ item: null, tapSid: 24 as SectionId, at: null, view: "regs" }), openWater({ item: RIVER, view: "map", whole: true })]);
  });

  it("a place that could not be read is reported and is not called gone", async () => {
    const seen: string[] = [], sent: RouteAction[] = [];
    setFailureSink((e) => seen.push((e as Error).message));
    try {
      const opener = waterOpener(itemFor(A), (a) => sent.push(a), { land: async () => { throw new Error("disk"); } });
      expect([(await opener.ask({ item: RIVER, place: { blk: BLK, m: 10 }, view: "regs" })).missed, sent, seen]).toEqual(["place-unread", [openWater({ item: RIVER, view: "regs", whole: false })], ["disk"]]);
    } finally { setFailureSink(null); }
  });
});
