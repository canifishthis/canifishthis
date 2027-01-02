/**
 * (T2035) The coming days a saved spot's water is closed to all fishing, on the regs fixture release: the Regulations page's own answer
 * for each part the spot can be on.
 * MUTATION: `partsBySpot` -> every part (the Nitinat above its closed stretches is no longer open); the closed-all-year filter off
 * (nothing is ever sure on a river with one such side channel); a part with no rules left out (a tidal spot is closed by the rules upstream);
 * DFO's closure not asked; no answer from the device while the feed is slow; every -> some ("partly" said as closed);
 * (T2088) `barredOf` never asked, or said as closed; `regsLapsedOn` -> false, or the last day itself taken for ended;
 * (T2098) the line of today: `every` -> some; the salmon not asked on a closed page; any one of the open page's guards left out;
 * the lake's other areas not asked;
 * (T2215) a notice taken for open, for closed, on every part, or on days it is not in force; notices not read taken for none.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { INSEASON_FEED_FORMAT, INSEASON_LINKS_FORMAT, likeDays, pickSalmon, plain, setFailureSink, type CaveatVM, type InSeasonChange, type SalmonFacts, type Who } from "@app/core";
import { openRegsFixture, openRegsFixtureWithLines } from "@app/data/release/node";
import { openLineReads } from "@app/data/regs/place";
import type { Spot } from "@app/data/spots";
import { FINFISH_FEED_MS, loadRegsStore } from "./regs";
import { InSeasonContext, type InSeasonNow } from "./inseason";
import { closedDaysAt, noticedDays, spotOffBook, spotTodayAt, useSpotRules, useSpotToday, type ClosedDays, type NoticedDays } from "./spotRules";

const ADULT = { age: "adult", residency: "resident" } as const;
const VEDDER = "gnis:3062", NITINAT = "gnis:23318", WAHLEACH = "gnis:22472", COQUITLAM = "gnis:19986", KITIMAT = "gnis:3225", UPPER_ARM = "wbk:-21", LOWER_ARM = "wbk:-22", PEACE = "gnis:14619", ZYMOETZ = "gnis:3137";
const LOW = "People from outside Canada may not fish here on Fridays, Saturdays and Sundays, Jul 24–May 31, without a licensed guide — downstream of the Limonite Creek confluence";
const HIGH = "People from outside Canada may not fish here on Fridays, Saturdays and Sundays, Jul 24–Dec 31, without a licensed guide — upstream of the Limonite Creek confluence";
const loader = openRegsFixture();
/** (T2215) the in-season changes as the app holds them, read `hours` ago: one notice, "No fishing" from `from`, on `waters` */
const season = (waters: object | null, from = "2026-12-01", to: string | null = null, hours = 1): InSeasonNow => ({ matched: [], unmatched: [], ended: [], release: null, pending: false, data: {
  feed: { format: INSEASON_FEED_FORMAT, fetchedAt: new Date(Date.now() - hours * 3600_000).toISOString(), source: "", removed: [],
          rows: waters ? [{ id: "n", region: "2", water: "A river", effective: "", from, to, change: "No fishing" }] : [] },
  links: { format: INSEASON_LINKS_FORMAT, notices: waters ? { n: { waters } } : {} } } } as InSeasonNow);
const NO_NOTICE = season(null);
const at = async (item: string, spot: { lat: number; lon: number }, dates: string[], of: Parameters<typeof closedDaysAt>[0] = loader, who: Who = ADULT, until: string | null = null, notices: NoticedDays = new Map()) => {
  const r = await closedDaysAt(of, await loadRegsStore(loader), { item, ...spot }, dates, who, until, notices, openLineReads(loader));
  return typeof r === "string" ? r : Object.fromEntries([...r].map(([d, x]) => [d, said(x)]));
};
/** (T2088) a day's note as its sentences */
const said = (x: "closed" | "partly" | CaveatVM) => (typeof x === "string" ? x : x.items.map((i) => plain(i.what)));

