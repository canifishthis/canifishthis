/** (T1194) A gauge's route and address: `?gauge=<station>` is the same screen the tap opens; the address round-trips. */
import { describe, expect, it } from "vitest";
import type { ItemId, SectionId, StationId } from "@app/data";
import { HOME, openGauge, openWater, parseStartLink, reduce, routeSearch, waterFrame, waterOpener, type GaugeHome, type GaugeHomeOf, type Route, type RouteAction, type WaterAsk } from "./index";
import { parseAppLink } from "./appLink";
import { landWater, linkSearch, resolveStartLink, type PlaceReads } from "./place";

const tapped = (s: string): Route => reduce(reduce(HOME, { type: "tab", tab: "conditions" }), openGauge(s as StationId));

describe("(T1194) ?gauge=<station>", () => {
  it("opens the SAME route a tap on the dot does (one load path), over the Conditions map", () => {
    expect(parseStartLink("?gauge=08MH024")!.route).toEqual(tapped("08MH024"));
  });
  it("the address of the page is its station, and reads back to the same route", () => {
    const q = routeSearch(tapped("08MH024"), "?theme=dark");
    expect(q).toBe("?theme=dark&gauge=08MH024");
    expect(parseStartLink(q)!.route).toEqual(tapped("08MH024"));
  });
  it("leaving the page drops the address (back on the map says no gauge)", () => {
    expect(routeSearch(reduce(tapped("08MH024"), { type: "back" }), "?gauge=08MH024")).toBe("?browse=conditions");
  });
  it("(T2211) one picked from search's list keeps the list under it; a dot tapped beside the list ends the search", () => {
    const searching = reduce(HOME, { type: "search", open: true });
    expect(reduce(reduce(searching, openGauge("08MH024" as StationId, { found: true })), { type: "back" })).toEqual(searching);
    expect(reduce(reduce(searching, openGauge("08MH024" as StationId)), { type: "back" })).toEqual(HOME);
  });
  it("a malformed station, or a gauge beside another place, is refused by name", () => {
    expect(() => parseStartLink("?gauge=../x")).toThrow(/gauge=/);
    expect(() => parseStartLink("?gauge=08MH024&show=gnis:1")).toThrow(/gauge=/);
  });
  it("(review 2026-11-27) a gauge beside a water or a place is refused by name, never one dropped silently", () => {
    expect(() => parseStartLink("?gauge=08MH024&regs=gnis:3062")).toThrow(/gauge=08MH024 is not a station beside a water/);
    expect(() => parseStartLink("?gauge=08MH024&blk=1&m=2")).toThrow(/gauge=/);
    expect(() => parseStartLink("?gauge=08MH024&browse=map")).toThrow(/gauge=/);
  });
  it("a station the release does not hold still opens the route (the page shows the error, never the map)", () => {
    expect(parseStartLink("?gauge=ZZZZZZZ")!.route).toMatchObject({ mode: "gauge", station: "ZZZZZZZ" });
  });
});

describe("(T1516) ?regs=<item>&view=conditions&gauge=<station>: the water's Conditions card opens on that gauge", () => {
  const opened = (v: string) => waterFrame(parseStartLink(v)!.route)!;
  it("is the frame the gauge page's link builds: the same route as opening the water with the gauge named (one load path)", () => {
    expect(parseStartLink("?regs=gnis:3062&view=conditions&gauge=08MH024")!.route)
      .toEqual(reduce(HOME, openWater({ item: "gnis:3062" as never, view: "conditions", gauge: "08MH024" as StationId })));
    expect(opened("?regs=gnis:3062&view=conditions&gauge=08MH024")).toMatchObject({ view: "conditions", gauge: "08MH024" });
    expect(opened("?regs=gnis:3062&view=conditions")).not.toHaveProperty("gauge");
  });
  it("is a start: a step and a view drop it; (T1683) the address keeps it, so a reload shows the same gauge", () => {
    const r = parseStartLink("?regs=gnis:3062&view=conditions&gauge=08MH024")!.route;
    expect(waterFrame(reduce(r, { type: "view", view: "map" }))).not.toHaveProperty("gauge", "08MH024");
    expect(waterFrame(reduce(r, { type: "part", part: 1 }))).not.toHaveProperty("gauge", "08MH024");
    expect(routeSearch(r, "")).toBe("?regs=gnis:3062&view=conditions&gauge=08MH024");
    expect(routeSearch(reduce(r, { type: "view", view: "map" }), routeSearch(r, ""))).toBe("?regs=gnis:3062&view=map");
  });
  it("a gauge beside any other view is refused by name; a gauge page link still opens the gauge page", () => {
    expect(() => parseStartLink("?regs=gnis:3062&view=map&gauge=08MH024")).toThrow(/gauge=08MH024 is not a station beside a water/);
    expect(() => parseStartLink("?regs=gnis:3062&view=conditions&gauge=../x")).toThrow(/gauge=.*station id/);
    expect(parseStartLink("?gauge=08MH024")!.route).toEqual(tapped("08MH024"));
  });
});

