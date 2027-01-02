import { describe, expect, it, vi } from "vitest";
import { HOME, reduce, waterFrame } from "./route";
import { openWater } from "./openWater";
import { fitQuery, holdsMapStatus, pageRegion, parseStartLink, reportDropped, routeSearch, slugShard, slugShardPath, SLUG_SHARDS, START_NOTICE_REACH_GONE,
         startNoticeLine, startSpent, WATER_PATH } from "./startLink";
import type { ItemId } from "@app/data";

const NOW = new Date(2026, 9, 22, 9, 30);   // Thu Oct 22 2026, local

describe("parseStartLink (T41: the web test deep link)", () => {
  it("no `regs` → no link: the app opens on the map as always", () => {
    expect([parseStartLink("", NOW), parseStartLink("?foo=1", NOW)]).toEqual([null, null]);
  });

  it("the whole link → the water route (through openWater), the day at local noon, the regs start, who, theme", () => {
    const l = parseStartLink("?regs=gnis:3062&blk=356364584&m=3451&date=2026-10-30&tab=gear&sheet=pos:pos&age=u16&res=non_resident&theme=dark&scroll=900", NOW)!;
    expect({ ...l, day: l.day?.toString() }).toEqual({
      // (T369) the water whole until the place is resolved in the release (`resolveStartLink`)
      route: reduce(HOME, openWater({ item: "gnis:3062" as ItemId, part: null, view: "regs" })),
      day: new Date(2026, 9, 30, 12).toString(),
      regs: { tab: "gear", sheet: "pos:pos", scroll: 900 },
      who: { age: "u16", residency: "non_resident" },
      theme: "dark",
      arrive: "gnis:3062",
      place: { blk: 356364584, m: 3451, view: "regs" },
      notice: null, horizon: null, tap: null,
    });
  });

  it("defaults: part from the store (null), today (null), Keep at the top, no sheet, the profile and theme untouched", () => {
    expect(parseStartLink("?regs=wbk:-22", NOW)).toEqual({
      route: reduce(HOME, openWater({ item: "wbk:-22" as ItemId, part: null, view: "regs" })),
      day: null, regs: { tab: "keep", sheet: null, scroll: 0 }, who: null, theme: null, arrive: "wbk:-22",
      place: null, notice: null, horizon: null, tap: null, plain: true,
    });
  });

  it("(T1189, T1284, DELIBERATE) a link's horizon is read for Now .. +7 and Change; a day past the row is a good link that opens on Now", () => {
    const at = (h: string) => parseStartLink(`?regs=wbk:-22&horizon=${h}`, NOW)!.horizon;
    expect(["0", "1", "5", "7", "change"].map(at)).toEqual([0, 1, 5, 7, "change"]);
    expect(["8", "10"].map(at)).toEqual([null, null]);      // Now: the foot has no such day
    expect(() => parseStartLink("?regs=wbk:-22&horizon=11", NOW)).toThrow(/horizon/);   // a typo is still refused, naming the key
  });

  it("(T369, T1609) `part=` is the same index as the tools' `ix=` (as the phone's app link reads it); beside a place or another part it throws", () => {
    const frame = (q: string) => waterFrame(parseStartLink(q, NOW)!.route);
    expect(frame("?regs=gnis:19986&part=2&view=map")).toEqual(frame("?regs=gnis:19986&ix=2&view=map"));
    expect(frame("?regs=gnis:19986&part=2&view=map")!.part).toBe(2);
    expect(parseStartLink("?regs=gnis:19986&part=2&ix=2", NOW)!.plain).toBeUndefined();   // naming a part is not plain
    const why = (q: string) => { try { parseStartLink(q, NOW); return "no throw"; } catch (e) { return (e as Error).message; } };
    expect([why("?regs=gnis:1&part=x"), why("?regs=gnis:1&blk=1&m=2&part=1"), why("?regs=gnis:1&part=1&ix=2")]).toEqual([
      "start link: part=x is not a part index",
      "start link: part=1 is not a part beside a place (blk, m): a link names one or the other",
      "start link: part=1 is not the same part as ix= (a link names one part)"]);
    const tool = parseStartLink("?regs=gnis:3137&ix=2&view=map", NOW)!;
    expect([waterFrame(tool.route), tool.notice]).toEqual([
      waterFrame(reduce(HOME, openWater({ item: "gnis:3137" as ItemId, part: 2, view: "map" }))), null]);
    const reach = parseStartLink("?blk=356364485&m=257011&view=conditions", NOW)!;
    expect([reach.route, reach.place, reach.arrive, reach.notice]).toEqual([
      HOME, { blk: 356364485, m: 257011, view: "conditions" }, null, null]);
    expect(startNoticeLine({ notice: "place-gone", route: HOME })).toBe(START_NOTICE_REACH_GONE);
  });

  it("(T269) `show`: the map (no water open), arriving at that water; a bad id throws; the first route write drops it", () => {
    expect(parseStartLink("?show=gnis:3062", NOW)).toEqual({
      route: HOME, day: null, regs: { tab: "keep", sheet: null, scroll: 0 }, who: null, theme: null, arrive: "gnis:3062",
      place: null, notice: null, horizon: null });
    expect(() => parseStartLink("?show=Vedder", NOW)).toThrow("start link: show=Vedder is not an item id");
    expect(routeSearch(HOME, "?show=gnis:3062&theme=dark")).toBe("?theme=dark");
  });

  it("(T1010) `fit`: the map framed on a box, nothing open; refused out loud when it is not a box or sits beside a water; the first route write drops it", () => {
    expect(parseStartLink("?fit=-118.5,49,-114.05,52.2", NOW)).toEqual({
      route: HOME, day: null, regs: { tab: "keep", sheet: null, scroll: 0 }, who: null, theme: null, arrive: null,
      place: null, notice: null, horizon: null, fit: [-118.5, 49, -114.05, 52.2] });
    const said = (q: string) => { try { parseStartLink(q, NOW); return "no throw"; } catch (e) { return (e as Error).message; } };
    expect(["?fit=1,2,3", "?fit=a,b,c,d", "?fit=-114,49,-118,52", "?fit=-118,52,-114,49", "?fit=-200,49,-114,52", "?fit=-118,49,-114,95",
            "?fit=1e3,2,3,4", "?show=gnis:3062&fit=-118,49,-114,52", "?regs=gnis:1&fit=-118,49,-114,52"].map(said)).toEqual([
      "start link: fit=1,2,3 is not a w,s,e,n box in degrees", "start link: fit=a,b,c,d is not a w,s,e,n box in degrees",
      "start link: fit=-114,49,-118,52 is not a box with west < east and south < north",
      "start link: fit=-118,52,-114,49 is not a box with west < east and south < north",
      "start link: fit=-200,49,-114,52 is not a box on the globe (lon -180..180, lat -90..90)",
      "start link: fit=-118,49,-114,95 is not a box on the globe (lon -180..180, lat -90..90)",
      "start link: fit=1e3,2,3,4 is not a w,s,e,n box in degrees",
      "start link: fit=-118,49,-114,52 is not a box beside show= (a link frames one or the other)",
      "start link: fit=-118,49,-114,52 is not a box beside a water (regs= or a place)"]);
    expect(routeSearch(HOME, "?fit=-118.5,49,-114.05,52.2&theme=dark")).toBe("?theme=dark");
  });

  it("(T1010) fitQuery writes the box the parser reads, to 3 places rounded outward (it still holds what it was made around)", () => {
    expect(fitQuery([-118.12345, 49.0004, -114.0501, 52.2])).toBe("?fit=-118.124,49,-114.05,52.2");
    expect(parseStartLink(fitQuery([-118.12345, 49.0004, -114.0501, 52.2001]), NOW)!.fit).toEqual([-118.124, 49, -114.05, 52.201]);
  });

  it("today's date is null (Today follows midnight); age alone keeps the default residency, res alone the default age", () => {
    expect([parseStartLink("?regs=gnis:1&date=2026-10-22", NOW)!.day,
            parseStartLink("?regs=gnis:1&age=u16", NOW)!.who, parseStartLink("?regs=gnis:1&res=non_resident_alien", NOW)!.who])
      .toEqual([null, { age: "u16", residency: "resident" }, { age: "adult", residency: "non_resident_alien" }]);
  });

  it("(T620 G12) a day already gone by opens as today, and the start says so; today and later are kept", () => {
    const old = parseStartLink("?regs=gnis:1&date=2026-10-10", NOW)!;
    expect([old.day, old.notice, startNoticeLine(old)]).toEqual([null, "day-past", "The day this link names has passed, so today is shown."]);
    const browse = parseStartLink("?date=2026-10-21", NOW)!;
    expect([browse.day, browse.notice]).toEqual([null, "day-past"]);
    expect(parseStartLink("?regs=gnis:1&date=2026-10-22", NOW)!.notice).toBeNull();
    expect(parseStartLink("?regs=gnis:1&date=2026-10-23", NOW)!.day).toEqual(new Date(2026, 9, 23, 12));
  });

  it("a URL-encoded sheet key is read whole", () => {
    expect([parseStartLink("?regs=gnis:1&sheet=rule%3Azp%3Aconduct%3A%3Ar2", NOW)!.regs!.sheet,
            parseStartLink("?regs=gnis:1&sheet=srcs:gl%7Chook", NOW)!.regs!.sheet])
      .toEqual(["rule:zp:conduct::r2", "srcs:gl|hook"]);
  });

  it("a bad value throws, naming it — a typo never opens some other page silently", () => {
    const bad = ["?regs=Vedder", "?regs=gnis:1&ix=-1", "?regs=gnis:1&blk=1", "?regs=gnis:1&blk=x&m=1", "?blk=1&m=-3", "?regs=gnis:1&date=2026-13-01", "?regs=gnis:1&date=2026-02-30",
                 "?regs=gnis:1&tab=cards", "?regs=gnis:1&sheet=nope", "?regs=gnis:1&age=old", "?regs=gnis:1&res=x",
                 "?regs=gnis:1&theme=blue", "?regs=gnis:1&scroll=up"];
    expect(bad.map((s) => { try { parseStartLink(s, NOW); return "no throw"; } catch (e) { return (e as Error).message; } })).toEqual([
      "start link: regs=Vedder is not an item id", "start link: ix=-1 is not a part index",
      "start link: blk=1 is not a place without m", "start link: blk=x is not a stream key",
      "start link: m=-3 is not a distance in metres",
      "start link: date=2026-13-01 is not a YYYY-MM-DD day", "start link: date=2026-02-30 is not a YYYY-MM-DD day",
      "start link: tab=cards is not a tab", "start link: sheet=nope is not a sheet key", "start link: age=old is not adult|u16",
      "start link: res=x is not resident|non_resident|non_resident_alien", "start link: theme=blue is not light|dark",
      "start link: scroll=up is not a scroll offset"]);
  });

  it("(T698, owner 2026-11-12 \"Remove the screen\") sheet=parts opens no Parts sheet: refused, said, never ignored", () => {
    expect(() => parseStartLink("?regs=gnis:11318&sheet=parts", NOW)).toThrow("start link: sheet=parts is not a sheet key");
  });
});

