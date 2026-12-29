/**
 * ONE WATER SCREEN, WHICHEVER MAP YOU TAPPED (owner rule 2026-10-21): the same tap from the Conditions map and from the
 * Map tab produce routes that are equal except `view` (and the tab underneath, which is where each came from).
 */
import { setFailureSink } from "@app/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ItemId, WaterSource, SectionId } from "@app/data";
import type { WaterAsk } from "./openAsk";
import { OPENING_AFTER_MS, openTap, openWater, waterOpener } from "./openWater";
import { landWater, type PlaceReads } from "./place";
import { HOME, frameViews, reduce, waterFrame, type Route, type RouteAction } from "./route";

const VEDDER = "gnis:3062" as ItemId;
const AT = { lat: 49.1, lon: -121.9 };
const source = { itemForSection: async (s: SectionId) => (s === (77 as SectionId) ? VEDDER : null) };
const condMap: Route = reduce(HOME, { type: "tab", tab: "conditions" });
const mapTab: Route = HOME;
/** The open release's landing rule over a release that holds VEDDER in `n` parts (null: it does not hold it). */
/** `out`: (T1922) a part outside B.C. */
const landIn = (n: number | null, out = -1) => {
  const store = { itemOrd: async () => (n === null ? null : 7), parts: async () => Array.from({ length: n ?? 0 }, (_, partIx) => ({ partIx, tidal: false, akey: partIx === out ? null : partIx })),
                  siblingOrds: async (o: number) => [o], entriesShown: async () => n ?? 0 } as unknown as PlaceReads;
  return (w: WaterAsk) => landWater(w, store, source);
};

describe("openTap: a map tap, resolved in one place", () => {
  it("the same tap from either map: equal routes but for `view` and the tab each returns to", async () => {
    const fromCond = reduce(condMap, (await openTap(source, 77 as SectionId, AT, "conditions"))!);
    const fromMap = reduce(mapTab, (await openTap(source, 77 as SectionId, AT, "regs"))!);
    expect({ cond: fromCond, map: fromMap }).toEqual({
      cond: { mode: "water", from: condMap, stack: [{ item: VEDDER, part: null, tapSid: 77, at: AT, view: "conditions" }] },
      map: { mode: "water", from: mapTab, stack: [{ item: VEDDER, part: null, tapSid: 77, at: AT, view: "regs" }] },
    });
    // and nothing else differs: swap the view and the two frames are the same frame
    expect({ ...waterFrame(fromCond)!, view: "regs" }).toEqual(waterFrame(fromMap));
    // back returns each to its own map, exactly
    expect([reduce(fromCond, { type: "back" }), reduce(fromMap, { type: "back" })]).toEqual([condMap, mapTab]);
  });

  it("an unnamed reach (T53): the same frame from either map, Regulations in front from the Map tab", async () => {
    const [cond, map] = [await openTap(source, 501 as SectionId, AT, "conditions"),
                         await openTap(source, 501 as SectionId, AT, "regs")];
    expect([cond, map]).toEqual([
      { type: "openWater", item: null, tapSid: 501, at: AT, part: null, view: "conditions" },
      { type: "openWater", item: null, tapSid: 501, at: AT, part: null, view: "regs" },
    ]);
    const fromCond = reduce(condMap, cond!);
    const fromMap = reduce(mapTab, map!);
    // both open (neither map is a dead end for it), the same frame but for `view`, and back returns each to its own map
    expect([waterFrame(fromCond), waterFrame(fromMap)]).toEqual([
      { item: null, part: null, tapSid: 501, at: AT, view: "conditions" },
      { item: null, part: null, tapSid: 501, at: AT, view: "regs" },
    ]);
    expect([reduce(fromCond, { type: "back" }), reduce(fromMap, { type: "back" })]).toEqual([condMap, mapTab]);
  });

  it("whatever the tapped section resolves to, both maps open a frame and the frames differ at most in `view`",
     async () => {
    for (const sid of [77, 501] as SectionId[]) {
      const a = waterFrame(reduce(condMap, (await openTap(source, sid, AT, "conditions"))!));
      const b = waterFrame(reduce(mapTab, (await openTap(source, sid, AT, "regs"))!));
      expect(a).not.toBeNull();
      expect(b).not.toBeNull();
      expect({ ...a!, view: null }).toEqual({ ...b!, view: null });
    }
  });

  it("(T716) the opener's tap says whether a water opened: the water already on screen opens nothing", async () => {
    const sent: RouteAction[] = [];
    const o = waterOpener(source, (a) => sent.push(a));
    expect([await o.tap(77 as SectionId, AT, "regs", VEDDER), await o.tap(77 as SectionId, AT, "regs"),
            await o.tap(501 as SectionId, AT, "regs")]).toEqual([false, true, true]);
    expect(sent.map((a) => (a as { item: ItemId | null }).item)).toEqual([VEDDER, null]);
  });

  it("a tap on the water already on screen (its own map) opens nothing; another water opens on top", async () => {
    expect([await openTap(source, 77 as SectionId, AT, "regs", VEDDER),
            await openTap(source, 77 as SectionId, AT, "regs", "gnis:1" as ItemId)])
      .toEqual([null, { type: "openWater", item: VEDDER, tapSid: 77, at: AT, part: null, view: "regs" }]);
  });
});