/** (T1683) Tests of WHERE a gauge opens: the section it stands on, whichever way it was asked for. */
describe("(T1683) a gauge opens its own stretch", () => {
  const HOME_AT: GaugeHome = { station: "08NH126" as StationId, item: "gnis:7" as ItemId, sid: 70 as SectionId, at: { lat: 50.2, lon: -116.9 }, part: 3, listed: true };
  const UNLISTED: GaugeHome = { ...HOME_AT, station: "08MH032" as StationId, listed: false };
  const homes: GaugeHomeOf = async (s) => (s === "08NH126" ? HOME_AT : s === "08MH032" ? UNLISTED : null);
  const onGauge = (s: string): WaterAsk => ({ item: "gnis:7" as ItemId, view: "conditions", gauge: s as StationId });
  const STORE = { itemOrd: async () => 1, partLines: async () => [{ partIx: 3, blk: 9, m0: 0, m1: 100 }, { partIx: 5, blk: 9, m0: 100, m1: 200 }],
                    navRows: async () => ({ geo: [{ partIx: 3, midSid: 71 }, { partIx: 5, midSid: 72 }], sections: [] }), parts: async () => [{ partIx: 3 }, { partIx: 5 }],
                  } as unknown as PlaceReads;
  const FRAME = { item: "gnis:7", part: 3, tapSid: 70, at: { lat: 50.2, lon: -116.9 }, view: "conditions", gauge: "08NH126" };
  const drive = (from: Route) => {
    let r = from;
    const o = waterOpener({ itemForSection: async () => null }, (a) => { r = reduce(r, a); }, { now: () => r, gaugeHome: homes, land: (w) => landWater(w, STORE, { itemForSection: async () => null }, homes) });
    return { o, route: () => r, go: (a: RouteAction) => { r = reduce(r, a); } };
  };
  const conditions = reduce(HOME, { type: "tab", tab: "conditions" });

  it("its page goes on to the water at the gauge's section; Back is the map, not the page", async () => {
    const d = drive(tapped("08NH126"));
    expect(await d.o.gauge("08NH126" as StationId)).toBe(true);
    expect(waterFrame(d.route())).toEqual(FRAME);
    expect(reduce(d.route(), { type: "back" })).toEqual(conditions);
  });
  it("one no card can show, or on no water: nothing opens, its own page stays", async () => {
    for (const s of ["08MH032", "ZZZZZZZ"]) {
      const d = drive(tapped(s));
      expect([await d.o.gauge(s as StationId), d.route()]).toEqual([false, tapped(s)]);
    }
  });
  it("a link tapped with search open still opens it: search closing is no move; the reader going elsewhere is", async () => {
    const searching = reduce(HOME, { type: "search", open: true });
    const d = drive(searching), asked = d.o.ask(onGauge("08NH126"));
    d.go({ type: "search", open: false });
    expect([(await asked).routed, waterFrame(d.route())]).toEqual([true, FRAME]);
    const e = drive(searching), dropped = e.o.ask(onGauge("08NH126"));
    e.go({ type: "tab", tab: "spots" });
    expect([(await dropped).routed, waterFrame(e.route())]).toEqual([false, null]);
  });
  it("(T1698) a tapped alert: the water at the gauge's section; a gauge on another water, or no card's, its own page, an open water left first", async () => {
    const onWater = reduce(conditions, openWater({ item: "gnis:9" as ItemId, view: "regs" }));
    for (const from of [conditions, onWater]) {
      const d = drive(from);
      expect([(await d.o.ask({ ...onGauge("08NH126"), rang: true })).routed, waterFrame(d.route())]).toEqual([true, FRAME]);
      for (const [s, item] of [["08NH126", "gnis:8"], ["08MH032", "gnis:7"], ["ZZZZZZZ", "gnis:7"]] as const) {
        const e = drive(from);
        await e.o.ask({ ...onGauge(s), item: item as ItemId, rang: true });
        expect(e.route()).toEqual(tapped(s));
      }
    }
  });
  it("(T1698, T1794) over an open water the water is closed first (a move the Shell's gate may hold), then the gauge's page opens, with a release open or none", async () => {
    const onWater = reduce(conditions, openWater({ item: "gnis:9" as ItemId, view: "regs" }));
    for (const [from, land] of [[onWater, true], [onWater, false]] as const) {
      let r: Route = from; const sent: string[] = [];
      await waterOpener({ itemForSection: async () => null }, (a) => { sent.push(a.type); r = reduce(r, a); },
                        { now: () => r, ...(land ? { land: (w: WaterAsk) => landWater(w, STORE, { itemForSection: async () => null }, homes) } : {}) })
        .ask({ ...onGauge("08MH032"), rang: true });
      expect([sent, r]).toEqual([["close", "openGauge"], tapped("08MH032")]);
    }
  });
  it("its own water picked on its page opens at its section; another water it serves opens as any", async () => {
    const d = drive(tapped("08MH032")), { gauge: _own, ...at } = FRAME;
    await d.o.served("08MH032" as StationId, "gnis:7" as ItemId);
    expect(waterFrame(d.route())).toEqual(at);
    const e = drive(tapped("08MH032"));
    await e.o.served("08MH032" as StationId, "gnis:8" as ItemId);
    expect(waterFrame(e.route())).toMatchObject({ item: "gnis:8", part: null, tapSid: null, view: "conditions" });
  });
  it("a phone link to the water on that gauge: the same frame; one that names a part keeps it", async () => {
    const d = drive(HOME);
    await d.o.ask(onGauge("08NH126"));
    expect(waterFrame(d.route())).toEqual(FRAME);
    await d.o.ask({ ...onGauge("08NH126"), part: 1 });
    expect(waterFrame(d.route())).toMatchObject({ part: 1, tapSid: null, gauge: "08NH126" });
    // no card lists it: its page, from a water as from the map
    await d.o.ask(onGauge("08MH032"));
    expect(d.route()).toEqual({ mode: "gauge", station: "08MH032", from: HOME });
  });
  it("a web link, and a reload of the address the app wrote for it, open that frame", async () => {
    const open = async (q: string) => (await resolveStartLink(parseStartLink(q)!, STORE, { itemForSection: async () => null }, homes)).route;
    const link = await open("?regs=gnis:7&view=conditions&gauge=08NH126");
    expect(waterFrame(link)).toEqual(FRAME);
    const address = await linkSearch(STORE, link);
    expect(address).toBe("?regs=gnis:7&view=conditions&gauge=08NH126");
    expect(waterFrame(await open(address))).toEqual(FRAME);
    // the same address is one the phone app reads: a shared card opens there too, on that gauge
    expect(parseAppLink(`https://canifishthis.ca/${address}`)).toMatchObject({ item: "gnis:7", view: "conditions", pick: "08NH126", problems: [] });
    // an older address that says a place this release has lost: the gauge still says where
    expect(waterFrame(await open("?regs=gnis:7&blk=9&m=9999&view=conditions&gauge=08NH126"))).toEqual(FRAME);
    // a place on ANOTHER part wins: the reader moved there, or the link says so
    expect(waterFrame(await open("?regs=gnis:7&blk=9&m=150&view=conditions&gauge=08NH126"))).toMatchObject({ part: 5, tapSid: null, gauge: "08NH126" });
    expect(await open("?regs=gnis:7&view=conditions&gauge=08MH032")).toEqual(tapped("08MH032"));
  });
});