describe("(T269) a water page's address", () => {
  it("the slug shard is a stable hash in range, the same for the build and the app; the water path is /water/<slug>", () => {
    expect([slugShard("gnis:3062"), slugShard("gnis:3062")]).toEqual([slugShard("gnis:3062"), slugShard("gnis:3062")]);
    const ids = Array.from({ length: 2000 }, (_, i) => `gnis:${i * 37}`);
    const used = new Set(ids.map(slugShard));
    expect([...used].every((n) => n >= 0 && n < SLUG_SHARDS)).toBe(true);
    expect(used.size).toBe(SLUG_SHARDS);                       // spread over every shard
    expect(slugShard("")).toBe(0x811c9dc5 % SLUG_SHARDS);      // FNV-1a's offset basis: pinned, a change re-shards every page
    expect(slugShardPath("gnis:3062")).toMatch(/^\/water-slugs\/\d+\.json$/);
    expect(["/water/vedder-river", "/water/vedder-river/", "/water/", "/region/2"].map((p) => WATER_PATH.exec(p)?.[1] ?? null))
      .toEqual(["vedder-river", "vedder-river", null, null]);
  });
});

describe("(T221) the address follows the route: routeSearch", () => {
  // MUTATION PIN (T2211): a reload on the Stocked map, or on a river's hatch page, came back to Runs and to the cards
  it("(T2211) the chosen Facts map and the open Facts page are in it and read back; a wrong word is refused", () => {
    const keep = (facts: object) => ({ day: null, horizon: 0 as const, facts: facts as never });
    const runs = reduce(HOME, { type: "tab", tab: "runs" }), info = reduce(HOME, { type: "openWater", item: "gnis:4688" as never, view: "info" });
    const map = routeSearch(runs, "", null, keep({ map: "stocked", topic: null })), page = routeSearch(info, "", null, keep({ map: "runs", topic: { item: "gnis:4688", key: "hatch" } }));
    expect([map, page]).toEqual(["?browse=runs&facts=stocked", "?regs=gnis:4688&view=info&facts=hatch"]);
    expect(parseStartLink(map)!.facts).toEqual({ map: "stocked", topic: null });
    expect(parseStartLink(page)!.facts).toEqual({ map: "runs", topic: { item: "gnis:4688", key: "hatch" } });
    // another water's page, and another tab, say nothing of it
    expect(routeSearch(info, "", null, keep({ map: "stocked", topic: { item: "gnis:1", key: "hatch" } }))).toBe("?regs=gnis:4688&view=info");
    expect(() => parseStartLink("?browse=runs&facts=hatch")).toThrow(/facts/);
    expect(() => parseStartLink("?browse=conditions&facts=depth")).toThrow(/facts/);
  });
  it("the water in front as a start link; its other keys kept; browse and an unnamed reach say no water", () => {
    const r = reduce(HOME, { type: "openWater", item: "gnis:4688" as never, part: 2, view: "map" });
    // (T369) the part is a PLACE (made from the release: place.ts), never its index
    expect(routeSearch(r, "?theme=dark&tab=gear&ix=1", { blk: 356364584, m: 3451 }))
      .toBe("?theme=dark&regs=gnis:4688&blk=356364584&m=3451&view=map");
    expect(routeSearch(r)).toBe("?regs=gnis:4688&view=map");
    expect(routeSearch(HOME, "?regs=gnis:1&date=2026-07-01")).toBe("?date=2026-07-01");
    const reach = reduce(HOME, { type: "openWater", item: null, tapSid: 5 as never, view: "conditions" });
    expect([routeSearch(reach), routeSearch(reach, "", { blk: 356364485, m: 257011 })])
      .toEqual(["", "?blk=356364485&m=257011&view=conditions"]);
  });
});