describe("openWater: the one builder", () => {
  it("an unnamed reach has Regulations, Conditions and (T1545) its Map: asked for any, that is in front; none asked, Regulations", () => {
    const rows = (["regs", "conditions", "map", undefined] as const)
      .map((view) => (openWater({ item: null, tapSid: 501 as SectionId, at: AT, view }) as { view?: string }).view);
    expect(rows).toEqual(["regs", "conditions", "map", "regs"]);
  });

  it("a water by id opens on its Regulations unless told; nothing tapped", () => {
    const rows: RouteAction[] = [openWater({ item: VEDDER }), openWater({ item: VEDDER, view: "conditions" })];
    expect(rows).toEqual([
      { type: "openWater", item: VEDDER, tapSid: null, at: null, part: null, view: "regs" },
      { type: "openWater", item: VEDDER, tapSid: null, at: null, part: null, view: "conditions" },
    ]);
  });
});

describe("(T58) the opener: a split lake's areas, and a late lookup dropped", () => {
  const LAKE_A = "wbk:-21" as ItemId, LAKE_B = "wbk:-22" as ItemId, TRIB = "gnis:11481" as ItemId;
  const AREAS = [LAKE_A, LAKE_B];
  /** A lookup the test answers by hand, in the order asked: section 1 is lake area B, 2 the tributary, 3 the Vedder. */
  function slow() {
    const pending: (() => void)[] = [];
    const items: Record<number, ItemId> = { 1: LAKE_B, 2: TRIB, 3: VEDDER };
    const src = { itemForSection: (s: SectionId) => new Promise<ItemId | null>((ok) => { pending.push(() => ok(items[s] ?? null)); }) };
    return { src, answer: async (i: number) => { pending[i]!(); await new Promise((r) => setTimeout(r, 0)); } };
  }
  const groupOf = async (item: ItemId) => (AREAS.includes(item) ? AREAS : [item]);
  /** The opener over a route the test moves: what it dispatched (applied to the route) and the route after. */
  function app(start: Route, src: Pick<WaterSource, "itemForSection">, held = false) {
    let route = start;
    const sent: RouteAction[] = [];
    const go = (a: RouteAction) => { sent.push(a); route = reduce(route, a); };
    // `held`: the route as the opener sees it never moves — the mutation pin's opener, blind to a back
    const o = waterOpener(src, go, { now: () => (held ? start : route), group: groupOf });
    return { o, sent, go, route: () => route };
  }
  const onTrib: Route = reduce(reduce(HOME, openWater({ item: LAKE_A, part: 0 })),
                               openWater({ item: TRIB, tapSid: 2 as SectionId }));
  const depth = (r: Route) => (r.mode === "water" ? r.stack.length : 0);

  it("in water mode a tap and a flow carry the water's areas; from browse mode nothing is asked", async () => {
    const s = slow();
    const inWater = app(onTrib, s.src);
    const t = inWater.o.tap(1 as SectionId, null, "regs", TRIB);
    await s.answer(0); await t;
    const browse = app(HOME, s.src);
    const b = browse.o.tap(1 as SectionId, null, "regs");
    await s.answer(1); await b;
    const f = app(onTrib, s.src);
    await f.o.flow(LAKE_B, (g) => openWater({ item: LAKE_B, part: 0, group: g }));
    expect({ tap: inWater.sent, browse: browse.sent, flow: f.sent,
             after: [inWater.route(), f.route()].map((r) => [depth(r), waterFrame(r)]) }).toEqual({
      tap: [{ type: "openWater", item: LAKE_B, tapSid: 1, at: null, part: null, view: "regs", group: AREAS }],
      browse: [{ type: "openWater", item: LAKE_B, tapSid: 1, at: null, part: null, view: "regs" }],
      flow: [{ type: "openWater", item: LAKE_B, tapSid: null, at: null, part: 0, view: "regs", group: AREAS }],
      // area A was held under the tributary: the lake is gone back to, not stacked again
      after: [[1, { item: LAKE_B, part: null, tapSid: 1, at: null, view: "regs", group: AREAS }],
              [1, { item: LAKE_B, part: 0, tapSid: null, at: null, view: "regs", group: AREAS }]],
    });
  });

  it("a lake whose areas cannot be read still opens (as a water alone)", async () => {
    const s = slow();
    const a = app(onTrib, s.src);
    const o = waterOpener(s.src, a.go, { now: a.route, group: async () => { throw new Error("store gone"); } });
    const t = o.tap(1 as SectionId, null, "regs", TRIB);
    await s.answer(0); await t;
    expect([a.sent, depth(a.route())]).toEqual([
      [{ type: "openWater", item: LAKE_B, tapSid: 1, at: null, part: null, view: "regs" }], 3]);
  });

  it("a lookup that finishes after back / × is dropped; of two taps the later wins", async () => {
    const s = slow();
    const backed = app(onTrib, s.src);
    const t1 = backed.o.tap(3 as SectionId, null, "regs", TRIB);
    backed.go({ type: "back" });
    await s.answer(0); await t1;
    const closed = app(onTrib, s.src);
    const t2 = closed.o.tap(3 as SectionId, null, "regs", TRIB);
    closed.go({ type: "close" });
    await s.answer(1); await t2;
    const twice = app(HOME, s.src);
    const [t3, t4] = [twice.o.tap(3 as SectionId, null, "regs"), twice.o.tap(1 as SectionId, null, "regs")];
    // the first tap's answer comes first, while the second is still asked: it is dropped, the second opens
    await s.answer(2); await s.answer(3);
    // (T716) each tap says whether it opened: the map's cue goes out for the ones that did not
    const said = { backed: await t1, closed: await t2, twice: await Promise.all([t3, t4]) };
    expect({ backed: backed.sent, closed: closed.sent, twice: twice.sent.map((a) => (a as { item: ItemId }).item), said }).toEqual({
      backed: [{ type: "back" }], closed: [{ type: "close" }], twice: [LAKE_B],
      said: { backed: false, closed: false, twice: [false, true] },
    });
  });

  it("MUTATION PIN: an opener blind to the route (it never sees the back) opens the stale water after it", async () => {
    const s = slow();
    const blind = app(onTrib, s.src, true);
    const t = blind.o.tap(3 as SectionId, null, "regs", TRIB);
    blind.go({ type: "back" });
    await s.answer(0); await t;
    expect(blind.sent.map((a) => a.type)).toEqual(["back", "openWater"]);
  });
});