/** One chain on every section: DFO closes it to all fishing on Oct 10 (day 283) alone. */
const DFO = { handles: "0".repeat(16), chains: 1, chainOf: () => 0, loaded: [], payload: {
  format: "salmon/4", credit: "Fisheries and Oceans Canada (DFO)", default: 0, regions: {}, scopes: {}, unmapped: [], gears: [],
  verdicts: [{ s: "closed", t: "Not opened by DFO", d: 1 }, { s: "closed", t: "Finfish closure", f: 1 }],
  chains: [{ r: [], w: "", l: [], sp: [0, 1, 2, 3, 4].map(() => [0, 0, 283, 1, 284, 0]), g: [0, -1], m: [0, 3] }] } } as unknown as SalmonFacts;

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("closedDaysAt", () => {
  it("a river closed for part of the year: closed on the days of its closure, and on no other", async () => {
    expect(await at(VEDDER, { lat: 49.0974, lon: -121.9658 }, ["2027-04-30", "2027-05-31", "2027-06-01", "2027-06-30", "2027-07-01"]))
      .toEqual({ "2027-06-01": "closed", "2027-06-30": "closed" });
  });
  it("where the parts near the spot differ that day, it is not said to be closed; up the river, away from them, it is open", async () => {
    expect(await at(NITINAT, { lat: 48.8466, lon: -124.6494 }, ["2027-07-01", "2027-08-31"])).toEqual({ "2027-08-31": "partly" });
    expect(await at(NITINAT, { lat: 48.8799, lon: -124.6012 }, ["2027-07-01", "2027-08-31"])).toEqual({});
  });
  it("a part closed all year counts where the spot is on it, and not for a spot on the open part", async () => {
    expect(await at(WAHLEACH, { lat: 49.19, lon: -121.6529 }, ["2027-02-28", "2027-08-31"])).toEqual({ "2027-02-28": "closed", "2027-08-31": "closed" });
    expect(await at(WAHLEACH, { lat: 49.283, lon: -121.6182 }, ["2027-02-28", "2027-08-31"])).toEqual({});
  });
  it("a spot on tidal water, or outside B.C., is not said to be closed by the rules of the parts beside it", async () => {
    // the Coquitlam's lowest part is tidal, and the part above it is closed in May; the Peace above the border is closed all year
    expect(await at(COQUITLAM, { lat: 49.2257, lon: -122.8054 }, ["2027-05-15", "2027-07-15"])).toEqual({ "2027-05-15": "partly" });
    expect(await at(PEACE, { lat: 56.146, lon: -120.0007 }, ["2027-02-28", "2027-05-15"])).toEqual({});
  });
  it("a day DFO closes to all fishing is closed, though the book is open: from the live feed, from the device when the feed is lost or slow", async () => {
    const vedder = { lat: 49.0974, lon: -121.9658 }, dates = ["2026-10-09", "2026-10-10", "2026-10-11"], shut = { "2026-10-10": "closed" };
    expect(await at(VEDDER, vedder, dates, { salmon: async () => DFO })).toEqual(shut);
    const seen: unknown[] = [], undo = setFailureSink((e) => { seen.push(e); });
    expect(await at(VEDDER, vedder, dates, { salmon: async () => { throw new Error("feed: damaged"); }, salmonOnDevice: async () => DFO })).toEqual(shut);
    undo();
    expect(seen.map(String)).toContain("Error: feed: damaged");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const slow = at(VEDDER, vedder, dates, { salmon: () => new Promise(() => {}), salmonOnDevice: async () => DFO });
    await vi.advanceTimersByTimeAsync(FINFISH_FEED_MS);
    vi.useRealTimers();
    expect(await slow).toEqual(shut);
  });
  it("(T2088) a day the water is closed to this angler says who may not fish and when, never that it is closed; to another angler it is an open day", async () => {
    // below Limonite Creek: nobody from outside Canada without a guide on Fridays, Saturdays and Sundays, Jul 24-May 31 (Jan 1, 2027 is a Friday)
    const low = { lat: 54.543239, lon: -128.481069 }, days = ["2026-12-31", "2027-01-01", "2027-01-03", "2027-01-04"];
    expect(await at(ZYMOETZ, low, days, loader, { age: "adult", residency: "non_resident_alien" })).toEqual({ "2027-01-01": [LOW], "2027-01-03": [LOW] });
    // on the zones' border (Limonite Creek) the spot can be on either: both sentences, once each
    expect(await at(ZYMOETZ, { lat: 54.4988, lon: -127.96 }, ["2026-12-25"], loader, { age: "adult", residency: "non_resident_alien" })).toEqual({ "2026-12-25": [LOW, HIGH] });
    for (const residency of ["resident", "non_resident"] as const) expect(await at(ZYMOETZ, low, days, loader, { age: "adult", residency })).toEqual({});
  });
  it("(T2088) a lake for young and disabled anglers, all year (Idlewild Lake): every day is so for an adult, and open to a child", async () => {
    // no fixture release holds such a water: the Zymoetz's visitors' closure is given the book's own `closed_to` of one
    const real = await loadRegsStore(loader), rules = new Map([...await real.rules()].map(([ix, r]) => [ix, r.export.fields.closed_to
      ? { ...r, export: { ...r.export, fields: { ...r.export.fields, closed_to: { age: ["16_plus"] } } } } : r]));
    const youth = new Proxy(real, { get: (t, k) => { const v = k === "rules" ? async () => rules : Reflect.get(t, k, t) as unknown; return typeof v === "function" ? v.bind(t) as unknown : v; } });
    const ask = async (age: Who["age"]) => closedDaysAt(loader, youth, { item: ZYMOETZ, lat: 54.543239, lon: -128.481069 }, ["2027-01-01"], { age, residency: "resident" }, null, new Map(), openLineReads(loader));
    expect([await ask("adult"), await ask("u16")].map((r) => [...(r as ClosedDays)].map(([d, x]) => [d, said(x)]))).toEqual([[["2027-01-01", [LOW]]], []]);
  });
  it("(T2088) after the book's last day no day is judged by it: not closed, and not one that may be marked; through that day it is", async () => {
    const all = { lat: 49.19, lon: -121.6529 }, days = ["2027-03-30", "2027-03-31", "2027-04-01", "2027-04-02"];   // closed all year
    expect(await at(WAHLEACH, all, days, loader, ADULT, "2027-03-31"))
      .toEqual({ "2027-03-30": "closed", "2027-03-31": "closed", "2027-04-01": "partly", "2027-04-02": "partly" });
    const open = { lat: 49.283, lon: -121.6182 };
    expect(await at(WAHLEACH, open, days, loader, ADULT, "2027-03-31")).toEqual({ "2027-04-01": "partly", "2027-04-02": "partly" });
  });
  it("(T2215) a notice in force: its days are not known to be open, never said to be closed; not the days before or after it; a day the book closes stays closed", async () => {
    const vedder = { lat: 49.0974, lon: -121.9658 }, days = ["2027-05-28", "2027-05-29", "2027-05-31", "2027-06-01", "2027-07-01"];
    const on = (now: InSeasonNow) => at(VEDDER, vedder, days, loader, ADULT, null, noticedDays(now, VEDDER, days));
    // in the two weeks before it the notice is shown as coming: those days are open
    expect(await on(season({ [VEDDER]: { all: true } }, "2027-05-29", "2027-05-31"))).toEqual({ "2027-05-29": "partly", "2027-05-31": "partly", "2027-06-01": "closed" });
    expect(await on(season({ [NITINAT]: { all: true } }))).toEqual({ "2027-06-01": "closed" });
  });
  it("(T2215) a notice on a stretch: the days of a spot on it, and not of one up the river", async () => {
    const held = openRegsFixtureWithLines(), store = await loadRegsStore(held), lines = openLineReads(held), low = { lat: 48.8466, lon: -124.6494 }, high = { lat: 48.8799, lon: -124.6012 }, days = ["2027-07-01"];
    const nav = await store.navRows((await store.itemOrd(NITINAT))!), under = { low: [] as number[], high: [] as number[] };
    for (const part of new Set(nav.sections.map((s) => s.partIx))) {
      // one part alone, as the links name a stretch: its stream and its metres
      const runs = (await Promise.all(nav.sections.filter((s) => s.partIx === part).map((s) => lines.sectionLine(s.sid)))).flatMap((l) => (l ? [[l.blk, l.from, l.from + 1]] : []));
      const notices = runs.length ? noticedDays(season({ [NITINAT]: { runs } }), NITINAT, days) : new Map();
      for (const [name, spot] of [["low", low], ["high", high]] as const)
        if ((await closedDaysAt(held, store, { item: NITINAT, ...spot }, days, ADULT, null, notices, lines) as ClosedDays).get(days[0]!) === "partly") under[name].push(part);
    }
    expect([under.low.length > 0, under.high.length > 0, under.low.filter((p) => under.high.includes(p))]).toEqual([true, true, []]);
  });
  it("(T2215) a notice on a stretch this release cannot place: reported, on every part, and the book's closure is still said", async () => {
    const days = ["2027-05-31", "2027-06-01"], seen: unknown[] = [], undo = setFailureSink((e) => { seen.push(e); });
    const notices = noticedDays(season({ [VEDDER]: { runs: [[1, 0, 1]] } }), VEDDER, days), none = { hasLines: async () => false, sectionLine: async () => null };
    const r = await closedDaysAt(loader, await loadRegsStore(loader), { item: VEDDER, lat: 49.0974, lon: -121.9658 }, days, ADULT, null, notices, none);
    undo();
    expect([[...r as ClosedDays], seen.map(String)]).toEqual([[["2027-05-31", "partly"], ["2027-06-01", "closed"]], ["Error: in-season: this release has no lines file"]]);
  });
  it("(T2215) the notices not read, or read days ago: no day is known to be open, and a closed one is still closed; beyond the border no notice counts", async () => {
    const days = ["2027-05-31", "2027-06-01"], none = { ...NO_NOTICE, data: null };
    for (const now of [season(null, "", null, 24 * 9), none, { ...none, pending: true }, { ...NO_NOTICE, failure: "x" }])
      expect(await at(VEDDER, { lat: 49.0974, lon: -121.9658 }, days, loader, ADULT, null, noticedDays(now, VEDDER, days))).toEqual({ "2027-05-31": "partly", "2027-06-01": "closed" });
    expect(await at(PEACE, { lat: 56.146, lon: -120.0007 }, days, loader, ADULT, null, null)).toEqual({});
  });
  it("a water the release does not hold: there are no rules to ask", async () => {
    expect(await at("gnis:404", { lat: 49, lon: -122 }, ["2027-06-01"])).toBe("none");
  });
});