// (T345, owner 2026-11-03) a reload of the Coquitlam's Map view drew every river "Base rules" blue: the map's status was
// held for a Regulations page that the Map view never mounts, so its start was never applied and the hold never ended
describe("(T256, T345) the map's status waits for the regulations page only while that page is in front", () => {
  it("a start on the water's Map or Conditions view holds nothing; one on its Regulations holds until applied", () => {
    const map = parseStartLink("?regs=gnis:19986&ix=2&view=map", NOW)!;
    const cond = parseStartLink("?regs=gnis:19986&ix=2&view=conditions", NOW)!;
    const regs = parseStartLink("?regs=gnis:19986&ix=2", NOW)!;
    // the old rule (`!!regsStart && route.mode === "water"`) held all three, and only the page's start released it;
    // (T1049) a link to the Map or Conditions view now carries no page start at all
    expect([map, cond, regs].map((l) => !!l.regs && l.route.mode === "water")).toEqual([false, false, true]);
    expect([holdsMapStatus(map.route, map.regs), holdsMapStatus(cond.route, cond.regs),
            holdsMapStatus(regs.route, regs.regs), holdsMapStatus(regs.route, null)]).toEqual([false, false, true, false]);
    // the reader leaves the page for the Map view before it applied its start: the hold ends there too
    expect(holdsMapStatus(reduce(regs.route, { type: "view", view: "map" }), regs.regs)).toBe(false);
    expect(holdsMapStatus(HOME, regs.regs)).toBe(false);
  });
});