describe("(T1698) a notice pressed in the bell opens the water where the notice is", () => {
  afterEach(() => setFailureSink(null));
  it("one part or several: the Regulations of the first; all, none known or a failed read (reported): as any open by id", async () => {
    const said: string[] = [];
    setFailureSink((e) => { said.push(String(e)); });
    const open = async (parts: () => Promise<readonly number[] | null>) => {
      let r: Route = HOME;
      const { routed } = await waterOpener(source, (a) => { r = reduce(r, a); }, { now: () => r, land: landIn(3) }).ask({ item: VEDDER, view: "regs", covers: parts });
      const f = waterFrame(r)!;
      return [routed, f.view, f.part, f.whole ?? false];
    };
    expect(await Promise.all([open(async () => [2]), open(async () => [1, 2]), open(async () => null), open(async () => { throw new Error("no lines"); })]))
      .toEqual([[true, "regs", 2, false], [true, "regs", 1, false], [true, "regs", null, false], [true, "regs", null, false]]);
    expect(said).toEqual(["Error: no lines"]);
  });
});

describe("(T203, T747) a search result ALWAYS lands on the water's Map, on the part its bar names", () => {
  it("from the Map tab and from Conditions alike: the Map view, NOT whole (the frame's part), search consumed", () => {
    const sent: RouteAction[] = [];
    waterOpener(source, (a) => sent.push(a)).searched(VEDDER);
    // (T747, owner 2026-11-14) never `whole`: the bar names a part, the camera frames that part
    expect(sent).toEqual([{ type: "openWater", item: VEDDER, tapSid: null, at: null, part: null, view: "map",
                            fromSearch: true }]);
    for (const base of [mapTab, condMap]) {
      const r = reduce({ ...base, search: true } as Route, sent[0]!);
      expect([waterFrame(r)?.view, waterFrame(r)?.whole]).toEqual(["map", undefined]);
      // back lands on the map searched over, search closed
      expect(reduce(r, { type: "back" })).toEqual({ ...base, search: false });
      const stepped = reduce(r, { type: "part", part: 1 });
      expect([waterFrame(stepped)?.part, waterFrame(stepped)?.whole]).toEqual([1, undefined]);
    }
  });

  it("`whole` is only ever carried by a Map view", () => {
    expect(openWater({ item: VEDDER, view: "regs", whole: true })).not.toHaveProperty("whole");
  });
});