describe("useSpotRules", () => {
  const spot = (over: Partial<Spot> = {}) => ({ id: "s", item: VEDDER, lat: 49.0974, lon: -121.9658, visits: [{}], ...over }) as unknown as Spot;
  it("nothing is known until it is read, then the days; a spot with no water kept, or no visit, asks nothing", async () => {
    const { result } = renderHook(() => useSpotRules(loader as never, spot(), NO_NOTICE));
    expect(result.current).toBe("unknown");
    await waitFor(() => expect(typeof result.current).toBe("object"));
    expect([...(result.current as ReadonlyMap<string, string>).keys()].every((d) => likeDays(Date.now()).includes(d))).toBe(true);
    for (const over of [{ item: null }, { visits: [] }]) expect(renderHook(() => useSpotRules(loader as never, spot(over), NO_NOTICE)).result.current).toBe("none");
    expect(renderHook(() => useSpotRules(null, spot(), NO_NOTICE)).result.current).toBe("none");
  });
  it("(T2215) a notice that comes while the spot is open: its days are never shown as open again, also while they are read anew", async () => {
    const day = likeDays(Date.now()), l = { ...loader, release: "noticed", manifest: { ...loader.manifest, regulations: { ...loader.manifest.regulations, valid_until: null } } };
    const mine = spot(), { result, rerender } = renderHook(({ now }) => useSpotRules(l as never, mine, now), { initialProps: { now: NO_NOTICE } });
    await waitFor(() => expect(typeof result.current).toBe("object"), { timeout: 20_000 });   // a slow machine reads the release's files for over a second
    const before = result.current as ClosedDays;
    rerender({ now: season({ [VEDDER]: { all: true } }, "2026-12-01") });
    expect(result.current).toBe("unknown");
    await waitFor(() => expect(typeof result.current).toBe("object"), { timeout: 20_000 });
    expect(day.map((d) => (result.current as ClosedDays).get(d))).toEqual(day.map((d) => before.get(d) ?? "partly"));
  }, 50_000);
  it("(T2088) the hook asks with the release's own last day: once it is past, no coming day is judged by its rules", async () => {
    const ended = { ...loader, release: "ended", manifest: { ...loader.manifest, regulations: { ...loader.manifest.regulations, valid_until: "2020-03-31" } } };
    const { result } = renderHook(() => useSpotRules(ended as never, spot(), NO_NOTICE));
    await waitFor(() => expect(typeof result.current).toBe("object"));
    expect([...(result.current as ReadonlyMap<string, string>)]).toEqual(likeDays(Date.now()).map((d) => [d, "partly"]));
  });
  it("a read that fails is reported and leaves it unknown: never taken for open", async () => {
    const seen: unknown[] = [];
    const undo = setFailureSink((e) => { seen.push(e); });
    const broken = { ...loader, manifest: loader.manifest, release: "broken", db: () => Promise.reject(new Error("damaged")) };
    const { result } = renderHook(() => useSpotRules(broken as never, spot(), NO_NOTICE));
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect([result.current, seen.length > 0]).toEqual(["unknown", true]);
    undo();
  });
});