describe("(T304) pageRegion: the region a water's page names (cift:region)", () => {
  it("reads every bundle region as written", () => {
    for (const r of ["1", "2", "3", "4", "5", "6", "7a", "7b", "8"]) expect(pageRegion(r)).toBe(r);
  });
  it("throws, naming what it got, on a page with none or not a region (the start reads the whole files and reports it)", () => {
    expect(() => pageRegion(null)).toThrow('start link: this water\'s page names no region (no <meta name="cift:region">)');
    expect(() => pageRegion(undefined)).toThrow("names no region");
    for (const bad of ["", "7", "7A", " 2", "9", "2,5"])
      expect(() => pageRegion(bad)).toThrow(`start link: this water's page names region "${bad}", not a region`);
  });
});

describe("(T624) a water page's address, and the slug reader both Shares use", () => {
  it("waterPageAddress drops regs and keeps the rest, as the address bar writes it", async () => {
    const { waterPageAddress } = await import("./startLink");
    expect(waterPageAddress("?regs=gnis:1&view=conditions&date=2030-07-01&horizon=3", "x-river")).toBe("/water/x-river?view=conditions&date=2030-07-01&horizon=3");
    expect(waterPageAddress("?regs=gnis:1", "x-river")).toBe("/water/x-river");
  });
  it("slugReader reads the shard from its origin once; a water not in the shard is null", async () => {
    const { slugReader, slugShardPath } = await import("./startLink");
    const fetcher = vi.fn(async (_u: string) => new Response(JSON.stringify({ "gnis:1": "x-river" })));
    const r = slugReader("https://site.test", fetcher);
    expect(await r.of("gnis:1")).toBe("x-river");
    expect(r.known("gnis:1")).toBe("x-river");
    expect(await r.of("gnis:2")).toBeNull();
    expect(fetcher.mock.calls[0]![0]).toBe(`https://site.test${slugShardPath("gnis:1")}`);
  });
  it("(T716) a site that serves its page for every path (200, text/html) has no shards: undefined, nothing reported; a body that claims JSON and is not one is reported", async () => {
    const { slugReader } = await import("./startLink");
    const { setFailureSink } = await import("@app/core");
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try {
      const html = slugReader("https://old.test", async () => new Response("<!doctype html>", { headers: { "content-type": "text/html; charset=utf-8" } }));
      expect([await html.of("gnis:1"), got.length]).toEqual([undefined, 0]);
      const broken = slugReader("https://bad.test", async () => new Response("<!doctype html>", { headers: { "content-type": "application/json" } }));
      expect([await broken.of("gnis:1"), got.length]).toEqual([undefined, 1]);
    } finally { undo(); }
  });
  it("(T1925) no answer, an error answer and a page in the list's place are \"the site did not say\", and none is kept; a 404 is (this site has no list)", async () => {
    const { slugReader } = await import("./startLink");
    const { setFailureSink } = await import("@app/core");
    const got: string[] = [];
    const undo = setFailureSink((e) => got.push((e as Error).message));
    try {
      const html = () => new Response("<html>Log in</html>", { headers: { "content-type": "text/html" } });
      const good = () => new Response(JSON.stringify({ "gnis:1": "x-river" }));
      const answers = [() => { throw new Error("no line"); }, () => new Response("", { status: 500 }), html, good];
      const r = slugReader("https://weak.test", async () => answers.shift()!());
      expect([await r.of("gnis:1"), await r.of("gnis:1"), await r.of("gnis:1"), await r.of("gnis:1")]).toEqual([undefined, undefined, undefined, "x-river"]);
      expect(got).toEqual(["no line", `slug list: https://weak.test${(await import("./startLink")).slugShardPath("gnis:1")} answered 500`]);
      const none = vi.fn(async () => new Response("", { status: 404 }));
      const bare = slugReader("https://none.test", none);
      expect([await bare.of("gnis:1"), await bare.of("gnis:1"), none.mock.calls.length, got.length]).toEqual([undefined, undefined, 1, 2]);
    } finally { undo(); }
  });
  it("(T1925) a site that never answers is given up after LINK_ASK_MS, and asked again the next time", async () => {
    const { slugReader, LINK_ASK_MS } = await import("./startLink");
    vi.useFakeTimers();
    const asked = vi.fn(() => new Promise<Response>(() => {}));
    vi.stubGlobal("fetch", asked);
    try {
      const r = slugReader("https://hangs.test");
      const said: unknown[] = [];
      void r.of("gnis:1").then((s) => said.push(s));
      await vi.advanceTimersByTimeAsync(LINK_ASK_MS - 1);
      expect(said).toEqual([]);
      await vi.advanceTimersByTimeAsync(1);
      expect(said).toEqual([undefined]);
      void r.of("gnis:1");
      expect(asked).toHaveBeenCalledTimes(2);
    } finally { vi.unstubAllGlobals(); vi.useRealTimers(); }
  });
});

