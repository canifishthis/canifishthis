/**
 * (T1794) ONE LIST OF LINKS, OPENED ON THE WEB AND ON THE PHONE. Each link goes the whole way on both: the web's start (`parseStartLink`, then
 * `resolveStartLink` in the open release) and the phone's (`resolveAppLink`, `applyAppLink`, then the one reader `openAsked` over the real
 * opener and the real route). What each lands on is compared: the route, the day, the Conditions horizon, the page start, the line said, and
 * the water or box the map comes back to. Alerts, the bell's notices and a gauge's dot go through the same reader and are held here too.
 *
 * On the mini release (an invented world built by the real pipeline). Its waters are chosen by what they are, never by a typed id.
 * `DIFFERENT` is every way the two are meant to differ; a link added to it says why.
 */
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { setFailureSink } from "@app/core";
import type { ItemId, SectionId, StationId } from "@app/data";
import { makeReleaseSource } from "@app/data/release";
import { openMiniRelease, sectionNames } from "@app/data/release/node";
import { openLineReads } from "@app/data/regs/place";
import { askOfAlert, askOfGauge, askOfNotice, gaugeHomeOf, HOME, itemOfWaterPage, loadRegsStore, openAsked, openWater, parseStartLink, reduce, resolveAppLink, routeSearch,
         startNeedsRelease, startNoticeLine, waterFrame, waterOpener, type NumberedAsk, type OpenAsk, type Route } from "@app/ui";
import { landWater, placeReads, resolveStartLink, type PlaceReads } from "@app/ui/place";
import { applyAppLink } from "../apps/mobile/src/appLinkOpen";

const NOW = new Date(2026, 6, 1, 9, 30), CHOSEN = new Date(2026, 8, 9, 12);
const loader = openMiniRelease(), source = makeReleaseSource(loader);
const homes = gaugeHomeOf(loader, source);
/** A lake the book splits, which has no part of its own: the mini world has none, so its two one-part lakes stand in as the halves. */
const SPLIT = "wbk:999" as ItemId;
let store: PlaceReads;
/** `RIVER`: several parts, the gauge `G` on part `gPart`; `ONE`: one part; `other`: a part that is not the gauge's; `mid`: a place in each part. */
let RIVER: ItemId, ONE: ItemId, G: StationId, gPart: number, other: number, half: ItemId;
let mid: { blk: number; m: number }[], reach: { blk: number; m: number };

beforeAll(async () => {
  const real = placeReads(await loadRegsStore(loader), loader);
  const items = (await (await loader.db("water")).all("SELECT i.item_ord ord, s.text id, (SELECT count(*) FROM part p WHERE p.item_ord = i.item_ord) n " +
    "FROM item i JOIN str s ON s.id = i.item_id ORDER BY i.item_ord")).map((r) => ({ ord: Number(r.ord), id: String(r.id) as ItemId, n: Number(r.n) }));
  const g = (await (await loader.db("conditions")).all("SELECT station, item_id id FROM gauge WHERE sid IS NOT NULL"))[0]!;
  G = String(g.station) as StationId; RIVER = String(g.id) as ItemId;
  gPart = (await homes(G))!.part!;
  const river = items.find((i) => i.id === RIVER)!;
  expect([river.n > 2, gPart > 0]).toEqual([true, true]);          // or a gauge on the first part would prove nothing
  other = river.n - 1 === gPart ? 0 : river.n - 1;
  const lakes = items.filter((i) => i.n === 1 && i.id.startsWith("wbk:")).slice(0, 2);
  ONE = items.find((i) => i.n === 1 && !lakes.includes(i))!.id;    // a river or a lake: (T1947) every named river of the mini world has parts
  half = lakes[0]!.id;
  store = { ...real, itemOrd: async (i) => (i === SPLIT ? -1 : real.itemOrd(i)), parts: async (o) => (o === -1 ? [] : real.parts(o)),
            siblingOrds: async (o) => (o === -1 ? [-1, ...lakes.map((l) => l.ord)] : real.siblingOrds(o)) };
  const runs = await real.partLines(river.ord);
  mid = Array.from({ length: river.n }, (_, p) => { const r = runs.find((x) => x.partIx === p)!; return { blk: r.blk, m: Math.floor((r.m0 + r.m1) / 2) }; });
  const l = (await openLineReads(loader).sectionLine((await sectionNames(loader).unnamedStreams())[0]!))!;
  reach = { blk: l.blk, m: l.from };
});