/** DFO read `days` ago, every salmon with this map status (`SALMON_MAP_STATUSES` order: 0 open, 1 release, 2 closed, 3 check)
 *  every day but Oct 10, which is a closure of all fishing (`only`: on these sections alone). */
const OPEN = 1, RELEASE = 2, CLOSED = 3;
const dfoOf = (status: number, days = 0, only?: ReadonlySet<number>) => {
  const iso = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const { payload: p, ...rest } = DFO, v = status === CLOSED ? 0 : 2;
  const chain = (sp: number[]) => ({ r: [], w: "", l: [], sp: [0, 1, 2, 3, 4].map(() => sp), g: [0, -1], m: [0, status] });
  return pickSalmon({ ...rest, chains: 2, chainOf: (sid: number) => (!only || only.has(sid) ? 0 : 1), payload: { ...p, regions: { "2": { asof: iso } }, verdicts: [...p.verdicts, { s: "open", t: "2 per day", n: 2 }],
    chains: [chain([0, v, 283, 1, 284, v]), chain([0, v])] } } as unknown as SalmonFacts,
    { at: "2020-01-01T00:00:00Z" } as never);
};
const tags = (tier: string) => async () => ({ part: () => ({ tags: [{ tier, tag: "x", warn: true, areas: [] }], text: "" }) }) as never;