describe("(T2098) a spot's Rules button", () => {
  const town = { at: AT, km: 1.5 };
  it("the water's Regulations at the part nearest to the spot; a part that could not be read is reported and it opens on its own", async () => {
    const sent: RouteAction[] = [], seen: unknown[] = [], undo = setFailureSink((e) => { seen.push(e); });
    const searchPart = vi.fn(async () => ({ part: 3, parts: true }));
    await waterOpener(source, (a) => sent.push(a), { searchPart }).spotRules(VEDDER, town);
    await waterOpener(source, (a) => sent.push(a), { searchPart: async () => { throw new Error("no parts"); } }).spotRules(VEDDER, town);
    undo();
    const open = (part: number | null) => ({ type: "openWater", item: VEDDER, tapSid: null, at: null, part, view: "regs", fromSpot: true });
    expect([searchPart.mock.calls, sent, seen.map(String)]).toEqual([[[VEDDER, town]], [open(3), open(null)], ["Error: no parts"]]);
  });
});

describe("(T2098) a spot's Rules button where no part with rules reaches the spot", () => {
  it("opens the tidal part, and beyond the border nothing; a read that failed is reported and the nearest part opens", async () => {
    const sent: RouteAction[] = [], seen: unknown[] = [], undo = setFailureSink((e) => { seen.push(e); });
    const press = (spotOff: () => Promise<{ part: number } | "outside" | null>) =>
      waterOpener(source, (a) => sent.push(a), { spotOff, searchPart: async () => ({ part: 3, parts: true }) }).spotRules(VEDDER, { at: AT, km: 0.5 });
    const opened = [await press(async () => ({ part: 0 })), await press(async () => "outside"), await press(async () => null), await press(async () => { throw new Error("damaged"); })];
    undo();
    expect([opened, sent.map((a) => (a as { part?: number }).part), seen.map(String)]).toEqual([[true, false, true, true], [0, 3, 3], ["Error: damaged"]]);
  });
});