const said: string[] = [];
afterEach(() => { setFailureSink(null); said.length = 0; });

/** Where a link lands: all of what the reader then has. `back`: the water or the box the map comes back to. */
interface Landed { route: Route; /** the water the page start is for */ startFor?: unknown; day: Date | null; horizon: unknown; start: unknown; line: string | null; back: unknown; theme: string | null; who: unknown }

async function web(q: string): Promise<Landed> {
  const l0 = parseStartLink(q, NOW);
  if (!l0) return { route: HOME, day: null, horizon: 0, start: null, line: null, back: null, theme: null, who: null };
  const l = startNeedsRelease(l0) ? await resolveStartLink(l0, store, source, homes) : l0;
  return { route: l.route, day: l.day, horizon: l.horizon ?? 0, start: waterFrame(l.route) ? l.regs : null, line: startNoticeLine(l), back: l.arrive ?? l.fit ?? null, theme: l.theme, who: l.who };
}

/** The phone's state, moved by the one reader as the Shell moves it (`useOpenAsk`). */
function phone(from: Route = HOME) {
  let route = from;
  // a day and a forecast day the reader had chosen: a link that names none goes back to today and Now, an alert leaves them
  const at: Landed = { route, day: CHOSEN, horizon: 5, start: null, line: null, back: null, theme: null, who: null };
  const go = (a: Parameters<typeof reduce>[1]) => { route = reduce(route, a); };
  const opener = waterOpener(source, go, { now: () => route, gaugeHome: homes, land: (w) => landWater(w, store, source, homes) });
  let last: Promise<unknown> = Promise.resolve();
  const read = (a: OpenAsk) => openAsked(a, {
    opener: { ask: (w) => { const p = opener.ask(w); last = p; return p; } }, go, toTab: (tab) => go({ type: "tab", tab }), closeSearch: () => go({ type: "search", open: false }), closeSheets: () => {},
    afterClose: (f) => f(), landOn: (i) => { at.back = i; }, landOnBox: (b) => { at.back = b; }, setDay: (d) => { at.day = d; }, setHorizon: (h) => { at.horizon = h; },
    setStart: (regs, item) => { at.start = regs; at.startFor = item; }, askSpot: () => {}, showAppUpdate: () => {}, say: (l) => { at.line = l; } });
  return { read, set: (o: Partial<Landed>) => Object.assign(at, o),
           settled: async (): Promise<Landed> => { await last; await Promise.resolve(); return { ...at, route }; } };
}
async function tapped(q: string): Promise<Landed> {
  const p = phone(), o = await resolveAppLink(`https://canifishthis.ca/${q}`, async () => { throw new Error("no fetch"); }, NOW);
  if (o) applyAppLink(o, { setTheme: (theme) => p.set({ theme }), setWho: (who) => p.set({ who }), setNotice: (line) => p.set({ line }), setAsk: (a: NumberedAsk) => p.read(a) });
  else p.set({ day: null, horizon: 0 });   // it opens nothing: what the web's bare start is
  return p.settled();
}