describe("(T2098) spotTodayAt: the line under a spot's name", () => {
  const BRIDGE = { lat: 49.0985, lon: -121.9585 };
  const say = async (item: string, spot: { lat: number; lon: number }, day: string,
                     o: { dfo?: SalmonFacts | null; who?: Who; until?: string; notices?: InSeasonChange[]; tier?: string } = {}) =>
    spotTodayAt({ salmon: async () => (o.dfo === undefined ? dfoOf(CLOSED) : o.dfo), accessTags: o.tier ? tags(o.tier) : async () => null },
                await loadRegsStore(loader), { item, ...spot }, day, o.who ?? ADULT, o.until ?? null, o.notices ?? [], openLineReads(loader));
  it("open on a day the Rules page says open, whatever DFO says of salmon", async () => {
    for (const s of [OPEN, RELEASE, CLOSED]) expect(await say(VEDDER, BRIDGE, "2026-12-29", { dfo: dfoOf(s) })).toBe("open");
  });
  it("closed only when nothing may be fished: the book's closure with every salmon closed, or DFO's closure of all fishing", async () => {
    expect(await say(VEDDER, BRIDGE, "2027-06-15")).toBe("closed");
    expect(await say(VEDDER, BRIDGE, "2026-10-10", { dfo: dfoOf(OPEN) })).toBe("closed");
  });
  it("closed for game fish while salmon is open, or for release, or DFO is to be asked: nothing is said", async () => {
    for (const s of [OPEN, RELEASE, 4]) expect(await say(VEDDER, BRIDGE, "2027-06-15", { dfo: dfoOf(s) })).toBeNull();
  });
  it("only some of the parts near the spot are closed, or one is tidal or outside B.C.: nothing is said", async () => {
    expect(await say(NITINAT, { lat: 48.8466, lon: -124.6494 }, "2027-07-01")).toBe("open");
    expect(await say(NITINAT, { lat: 48.8466, lon: -124.6494 }, "2027-08-31")).toBeNull();
    expect(await say(COQUITLAM, { lat: 49.2257, lon: -122.8054 }, "2027-07-15")).toBeNull();
    expect(await say(PEACE, { lat: 56.146, lon: -120.0007 }, "2027-02-28")).toBeNull();
  });
  it("closed to this angler alone, or a book that has ended, or no rules for the water: nothing is said", async () => {
    const low = { lat: 54.543239, lon: -128.481069 };
    expect(await say(ZYMOETZ, low, "2027-01-01", { who: { age: "adult", residency: "non_resident_alien" } })).toBeNull();
    expect(await say(ZYMOETZ, low, "2027-01-01")).toBe("open");
    expect(await say(VEDDER, BRIDGE, "2027-04-01", { until: "2027-03-31" })).toBeNull();
    expect(await say("gnis:404", BRIDGE, "2026-12-29")).toBeNull();
  });
  it("(T2125) no fishing from noon (the Little Slocan, noon to midnight from July 16): open until noon; before that it is open; a closure at night alone leaves the answer (the Fraser)", async () => {
    const slocan = { lat: 49.58043, lon: -117.735223 };
    expect([await say("gnis:10895", slocan, "2027-07-14"), await say("gnis:10895", slocan, "2027-08-07")]).toEqual(["open", "noon"]);
    expect(await say("gnis:39325", { lat: 49.664084, lon: -121.407936 }, "2027-08-07")).toBe("open");
  });
  it("(T2125) closed by the clock at other hours, from 9 in the evening: nothing is said", async () => {
    // no fixture water is open and closed so by the clock: the Little Slocan's noon is made 9 in the evening
    const real = await loadRegsStore(loader), nine = new Proxy(real, { get: (t, k) => {
      const v = Reflect.get(t, k, t) as unknown;
      if (typeof v !== "function") return v;
      return k === "segMoments" ? async (ix: number) => JSON.parse(JSON.stringify(await real.segMoments(ix)).replaceAll('"12:00"', '"21:00"')) as unknown : v.bind(t) as unknown;
    } });
    const at = (store: typeof real) => spotTodayAt({ salmon: async () => dfoOf(CLOSED), accessTags: async () => null }, store, { item: "gnis:10895", lat: 49.58043, lon: -117.735223 }, "2027-08-07", ADULT, null, [], openLineReads(loader));
    expect([await at(real), await at(nine)]).toEqual(["noon", null]);
  });
  it("a bank closed to all fishing (the west half by the Kitimat hatchery's outfall): the spot may be on it, so nothing is said; up the river it is open", async () => {
    expect(await say(KITIMAT, { lat: 54.0392, lon: -128.6756 }, "2026-12-29")).toBeNull();
    expect(await say(KITIMAT, { lat: 54.12, lon: -128.6132 }, "2026-12-29")).toBe("open");
  });
  it("by the edge of a split lake's other area, that area is asked too: another answer there, and nothing is said; away from it, its own answer (Kootenay Lake's west arms)", async () => {
    const store = await loadRegsStore(loader), arm = new Set<number>((await store.navRows((await store.itemOrd(LOWER_ARM))!)).sections.map((s) => s.sid));
    const edge = { lat: 49.57, lon: -117.215 }, up = { lat: 49.6, lon: -117.15 }, day = "2026-10-10";   // the day DFO closes the arm alone
    const dfo = dfoOf(OPEN, 0, arm);
    expect([await say(UPPER_ARM, edge, "2026-12-29", { dfo }), await say(UPPER_ARM, edge, day, { dfo }), await say(UPPER_ARM, up, day, { dfo })]).toEqual(["open", null, "open"]);
    const notice = { id: "n", waters: { [LOWER_ARM]: { all: true } } } as unknown as InSeasonChange;
    expect([await say(UPPER_ARM, edge, "2026-12-29", { notices: [notice] }), await say(UPPER_ARM, up, "2026-12-29", { notices: [notice] })]).toEqual([null, "open"]);
  });
  it("DFO's closures not read, read too long ago, or read into a feed the app cannot use: nothing is said, open or closed", async () => {
    for (const dfo of [null, dfoOf(CLOSED, 60), pickSalmon(DFO, null), DFO])
      for (const day of ["2026-12-29", "2027-06-15"]) expect(await say(VEDDER, BRIDGE, day, { dfo })).toBeNull();
  });
  it("land nobody may enter, or an in-season notice on the part: nothing is said; other land tags leave the answer", async () => {
    expect(await say(VEDDER, BRIDGE, "2026-12-29", { tier: "no_access" })).toBeNull();
    expect(await say(VEDDER, BRIDGE, "2026-12-29", { tier: "private" })).toBe("open");
    const notice = { id: "n", waters: { [VEDDER]: { all: true } } } as unknown as InSeasonChange;
    for (const day of ["2026-12-29", "2027-06-15"]) expect(await say(VEDDER, BRIDGE, day, { notices: [notice] })).toBeNull();
  });
});