describe("(T925) every named water opens with its Map view, however it is opened — one of one part too", () => {
  it("a search result opens on its Map at once (nothing asked first); a map tap and an open by id offer the Map view", async () => {
    const sent: RouteAction[] = [];
    const opener = waterOpener(source, (a) => sent.push(a));
    const searched = opener.searched(VEDDER);
    // dispatched in the same tick: no read stands between the result and its pane (T221 asked "solo?" here)
    expect(sent.map((a) => (a as { view?: string }).view)).toEqual(["map"]);
    await searched;
    await opener.tap(77 as SectionId, AT, "regs");
    opener.item(VEDDER, "map");
    // an unnamed reach has its own Map (T1545)
    await opener.tap(5 as SectionId, AT, "regs");
    expect(sent.map((a) => frameViews(waterFrame(reduce(mapTab, a))!))).toEqual(
      [["regs", "conditions", "info", "map"], ["regs", "conditions", "info", "map"], ["regs", "conditions", "info", "map"], ["regs", "conditions", "info", "map"]]);
    expect(sent.map((a) => waterFrame(reduce(mapTab, a))!.view)).toEqual(["map", "regs", "map", "regs"]);
    expect(sent.some((a) => "solo" in a)).toBe(false);
  });

  it("(T1034) with no release open, an ask carries the part a link names, at once; none asked: the water's own part", () => {
    const sent: RouteAction[] = [];
    const opener = waterOpener(source, (a) => sent.push(a));
    void opener.ask({ item: VEDDER, view: "map", part: 1 });
    opener.item(VEDDER, "map");
    expect(sent.map((a) => (a as { part?: number | null }).part)).toEqual([1, null]);
  });

  it("(T1038) an ask says when it has routed: at once, after the part check, or not when overtaken", async () => {
    const sent: RouteAction[] = [];
    expect((await waterOpener(source, (a) => sent.push(a)).ask({ item: VEDDER, view: "map" })).routed).toBe(true);
    const opener = waterOpener(source, (a) => sent.push(a), { land: landIn(3) });
    expect((await opener.ask({ item: VEDDER, view: "map", part: 2 })).routed).toBe(true);
    const slow = opener.ask({ item: VEDDER, view: "map", part: 1 });
    opener.item(VEDDER, "regs");                                       // overtakes the one still checking its part
    expect((await slow).routed).toBe(false);
  });

  it("(T1034) a link's part is checked against the water's parts: in range it opens there; out of range it is reported and the water opens without it", async () => {
    const seen: string[] = [];
    const off = setFailureSink((e) => seen.push(String((e as Error).message)));
    try {
      const sent: RouteAction[] = [];
      const opener = waterOpener(source, (a) => sent.push(a), { land: landIn(3) });
      await opener.ask({ item: VEDDER, view: "map", part: 2 });
      await opener.ask({ item: VEDDER, view: "map", part: 99 });
      expect(sent.map((a) => (a as { part?: number | null }).part)).toEqual([2, null]);
      expect(seen).toEqual([`link: part=99 but ${VEDDER} has 3 part(s): opened without a part`]);
      // a water the release does not know: the same
      seen.length = 0; sent.length = 0;
      await waterOpener(source, (a) => sent.push(a), { land: landIn(null) }).ask({ item: VEDDER, view: "map", part: 0 });
      expect([sent.map((a) => (a as { part?: number | null }).part), seen]).toEqual([[null], [`link: part=0 but ${VEDDER} has no part(s): opened without a part`]]);
    } finally { off(); }
  });

  // MUTATION: open the piece outside B.C.
  it("(T1922) a tap on water outside B.C. opens nothing, named or not; a link to such a part opens the nearest one in B.C.", async () => {
    const sent: RouteAction[] = [];
    const out = new Set<number>([77]);
    const opener = waterOpener(source, (a) => sent.push(a), { outside: async (_i, sid) => out.has(sid), land: landIn(3, 0) });
    expect(await opener.tap((77 as SectionId), null, "regs")).toBe(false);
    expect(sent).toEqual([]);
    out.clear();
    expect(await opener.tap((77 as SectionId), null, "regs")).toBe(true);
    await opener.ask({ item: VEDDER, view: "map", part: 0 });
    await opener.ask({ item: VEDDER, view: "map", part: 2 });
    expect(sent.slice(1).map((a) => (a as { part?: number | null }).part)).toEqual([1, 2]);
  });
  // MUTATION: await the outside check first -> the page's own reads start after it (T737)
  it("(T1922, T737) a tap asks what its page waits on beside the outside check, never after it", async () => {
    const log: string[] = [];
    let say!: (b: boolean) => void;
    const opener = waterOpener(source, () => log.push("open"), { unnamed: () => log.push("unnamed"), partOf: async () => { log.push("part"); return null; },
      outside: () => new Promise<boolean>((r) => { say = r; }) });
    for (const sid of [5, 77]) {
      const tapped = opener.tap(sid as SectionId, null, "regs");
      await new Promise((r) => setTimeout(r, 0));
      say(false);
      expect(await tapped).toBe(true);
    }
    expect(log).toEqual(["unnamed", "open", "part", "open"]);
  });

  it("(T1140, owner 2026-12-16 \"B: first part + list\") a PLAIN link: several parts open the Map, list open; one part, its page", async () => {
    const sent: RouteAction[] = [];
    const several = waterOpener(source, (a) => sent.push(a), { land: landIn(3) }), one = waterOpener(source, (a) => sent.push(a), { land: landIn(1) });
    const plain = { item: VEDDER, view: "regs", plain: true } as const;
    expect([(await several.ask(plain)).paged, (await one.ask(plain)).paged]).toEqual([false, true]);   // the list of parts takes no page start
    // not plain (a link naming its view): opens as it asks
    expect((await several.ask({ item: VEDDER, view: "regs" })).paged).toBe(true);
    expect(sent).toEqual([openWater({ item: VEDDER, view: "map", parts: true }), openWater({ item: VEDDER, view: "regs", part: 0 }),
                          openWater({ item: VEDDER, view: "regs" })]);
    // a read that fails is reported and the link opens as it asks
    const seen: unknown[] = [];
    const off = setFailureSink((e) => seen.push(e));
    try {
      sent.length = 0;
      await waterOpener(source, (a) => sent.push(a), { land: async () => { throw new Error("no store"); } }).ask(plain);
      expect([sent, seen.length]).toEqual([[openWater({ item: VEDDER, view: "regs" })], 1]);
      // (T1034) and with no part: the one it names could not be checked, and a part the water has not breaks its page
      sent.length = 0;
      await waterOpener(source, (a) => sent.push(a), { land: async () => { throw new Error("no store"); } }).ask({ item: VEDDER, view: "map", part: 99 });
      expect(sent).toEqual([openWater({ item: VEDDER, view: "map" })]);
    } finally { off(); }
  });

  it("(T737 kept) a search result and an open by id ask the page's geo at once (`warm`), before the pane mounts", () => {
    const warmed: ItemId[] = [], sent: RouteAction[] = [];
    const opener = waterOpener(source, (a) => { sent.push(a); warmed.push("|" as never); }, { warm: (i) => warmed.push(i) });
    void opener.searched(VEDDER);
    opener.item(VEDDER, "map");
    // warmed first, then dispatched: the same order T221's solo question gave
    expect(warmed).toEqual([VEDDER, "|", VEDDER, "|"]);
  });
});