describe("(T1049) a page start on another view", () => {
  it("is dropped (no start waits for the next Regulations page) and said, each key once; on Regulations it is the start", async () => {
    const map = parseStartLink("?regs=gnis:3062&view=map&tab=gear&sheet=pos:pos", NOW)!;
    expect([map.regs, map.dropped]).toEqual([null, ["start link: tab= does nothing on view=map: dropped",
                                                    "start link: sheet= does nothing on view=map: dropped"]]);
    expect(parseStartLink("?regs=gnis:3062&view=conditions", NOW)!.dropped).toBeUndefined();
    const regs = parseStartLink("?regs=gnis:3062&tab=gear&scroll=40", NOW)!;
    expect([regs.regs, regs.dropped]).toEqual([{ tab: "gear", sheet: null, scroll: 40 }, undefined]);
    const { setFailureSink } = await import("@app/core");
    const seen: string[] = [];
    setFailureSink((e) => seen.push((e as Error).message));
    try { reportDropped(map); reportDropped(regs); reportDropped(null); } finally { setFailureSink(null); }
    expect(seen).toEqual(map.dropped);
  });
});

describe("startSpent (T1049 review: a start is used once, by the page it was handed to)", () => {
  it("the start the page spent is cleared; a newer one the host already holds is kept for its page", () => {
    const a = { tab: "licence" as const, sheet: null, scroll: 0 }, b = { tab: "gear" as const, sheet: null, scroll: 0 };
    expect([startSpent(a, a), startSpent(b, a), startSpent(null, a)]).toEqual([null, b, null]);
  });
});