/** THE LIST. A new kind of link goes here, and both are held to it. */
const LINKS: Record<string, () => string> = {
  "a plain link to a water of several parts": () => `?regs=${RIVER}`,
  "a plain link to a water of one part": () => `?regs=${ONE}`,
  "a water's Regulations": () => `?regs=${RIVER}&view=regs`,
  "a water's Map": () => `?regs=${RIVER}&view=map`,
  "a water's Map, whole": () => `?regs=${RIVER}&view=map&whole=1`,
  "a water's Conditions": () => `?regs=${RIVER}&view=conditions`,
  "a water's Info": () => `?regs=${RIVER}&view=info`,
  "a part by its number": () => `?regs=${RIVER}&part=1&view=map`,
  "a part of a water of one part": () => `?regs=${ONE}&part=0`,
  "a part the water has not": () => `?regs=${RIVER}&part=99&view=map`,
  "a place in the first part": () => `?regs=${RIVER}&blk=${mid[0]!.blk}&m=${mid[0]!.m}&view=regs`,
  "a place in another part": () => `?regs=${RIVER}&blk=${mid[other]!.blk}&m=${mid[other]!.m}&view=map`,
  "a place, and the whole water": () => `?regs=${RIVER}&blk=${mid[1]!.blk}&m=${mid[1]!.m}&view=map&whole=1`,
  "a place not on this map": () => `?regs=${RIVER}&blk=${mid[0]!.blk}&m=99999999&view=regs`,
  "a place not on this map, on the Map": () => `?regs=${RIVER}&blk=${mid[0]!.blk}&m=99999999&view=map`,
  "an unnamed reach": () => `?blk=${reach.blk}&m=${reach.m}&view=regs`,
  "an unnamed reach, on a tab of its page": () => `?blk=${reach.blk}&m=${reach.m}&view=regs&tab=gear`,
  "an unnamed reach not on this map": () => "?blk=999999998&m=10&view=regs",
  "a place alone that a named water holds": () => `?blk=${mid[other]!.blk}&m=${mid[other]!.m}&view=conditions`,
  "a water on a gauge": () => `?regs=${RIVER}&view=conditions&gauge=${G}`,
  "a water of its own on a gauge of another": () => `?regs=${ONE}&view=conditions&gauge=${G}`,
  "a part, on a gauge that stands on another": () => `?regs=${RIVER}&part=${other}&view=conditions&gauge=${G}`,
  "a place on the gauge's part, and the gauge": () => `?regs=${RIVER}&blk=${mid[gPart]!.blk}&m=${mid[gPart]!.m}&view=conditions&gauge=${G}`,
  "a place on another part, and the gauge": () => `?regs=${RIVER}&blk=${mid[other]!.blk}&m=${mid[other]!.m}&view=conditions&gauge=${G}`,
  "a place not on this map, and the gauge": () => `?regs=${RIVER}&blk=${mid[0]!.blk}&m=99999999&view=conditions&gauge=${G}`,
  "a water on a gauge the release has not": () => `?regs=${RIVER}&view=conditions&gauge=ZZZZZZZ`,
  "a gauge's own page": () => `?gauge=${G}`,
  "a lake the book splits": () => `?regs=${SPLIT}`,
  "a lake the book splits, on a view and a tab": () => `?regs=${SPLIT}&view=regs&tab=gear`,
  "a lake the book splits, on a part": () => `?regs=${SPLIT}&part=0`,
  "a box": () => "?fit=-118,49,-114,52",
  "a box on a day": () => "?fit=-118,49,-114,52&date=2026-08-01",
  "a day": () => "?date=2026-08-01",
  // (T2090) the address of the map on a tab
  "the Conditions tab": () => "?browse=conditions",
  "a tab, on a day": () => "?browse=runs&date=2026-08-01",
  "a box, on the Conditions tab": () => "?browse=conditions&fit=-118,49,-114,52&horizon=3",
  "a day gone by": () => `?regs=${RIVER}&view=regs&date=2026-01-01`,
  "a forecast day of a gauge's page": () => `?gauge=${G}&horizon=3`,
  "a forecast day of a water": () => `?regs=${RIVER}&view=conditions&horizon=change`,
  "a tab, a sheet and a scroll": () => `?regs=${RIVER}&view=regs&tab=gear&scroll=40&date=2026-08-01`,
  "a part, on a tab": () => `?regs=${RIVER}&part=1&tab=methods`,
  "a tab beside the Map, which keeps none": () => `?regs=${RIVER}&view=map&tab=gear`,
  "an angler and a theme": () => `?regs=${RIVER}&view=regs&age=u16&residency=resident&theme=dark`,
  "nothing": () => "",
};