describe("(T1929) a tapped water still being looked up after half a second: its page opens with the fish", () => {
  const at = () => {
    vi.useFakeTimers();
    let come!: (i: ItemId | null) => void, r: Route = HOME;
    const seen: (string | null)[] = [], sent: RouteAction[] = [];
    const src = { itemForSection: () => new Promise<ItemId | null>((f) => { come = f; }) };
    const o = waterOpener(src, (a) => { sent.push(a); r = reduce(r, a); }, { now: () => r, opening: (x) => { seen.push(x && x.view); } });
    return { o, seen, sent, come: (i: ItemId | null) => { come(i); return vi.advanceTimersByTimeAsync(0); }, leave: () => { r = reduce(r, { type: "tab", tab: "more" }); } };
  };
  afterEach(() => { vi.useRealTimers(); });
  const SID = 5 as SectionId;
  it("after half a second, until the water opens", async () => {
    const t = at();
    void t.o.tap(SID, null, "conditions");
    await vi.advanceTimersByTimeAsync(OPENING_AFTER_MS - 1);
    expect(t.seen).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect([t.seen, t.sent.length]).toEqual([["conditions"], 0]);
    await t.come(VEDDER);
    expect([t.seen, t.sent.map((a) => a.type)]).toEqual([["conditions", null], ["openWater"]]);
  });
  it("a quick look-up shows none", async () => {
    const t = at();
    void t.o.tap(SID, null, "regs");
    await t.come(VEDDER);
    await vi.advanceTimersByTimeAsync(OPENING_AFTER_MS * 2);
    expect([t.seen, t.sent.length]).toEqual([[], 1]);
  });
  it("closed by the reader: the page goes, and the late answer opens nothing", async () => {
    const t = at();
    void t.o.tap(SID, null, "regs");
    await vi.advanceTimersByTimeAsync(OPENING_AFTER_MS);
    t.o.cancel();
    await t.come(VEDDER);
    expect([t.seen, t.sent]).toEqual([["regs", null], []]);
  });
  it("a picked search result says whether it opened: closed while still being looked up, no", async () => {
    vi.useFakeTimers();
    let come!: (p: { part: number; parts: boolean }) => void;
    const o = waterOpener(source, () => {}, { searchPart: () => new Promise((f) => { come = f; }) });
    const closed = o.searched(VEDDER);
    o.cancel(); come({ part: 1, parts: false });
    const opened = o.searched(VEDDER);
    come({ part: 1, parts: false });
    expect([await closed, await opened]).toEqual([false, true]);
  });
  it("(T2063) Back or Close closes the search over a picked result: no page, and the late answer opens nothing; a link's own ask still opens", async () => {
    vi.useFakeTimers();
    const run = async (how: "picked" | "place" | "link") => {
      let come!: () => void, r: Route = { ...HOME, search: true } as Route;
      const late = <T>(v: T) => () => new Promise<T>((f) => { come = () => f(v); });
      const seen: (string | null)[] = [], sent: string[] = [];
      const o = waterOpener(source, (a) => { sent.push(a.type); r = reduce(r, a); }, {
        now: () => r, opening: (x) => { seen.push(x && x.view); }, searchPart: late({ part: 1, parts: false }), placePart: late({ part: 1, missed: false }),
        land: late({ action: openWater({ item: VEDDER, view: "regs" }), missed: false, paged: true, arrive: VEDDER }),
      });
      const place = { blueLineKey: 1, measure: 1 } as never;
      const opened = how === "link" ? o.ask({ item: VEDDER, view: "regs" }).then((x) => x.routed) : o.searched(VEDDER, how === "place" ? place : null);
      r = reduce(r, { type: "search", open: false });
      await vi.advanceTimersByTimeAsync(OPENING_AFTER_MS);
      come();
      return [await opened, seen, sent];
    };
    expect([await run("picked"), await run("place"), await run("link")]).toEqual([[false, [], []], [false, [], []], [true, [], ["openWater"]]]);
  });
  it("the reader went elsewhere before it: none", async () => {
    const t = at();
    void t.o.tap(SID, null, "regs");
    t.leave();
    await vi.advanceTimersByTimeAsync(OPENING_AFTER_MS);
    expect(t.seen).toEqual([]);
  });
  it("a second tap overtakes the first: one page, taken away once", async () => {
    const t = at();
    void t.o.tap(SID, null, "regs");
    await vi.advanceTimersByTimeAsync(OPENING_AFTER_MS);
    void t.o.tap(6 as SectionId, null, "conditions");
    await vi.advanceTimersByTimeAsync(OPENING_AFTER_MS);
    await t.come(VEDDER);
    expect([t.seen, t.sent.length]).toEqual([["regs", null, "conditions", null], 1]);
  });
});