describe("(T2098) spotOffBook: what a spot's Rules open where no part with rules reaches it", () => {
  const off = async (item: string, at: { lat: number; lon: number }) => spotOffBook(await loadRegsStore(loader), { item, ...at });
  it("tidal water opens its tidal part (the Fraser at New Westminster), beyond the border nothing (the Kootenay in Montana)", async () => {
    expect([await off("gnis:39325", { lat: 49.1996, lon: -122.6858 }), await off("gnis:14097", { lat: 48.4, lon: -115.5 })]).toEqual([{ part: 0 }, "outside"]);
  });
  it("where a part with rules reaches the spot too, or alone, it is not asked: the nearest part with rules opens", async () => {
    expect([await off("gnis:39325", { lat: 49.664084, lon: -121.407936 }), await off(COQUITLAM, { lat: 49.2257, lon: -122.8054 }), await off("gnis:404", { lat: 49, lon: -122 })]).toEqual([null, null, null]);
  });
});

describe("(T2098) useSpotToday", () => {
  const spot = { id: "s", item: VEDDER as string | null, lat: 49.0985, lon: -121.9585 } as Pick<Spot, "id" | "item" | "lat" | "lon">;
  const during = (season: object) => renderHook(() => useSpotToday(loader as never, spot),
    { wrapper: ({ children }) => <InSeasonContext.Provider value={{ matched: [], unmatched: [], ended: [], data: null, release: null, ...season }}>{children}</InSeasonContext.Provider> });
  it("not known, then the line, for a spot with no visit too; a spot with no water says nothing", async () => {
    const day = likeDays(Date.now())[0]!, says = await spotTodayAt({ salmon: async () => dfoOf(CLOSED), accessTags: async () => null }, await loadRegsStore(loader),
      { item: VEDDER, lat: spot.lat, lon: spot.lon }, day, ADULT, null, [], openLineReads(loader));
    expect(says).toBe(day.slice(5, 7) === "06" ? "closed" : "open");
    const l = { ...loader, manifest: { ...loader.manifest, regulations: { ...loader.manifest.regulations, valid_until: null } }, salmon: async () => dfoOf(CLOSED), accessTags: async () => null } as never;
    const { result } = renderHook(() => useSpotToday(l, spot));
    expect(result.current).toBe("reading");
    // 20000: how long the test waits, in ms; no number of the release
    await waitFor(() => expect(result.current).toBe(says), { timeout: 20_000 });
    expect(renderHook(() => useSpotToday(l, { ...spot, item: null })).result.current).toBeNull();
    expect(renderHook(() => useSpotToday(null, spot)).result.current).toBeNull();
  });
  it("(T2215) a notice still to come leaves the line; the same notice in force, or put on this water while the spot is open, takes it away", async () => {
    const l = { ...loader, release: "today-noticed", manifest: { ...loader.manifest, regulations: { ...loader.manifest.regulations, valid_until: null } }, salmon: async () => dfoOf(CLOSED), accessTags: async () => null } as never;
    let now: InSeasonNow = NO_NOTICE;
    const on = (phase: string, item: string) => { now = { ...NO_NOTICE, matched: [{ id: "n", phase, waters: { [item]: { all: true } } }] as unknown as InSeasonChange[] }; };
    on("upcoming", VEDDER);
    const { result, rerender } = renderHook(() => useSpotToday(l, spot), { wrapper: ({ children }) => <InSeasonContext.Provider value={now}>{children}</InSeasonContext.Provider> });
    const line = async () => { await waitFor(() => expect(result.current).not.toBe("reading"), { timeout: 20_000 }); return result.current; };
    const said = [await line()];
    for (const item of [NITINAT, VEDDER]) { on("in force", item); rerender(); said.push(await line()); }
    expect([said[0] === "open" || said[0] === "closed", said[1] === said[0], said[2]]).toEqual([true, true, null]);
  });
  it("a read that fails says nothing and is reported", async () => {
    const seen: unknown[] = [], undo = setFailureSink((e) => { seen.push(e); });
    // no last day: past the book's own nothing is said without a read, so no read could fail
    const l = { ...loader, release: "broken-today", manifest: { ...loader.manifest, regulations: { ...loader.manifest.regulations, valid_until: null } },
                db: () => Promise.reject(new Error("damaged")) } as never;
    const { result } = renderHook(() => useSpotToday(l, spot));
    await waitFor(() => expect(result.current).toBeNull());
    expect(seen.length).toBeGreaterThan(0);
    undo();
  });
  it("in-season changes that did not come, or could not be read: nothing is said; still on their way: not known", async () => {
    expect(during({ pending: true }).result.current).toBe("reading");
    expect(during({ pending: false }).result.current).toBeNull();
    expect(during({ pending: false, failure: "x" }).result.current).toBeNull();
    // MUTATION: `inSeasonOldAt` not asked -> "Open today" over a closure that was posted since
    const read = (hours: number) => during({ pending: false, data: { feed: { fetchedAt: new Date(Date.now() - hours * 3600_000).toISOString(), rows: [] }, links: null } }).result.current;
    expect([read(1), read(24 * 9)]).toEqual(["reading", null]);
  });
});