/** The links the two are MEANT to read apart, and why. */
const DIFFERENT: Record<string, { q: () => string; why: string; web: (l: Landed) => unknown; phone: (l: Landed) => unknown; is: () => [unknown, unknown] }> = {
  "a tapped point": { q: () => `?regs=${RIVER}&blk=${mid[1]!.blk}&m=${mid[1]!.m}&view=map&here=52.2,-122.1`,
    why: "the web puts \"you are here\" back on a reload of its own address; a link shared to a phone is another person's place",
    web: (l) => waterFrame(l.route)?.at, phone: (l) => waterFrame(l.route)?.at, is: () => [{ lat: 52.2, lon: -122.1 }, null] },
  "a tapped point on a water of one part": { q: () => `?regs=${ONE}&view=regs&here=52.2,-122.1`,
    why: "the same; both open that one part",
    web: (l) => [waterFrame(l.route)?.part, waterFrame(l.route)?.at], phone: (l) => [waterFrame(l.route)?.part, waterFrame(l.route)?.at], is: () => [[0, { lat: 52.2, lon: -122.1 }], [0, null]] },
};

describe("(T1794) one list of links: the web and the phone open the same", () => {
  it.each(Object.keys(LINKS))("%s", async (name) => {
    setFailureSink((e) => said.push((e as Error).message));
    const q = LINKS[name]!();
    const w = await web(q), webSaid = said.splice(0).filter((s) => s.startsWith("link:"));
    const p = await tapped(q), phoneSaid = said.splice(0).filter((s) => s.startsWith("link:"));
    const { startFor, ...at } = p;
    if (p.start) expect(startFor).toBe(waterFrame(p.route)!.item);
    expect({ ...at, reported: phoneSaid }).toEqual({ ...w, reported: webSaid });
  });

  it("and what they open is what the link names (the two are not wrong together)", async () => {
    setFailureSink(() => {});
    const at = async (name: string) => { const f = waterFrame((await tapped(LINKS[name]!())).route); return f && [f.item, f.part, f.view, !!f.parts, !!f.whole, f.gauge ?? null, f.tapSid !== null]; };
    expect(await at("a plain link to a water of several parts")).toEqual([RIVER, null, "map", true, false, null, false]);
    expect(await at("a plain link to a water of one part")).toEqual([ONE, 0, "regs", false, false, null, false]);
    expect(await at("a part by its number")).toEqual([RIVER, 1, "map", false, false, null, false]);
    expect(await at("a part the water has not")).toEqual([RIVER, null, "map", false, false, null, false]);
    expect(await at("a place in another part")).toEqual([RIVER, other, "map", false, false, null, false]);
    expect(await at("a place not on this map, on the Map")).toEqual([RIVER, null, "map", false, true, null, false]);
    expect(await at("an unnamed reach")).toEqual([null, null, "regs", false, false, null, true]);
    expect(await at("an unnamed reach not on this map")).toBeNull();
    expect(await at("a water on a gauge")).toEqual([RIVER, gPart, "conditions", false, false, G, true]);
    expect(await at("a place on another part, and the gauge")).toEqual([RIVER, other, "conditions", false, false, G, false]);
    expect(await at("a lake the book splits")).toEqual([half, null, "map", true, false, null, false]);
    expect((await tapped(LINKS["an unnamed reach, on a tab of its page"]!())).start).toEqual({ tab: "gear", sheet: null, scroll: 0 });
    expect((await tapped(LINKS["a gauge's own page"]!())).route).toEqual({ mode: "gauge", station: G, from: reduce(HOME, { type: "tab", tab: "conditions" }) });
  });

  it.each(Object.keys(DIFFERENT))("meant to differ: %s", async (name) => {
    const d = DIFFERENT[name]!;
    expect([d.web(await web(d.q())), d.phone(await tapped(d.q()))], d.why).toEqual(d.is());
  });

  it.each(["show", "spot", "ix"])("`%s=` is the website's own key: the phone refuses the link by name, never opening something else", async (k) => {
    const q = { show: `?show=${RIVER}`, spot: "?browse=spots&spot=s1", ix: `?regs=${RIVER}&ix=1` }[k]!;
    await expect(tapped(q)).rejects.toThrow(`carries ${k}, which the app does not open yet`);
  });

  it("the address the app writes for a water on a gauge, at a place, opens on the phone", async () => {
    const frame = reduce(HOME, openWater({ item: RIVER, part: other, view: "conditions", gauge: G }));
    const q = routeSearch(frame, "", mid[other]!);
    expect(waterFrame((await tapped(q)).route)).toEqual(waterFrame((await web(q)).route));
    expect(waterFrame((await tapped(q)).route)).toMatchObject({ item: RIVER, part: other, gauge: G });
  });

  it("a water's own page (`/water/<slug>`) opens as the web's does", async () => {
    const page = `<meta name="cift:item" content="${RIVER}">`;
    expect(itemOfWaterPage(page)).toBe(RIVER);
    const p = phone();
    applyAppLink((await resolveAppLink("https://canifishthis.ca/water/some-river?view=map", async () => new Response(page), NOW))!,
                 { setTheme: () => {}, setWho: () => {}, setNotice: () => {}, setAsk: p.read });
    expect((await p.settled()).route).toEqual((await web(`?regs=${RIVER}&view=map`)).route);
  });
});