describe("(T1189) the old link keys still land where they did, now under the new words", () => {
  // the owner moved the WORDS (Rules, Info), never the keys: a saved `?browse=runs` or `view=regs` link must keep working
  it("`?browse=runs` opens the tab the bar now calls Info; `?browse=map` the one it calls Rules; `?browse=conditions` as before", () => {
    const tab = (s: string) => parseStartLink(s, NOW)!.route.mode === "browse" ? (parseStartLink(s, NOW)!.route as { tab: string }).tab : null;
    expect([tab("?browse=runs"), tab("?browse=map"), tab("?browse=conditions"), tab("?browse=spots"), tab("?browse=more")])
      .toEqual(["runs", "map", "conditions", "spots", "more"]);
  });

  it("`view=regs` is the card's Rules view, `view=info` its Info view; an unknown view is refused by name, listing the keys", () => {
    const view = (s: string) => waterFrame(parseStartLink(s, NOW)!.route)!.view;
    expect([view("?regs=gnis:3062&view=regs"), view("?regs=gnis:3062&view=info"), view("?regs=gnis:3062&view=conditions"), view("?regs=gnis:3062&view=map")])
      .toEqual(["regs", "info", "conditions", "map"]);
    expect(() => parseStartLink("?regs=gnis:3062&view=runs", NOW)).toThrow("regs|conditions|info|map");
  });

  it("the address of a card on Info says view=info, and reads back the same", () => {
    const r = reduce(HOME, openWater({ item: "gnis:3062" as ItemId, part: null, view: "info" }));
    expect(routeSearch(r)).toBe("?regs=gnis:3062&view=info");
    expect(waterFrame(parseStartLink(routeSearch(r), NOW)!.route)!.view).toBe("info");
  });
});