describe("(T1794) an alert, a notice and a gauge's dot, by the same reader", () => {
  const onOne = reduce(HOME, openWater({ item: "gnis:1" as ItemId, view: "regs" }));
  const open = async (a: OpenAsk | null, from: Route = HOME) => { const p = phone(from); p.read(a!); return p.settled(); };
  const alert = (item: ItemId | null, station: string = G) => askOfAlert({ kind: "gauge", rule: "r1", item, station } as never);

  it("a flow alert opens its water at the gauge's section, as the link to that gauge does, from the map or over another water", async () => {
    const want = waterFrame((await web(`?regs=${RIVER}&view=conditions&gauge=${G}`)).route);
    expect(want).toMatchObject({ item: RIVER, part: gPart, gauge: G });
    for (const from of [HOME, onOne]) expect(waterFrame((await open(alert(RIVER), from)).route)).toEqual(want);
  });
  it("one whose gauge stands on another water, is gone, or was set with no water: the gauge's own page, as its link opens", async () => {
    for (const [item, s] of [[ONE, G], [RIVER, "ZZZZZZZ"], [null, G]] as const) {
      const { route } = await open(alert(item, s), onOne);
      expect([route.mode, route.mode === "gauge" && route.station]).toEqual(["gauge", s]);
    }
    expect((await open(alert(null))).route).toEqual((await web(`?gauge=${G}`)).route);
  });
  it("(T200) a stocked lake alert opens that lake's Facts; one that names several lakes opens the app alone", async () => {
    const stocked = (item: string | null) => askOfAlert({ kind: "stocking", item });
    for (const from of [HOME, onOne]) expect(waterFrame((await open(stocked(RIVER), from)).route)).toMatchObject({ item: RIVER, view: "info" });
    expect(stocked(null)).toBeNull();
  });
  it("a gauge's dot opens the page its link opens", async () => {
    expect((await open(askOfGauge(G), reduce(HOME, { type: "tab", tab: "conditions" }))).route).toEqual((await web(`?gauge=${G}`)).route);
  });
  it("(T1698, T1768) a notice opens the first part it covers, on its Regulations; none known: the water as a link to its Regulations", async () => {
    const at = async (parts: number[] | null) => waterFrame((await open(askOfNotice(RIVER, async () => parts))).route);
    expect(await at([1])).toEqual(waterFrame((await web(`?regs=${RIVER}&part=1&view=regs`)).route));
    expect(await at([0, 1])).toEqual(waterFrame((await web(`?regs=${RIVER}&part=0&view=regs`)).route));
    expect(await at(null)).toEqual(waterFrame((await web(`?regs=${RIVER}&view=regs`)).route));
  });
  it("a notice names no day: the day and forecast day the reader is on stay", async () => {
    const p = phone(), day = new Date(2026, 7, 1, 12);
    p.set({ day, horizon: 3 });
    p.read(alert(RIVER)!);
    expect(await p.settled()).toMatchObject({ day, horizon: 3, start: null, line: null, back: RIVER });
  });
  it("`tapSid` in the frames above is a section of this release", async () => {
    const f = waterFrame((await open(alert(RIVER))).route)!;
    expect(await source.itemForSection(f.tapSid as SectionId)).toBe(RIVER);
  });
});
