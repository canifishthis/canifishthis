import { describe, expect, it, vi } from "vitest";
import { WATER_VIEWS, mintSpotLink, setFailureSink } from "@app/core";
import { AppLinkGone, itemOfWaterPage, linkCanRetry, parseAppLink, resolveAppLink } from "./appLink";
import { parseStartLink, startForFrame } from "./startLink";
import { HOME, waterFrame } from "./route";

const NOW = new Date(2026, 9, 22, 9, 30);   // Thu Oct 22 2026, local
/** no day keys (today, Now) and no page keys (Keep at the top, the session's angler, not whole) */
const D0 = { day: null, past: false, horizon: null };
const P0 = { regs: { tab: "keep", sheet: null, scroll: 0 }, who: null, whole: false };
/** (T1049) the same on a water's Map or Conditions view: no page start */
const PN = { ...P0, regs: null };

const page = (item: string) => `<head><meta name="cift:item" content="${item}"><meta name="cift:region" content="2"></head>`;

describe("(T625) a shared link opened by the installed app", () => {
  it("reads a water page and the start link on our hosts, view default Regulations", () => {
    expect(parseAppLink("https://canifishthis.ca/water/vedder-river", NOW)).toEqual({ slug: "vedder-river", item: null, view: "regs", part: null, theme: null, days: D0, page: P0, problems: [], plain: true });
    expect(parseAppLink("https://staging.canifishthis.ca/water/vedder-river/?view=conditions&date=2030-07-01&horizon=3", NOW))
      .toEqual({ slug: "vedder-river", item: null, view: "conditions", part: null, theme: null,
        days: { day: new Date(2030, 6, 1, 12), past: false, horizon: 3 }, page: PN, problems: [] });
    expect(parseAppLink("https://canifishthis.ca/?regs=gnis:3062&view=map", NOW)).toEqual({ slug: null, item: "gnis:3062", view: "map", part: null, theme: null, days: D0, page: PN, problems: [] });
    expect(parseAppLink("https://canifishthis.ca/", NOW)).toEqual({ slug: null, item: null, view: "regs", part: null, theme: null, days: D0, page: P0, problems: [] });
  });

  it("(T1189) view=info is read, as the web's start link reads it; an unknown view is still refused, naming the views", () => {
    const at = (q: string) => parseAppLink(`https://canifishthis.ca/?regs=gnis:3062&${q}`, NOW);
    expect(at("view=info")?.view).toBe("info");
    expect(parseStartLink(`?regs=gnis:3062&view=info`, NOW)).toBeTruthy();
    for (const v of WATER_VIEWS) expect(at(`view=${v}`)?.view).toBe(v);
    expect(() => at("view=bogus")).toThrow(`app link: view=bogus is not ${WATER_VIEWS.join("|")}`);
  });

  it("is not ours: another host or scheme is null; a link of ours it cannot read throws, naming it", () => {
    expect(parseAppLink("https://example.com/water/x")).toBeNull();
    expect(parseAppLink("canifishthis://water/x")).toBeNull();
    expect(parseAppLink("https://canifishthis.ca/?blk=12&m=300", NOW)?.place).toEqual({ blk: 12, m: 300 });   // (T1698) read now
    expect(() => parseAppLink("https://canifishthis.ca/about")).toThrow(/not a water page/);
    expect(() => parseAppLink("https://canifishthis.ca/water/x?view=bogus")).toThrow(/view=bogus/);
    expect(() => parseAppLink("https://canifishthis.ca/?regs=sid:7:ab")).toThrow(/regs=/);
    expect(() => parseAppLink("https://canifishthis.ca/water/x?regs=gnis:1")).toThrow(/twice/);
  });

  it("(T605) a region page's `/?fit=w,s,e,n` opens the map framed on that box; a bad box, or one beside a water, throws", async () => {
    expect(parseAppLink("https://canifishthis.ca/?fit=-118.82,48.999,-114.074,52.412", NOW))
      .toEqual({ slug: null, item: null, view: "regs", part: null, theme: null, days: D0, page: P0, problems: [], fit: [-118.82, 48.999, -114.074, 52.412] });
    expect(await resolveAppLink("https://staging.canifishthis.ca/?fit=-118.82,48.999,-114.074,52.412", async () => { throw new Error("no fetch"); }, NOW))
      .toEqual({ fit: [-118.82, 48.999, -114.074, 52.412], ...D0 });
    expect(() => parseAppLink("https://canifishthis.ca/?fit=-114,49,-118,52")).toThrow("app link: fit=-114,49,-118,52 is not a box with west < east and south < north");
    expect(() => parseAppLink("https://canifishthis.ca/?fit=a")).toThrow("is not a w,s,e,n box in degrees");
    expect(() => parseAppLink("https://canifishthis.ca/?regs=gnis:1&fit=-118,49,-114,52")).toThrow(/a box beside a water/);
    expect(() => parseAppLink("https://canifishthis.ca/water/x?fit=-118,49,-114,52")).toThrow(/a box beside a water/);
  });

  it("(T1837) a link to a place on the map, copied from the website's address bar, frames the map round it; beside a water it is said and dropped", async () => {
    const at = "https://canifishthis.ca/?lat=49.08&lon=-121.95&z=12";
    const got = await resolveAppLink(at, async () => { throw new Error("no fetch"); }, NOW) as unknown as { fit: number[] };
    expect({ ...got, fit: got.fit.map((x) => Math.round(x * 1e4) / 1e4) }).toEqual({ fit: [-121.9757, 49.0631, -121.9243, 49.0969], ...D0 });
    const day = parseAppLink(`${at}&date=2027-05-01`, NOW)!;
    expect([day.fit?.length, day.days.day?.getMonth()]).toEqual([4, 4]);
    expect(() => parseAppLink("https://canifishthis.ca/?lat=49.08&lon=-121.95", NOW)).toThrow("start link: lat=49.08 is not a map spot without z (lat, lon and z come together)");
    const beside = parseAppLink("https://canifishthis.ca/?regs=gnis:1&lat=49.08&lon=-121.95&z=12", NOW)!;
    expect([beside.item, beside.fit, beside.problems]).toEqual(["gnis:1", undefined,
      ["lat", "lon", "z"].map((k) => `app link: ${k}= does nothing beside a water, a box or a gauge: dropped`)]);
  });

  it("(T2090) the same address copied on another tab opens the same place on that tab; beside a water the tab is said and dropped", async () => {
    const at = "lat=49.1&lon=-121.9&z=9", none = async () => { throw new Error("no fetch"); };
    const plain = await resolveAppLink(`https://canifishthis.ca/?${at}`, none, NOW) as unknown as { fit: number[] };
    for (const tab of ["map", "conditions", "runs", "spots", "more"])
      expect(await resolveAppLink(`https://canifishthis.ca/?browse=${tab}&${at}`, none, NOW)).toEqual({ ...plain, tab });
    expect(await resolveAppLink("https://canifishthis.ca/?browse=conditions", none, NOW)).toEqual({ home: true, tab: "conditions", ...D0 });
    expect(() => parseAppLink(`https://canifishthis.ca/?browse=lakes&${at}`, NOW)).toThrow("app link: browse=lakes is not map|conditions|runs|spots|more");
    expect(() => parseAppLink("https://canifishthis.ca/?browse=conditions&gauge=08MH024", NOW)).toThrow("app link: browse=conditions is not a tab beside a gauge (a link opens one place)");
    // (T2211) the website's own address with its Facts map or page in it
    expect(await resolveAppLink(`https://canifishthis.ca/?browse=runs&facts=stocked`, none, NOW)).toEqual({ home: true, tab: "runs", ...D0 });
    const facts = parseAppLink("https://canifishthis.ca/?regs=gnis:1&view=info&facts=hatch", NOW)!;
    expect([facts.item, facts.view, facts.problems]).toEqual(["gnis:1", "info", []]);
    const beside = parseAppLink("https://canifishthis.ca/?regs=gnis:1&browse=conditions", NOW)!;
    expect([beside.item, beside.tab, beside.problems]).toEqual(["gnis:1", undefined, ["app link: browse= does nothing on a link that names a water: dropped"]]);
  });

  it("(T1194) a web-app `/?gauge=<station>` opens that gauge's page on the phone; a bad station, or one beside a water or a box, throws by name", async () => {
    expect(parseAppLink("https://canifishthis.ca/?gauge=08MH024", NOW))
      .toEqual({ slug: null, item: null, view: "regs", part: null, theme: null, days: D0, page: P0, problems: [], gauge: "08MH024" });
    expect(await resolveAppLink("https://canifishthis.ca/?gauge=08MH024", async () => { throw new Error("no fetch"); }, NOW)).toEqual({ gauge: "08MH024", ...D0 });
    expect(() => parseAppLink("https://canifishthis.ca/?gauge=../x")).toThrow(/gauge=\.\.\/x is not a station id/);
    expect(() => parseAppLink("https://canifishthis.ca/?gauge=08MH024&regs=gnis:1")).toThrow(/gauge=08MH024 is not a station beside a water/);   // (T1516) the Regulations view; the Conditions view opens on it
    expect(() => parseAppLink("https://canifishthis.ca/?gauge=08MH024&fit=-118,49,-114,52")).toThrow(/a gauge beside a water or a box/);
  });

  it("(T1516) a water's Conditions link names the gauge its card opens on: carried to the open, on a water page or `?regs=`; any other view, a bad station or a box beside it throws", async () => {
    const fetcher = async (_u: string) => new Response(page("gnis:3062"));
    for (const url of ["https://canifishthis.ca/water/fraser-river?view=conditions&gauge=08MH024", "https://canifishthis.ca/?regs=gnis:3062&view=conditions&gauge=08MH024"])
      expect(await resolveAppLink(url, fetcher, NOW), url).toEqual({ item: "gnis:3062", view: "conditions", part: null, theme: null, pick: "08MH024", ...D0, ...PN });
    // no gauge: no pick (the water's own lead gauge stands)
    expect(await resolveAppLink("https://canifishthis.ca/?regs=gnis:3062&view=conditions", fetcher, NOW)).not.toHaveProperty("pick");
    expect(() => parseAppLink("https://canifishthis.ca/water/x?gauge=08MH024", NOW)).toThrow(/gauge=08MH024 is not a station beside a water/);
    expect(() => parseAppLink("https://canifishthis.ca/water/x?view=map&gauge=08MH024", NOW)).toThrow(/gauge=08MH024 is not a station beside a water/);
    expect(() => parseAppLink("https://canifishthis.ca/water/x?view=conditions&gauge=../x", NOW)).toThrow(/gauge=\.\.\/x is not a station id/);
  });

  it("(T1516) ONE LOAD PATH: the phone's link and the web's start link open the same frame, the gauge named", async () => {
    const q = "regs=gnis:3062&view=conditions&gauge=08MH024";
    const web = waterFrame(parseStartLink(`?${q}`, NOW)!.route)!;
    expect(web).toMatchObject({ item: "gnis:3062", view: "conditions", gauge: "08MH024" });
    const phone = await resolveAppLink(`https://canifishthis.ca/?${q}`, async () => { throw new Error("no fetch"); }, NOW);
    expect(phone).toMatchObject({ item: "gnis:3062", view: "conditions", pick: web.gauge });
  });

  it("(T1034, T1035) the link's part and theme are carried to the open, never read and dropped; a bad one throws", async () => {
    const fetcher = async (_u: string) => new Response(page("gnis:3062"));
    expect(await resolveAppLink("https://canifishthis.ca/?regs=gnis:3062&view=map&part=2&theme=dark", fetcher, NOW))
      .toEqual({ item: "gnis:3062", view: "map", part: 2, theme: "dark", ...D0, ...PN });
    expect(await resolveAppLink("https://canifishthis.ca/water/vedder-river?part=0&theme=light", fetcher, NOW))
      .toEqual({ item: "gnis:3062", view: "regs", part: 0, theme: "light", ...D0, ...P0 });
  });

  it("(T1034, T1035) a bad part or theme drops THAT key, is reported, and the water still opens", async () => {
    const seen: string[] = [];
    setFailureSink((e) => seen.push(String((e as Error).message)));
    try {
      expect(await resolveAppLink("https://canifishthis.ca/?regs=gnis:3062&part=-1&theme=blue&view=map", async () => { throw new Error("no fetch"); }, NOW))
        .toEqual({ item: "gnis:3062", view: "map", part: null, theme: null, ...D0, ...PN });
      expect(seen).toEqual(["app link: part=-1 is not a part number: opened without a part", "app link: theme=blue is not light|dark: the theme is unchanged"]);
    } finally { setFailureSink(null); }
  });

  it("a water's item comes from its own page (cift:item), the same authority the web start link reads", () => {
    expect(itemOfWaterPage(page("gnis:3062"))).toBe("gnis:3062");
    expect(() => itemOfWaterPage("<head></head>")).toThrow(/names no item/);
    expect(() => itemOfWaterPage(page("garbage"))).toThrow(/names no item/);
  });

  it("resolves a slug through the page on the link's own host; ?regs= needs no fetch; the bare link opens nothing", async () => {
    const fetcher = vi.fn(async (_u: string) => new Response(page("gnis:3062")));
    expect(await resolveAppLink("https://staging.canifishthis.ca/water/vedder-river?view=conditions", fetcher, NOW))
      .toEqual({ item: "gnis:3062", view: "conditions", part: null, theme: null, ...D0, ...PN });
    expect(fetcher).toHaveBeenCalledWith("https://staging.canifishthis.ca/water/vedder-river");
    expect(await resolveAppLink("https://canifishthis.ca/?regs=gnis:5", fetcher, NOW)).toEqual({ item: "gnis:5", view: "regs", part: null, theme: null, plain: true, ...D0, ...P0 });
    expect(await resolveAppLink("https://canifishthis.ca/", fetcher)).toBeNull();
    expect(await resolveAppLink("https://elsewhere.test/water/x", fetcher)).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("(T1140, owner 2026-12-16 \"B: first part + list\") a PLAIN water link is marked; one naming a view, part or page start is not", () => {
    const plain = (u: string) => parseAppLink(u, NOW)?.plain ?? false;
    expect(["/water/vedder-river", "/?regs=gnis:5", "/water/vedder-river?date=2030-07-01", "/?regs=gnis:5&theme=dark&age=adult"]
      .map((p) => plain(`https://canifishthis.ca${p}`))).toEqual([true, true, true, true]);
    expect(["/water/vedder-river?view=regs", "/?regs=gnis:5&view=map", "/?regs=gnis:5&part=1", "/?regs=gnis:5&tab=keep",
            "/?regs=gnis:5&view=map&whole=1", "/?regs=gnis:5&view=conditions&gauge=08MH001", "/", "/?fit=-123,49,-122,50"]
      .map((p) => plain(`https://canifishthis.ca${p}`))).toEqual([false, false, false, false, false, false, false, false]);
  });

  it("(T1698) a key somebody else added (fbclid, utm_...) opens the water as if it were not there; one of the site's own the app cannot read is refused", () => {
    const bare = parseAppLink("https://canifishthis.ca/water/vedder-river", NOW);
    for (const q of ["fbclid=IwAR0", "utm_source=news&utm_medium=mail", "gclid=%E0%A4%A", "x"])
      expect(parseAppLink(`https://canifishthis.ca/water/vedder-river?${q}`, NOW), q).toEqual(bare);
    expect(parseAppLink("https://canifishthis.ca/?fbclid=x", NOW)).toEqual(parseAppLink("https://canifishthis.ca/", NOW));
    expect(() => parseAppLink("https://canifishthis.ca/?show=gnis:5", NOW)).toThrow("carries show, which the app does not open yet");
  });

  it("(T1698) a place is both keys, on its own; a tap beside it changes nothing", () => {
    const at = (q: string) => parseAppLink(`https://canifishthis.ca/water/x?${q}`, NOW);
    expect(at("blk=356363114&m=2000&view=map&here=49.1,-122.0&tap=1")).toEqual({ slug: "x", item: null, view: "map", part: null, theme: null,
      days: D0, page: PN, problems: [], place: { blk: 356363114, m: 2000 } });
    for (const [q, why] of [["blk=1", "blk without m"], ["m=1", "m without blk"], ["blk=a&m=1", "blk=a is not a stream key"], ["blk=1&m=-1", "m=-1 is not a distance in metres"],
                            ["blk=1&m=1&part=2", "names a part beside a place"]] as const)
      expect(() => at(q), q).toThrow(why);
    // (T1794) a gauge beside a water's place is the address the app itself writes (`routeSearch`), as on the web; beside a place with no water, refused
    expect(at("blk=1&m=1&view=conditions&gauge=08MH024")).toMatchObject({ slug: "x", place: { blk: 1, m: 1 }, pick: "08MH024", problems: [] });
    expect(() => parseAppLink("https://canifishthis.ca/?blk=1&m=1&view=conditions&gauge=08MH024", NOW)).toThrow("gauge=08MH024 is not a station");
  });

  it("a page that cannot be read throws, never opening some other water", async () => {
    await expect(resolveAppLink("https://canifishthis.ca/water/gone", async () => new Response("", { status: 404 }))).rejects.toThrow(/answered 404/);
    // (T1925) which failures asking again can help: never an address the app does not read, nor a page the site does not have
    const why = async (url: string, f: () => Promise<Response>) => linkCanRetry(await resolveAppLink(url, f, NOW).catch((e: unknown) => e));
    const at = "https://canifishthis.ca/water/x";
    expect([await why(at, async () => new Response("", { status: 404 })), await why(at, async () => new Response("", { status: 410 })), await why(`${at}?view=nope`, async () => new Response("")),
            await why(at, async () => new Response("", { status: 500 })), await why(at, async () => { throw new Error("no line"); }), await why(at, async () => new Response("<html>Log in</html>"))])
      .toEqual([false, false, false, true, true, true]);
  });

  // MUTATION: any page off /water/ counts as gone -> a Wi-Fi's log-in page takes the Try again away
  it("(T2126) an old address the site sends to its region is a water that is gone; another host's page is a bad line", async () => {
    const landed = (url: string) => async () => Object.defineProperty(new Response("<html></html>"), "url", { value: url });
    const e = (url: string) => resolveAppLink("https://canifishthis.ca/water/x", landed(url), NOW).catch((x: unknown) => x);
    const gone = await e("https://canifishthis.ca/region/8"), login = await e("https://wifi.example/region/8");
    expect([gone instanceof AppLinkGone, linkCanRetry(gone), login instanceof AppLinkGone, linkCanRetry(login)]).toEqual([true, false, false, true]);
  });
});

describe("(T1038) the web start link's other keys, carried by the phone as the web reads them", () => {
  const W = "https://canifishthis.ca/?regs=gnis:3062";
  /** what the phone opens from `W&<q>`, beside what the web's start link opens from `?regs=gnis:3062&<q>` */
  const both = (q: string) => {
    const app = parseAppLink(`${W}&${q}`, NOW)!;
    const web = parseStartLink(`?regs=gnis:3062&${q}`, NOW)!;
    return { app: { ...app.days, ...app.page }, web: { day: web.day, past: web.notice === "day-past", horizon: web.horizon ?? null,
                                                       regs: web.regs, who: web.who, whole: !!waterFrame(web.route)?.whole } };
  };
  it.each([
    ["date", "date=2026-12-24", { day: new Date(2026, 11, 24, 12) }],
    ["date (gone by: today, said)", "date=2026-10-01", { past: true }],
    ["date (today: null)", "date=2026-10-22", {}],
    ["horizon", "horizon=3", { horizon: 3 }],
    // (T1189, T1284) Change is the foot's last cell and is kept; a day past the row has no control: it opens on Now (the link still works)
    ["horizon change", "horizon=change", { horizon: "change" }],
    ["horizon past the row", "horizon=10", { horizon: null }],
    ["tab", "tab=gear", { regs: { tab: "gear", sheet: null, scroll: 0 } }],
    ["sheet", "sheet=pos:pos", { regs: { tab: "keep", sheet: "pos:pos", scroll: 0 } }],
    ["scroll", "tab=licence&scroll=900", { regs: { tab: "licence", sheet: null, scroll: 900 } }],
    ["age", "age=u16", { who: { age: "u16", residency: "resident" } }],
    ["res", "res=non_resident", { who: { age: "adult", residency: "non_resident" } }],
    ["whole", "view=map&whole=1", { whole: true, regs: null }],
  ])("%s lands where the web lands", (_k, q, want) => {
    const { app, web } = both(q);
    expect(app).toEqual({ ...D0, ...P0, ...want });
    expect(app).toEqual(web);
    expect(parseAppLink(`${W}&${q}`, NOW)!.problems).toEqual([]);
  });

  it("a bad value throws, naming it, as the web's start link does (neither opens some other page)", () => {
    for (const [q, msg] of [["date=2026-13-01", "date=2026-13-01 is not a YYYY-MM-DD day"], ["horizon=99", "horizon=99 is not 0|"],
                            ["tab=bogus", "tab=bogus is not a tab"], ["sheet=parts", "sheet=parts is not a sheet key"],
                            ["scroll=-4", "scroll=-4 is not a scroll offset"], ["age=old", "age=old is not adult|u16"],
                            ["res=alien", "res=alien is not resident|"]] as const) {
      expect(() => parseAppLink(`${W}&${q}`, NOW)).toThrow(`app link: ${msg}`);
      expect(() => parseStartLink(`?regs=gnis:3062&${q}`, NOW)).toThrow(`start link: ${msg}`);
    }
  });

  it("a key that does nothing on its link is said, never dropped without a word; the box's link carries its day", async () => {
    const at = (u: string) => parseAppLink(u, NOW)!;
    expect(at(`${W}&whole=1`).problems).toEqual(["app link: whole=1 frames the whole water only as whole=1 on view=map with no part: dropped"]);
    expect(at(`${W}&view=map&part=1&whole=1`).page.whole).toBe(false);
    expect(at("https://canifishthis.ca/?date=2026-12-24&tab=gear").problems).toEqual([
      "app link: tab= does nothing on a link that names no water: dropped"]);
    const box = at("https://canifishthis.ca/?fit=-118,49,-114,52&date=2026-12-24&horizon=3&age=u16");
    expect([box.days, box.problems]).toEqual([{ day: new Date(2026, 11, 24, 12), past: false, horizon: 3 },
                                              ["app link: age= does nothing on a link that names no water: dropped"]]);
    const web = parseStartLink("?fit=-118,49,-114,52&date=2026-12-24&horizon=3", NOW)!;
    expect({ day: web.day, horizon: web.horizon }).toEqual({ day: box.days.day, horizon: box.days.horizon });
    expect(await resolveAppLink("https://canifishthis.ca/?fit=-118,49,-114,52&date=2026-12-24&horizon=3", async () => { throw new Error("no fetch"); }, NOW))
      .toEqual({ fit: [-118, 49, -114, 52], day: new Date(2026, 11, 24, 12), past: false, horizon: 3 });
  });

  it("a water page's link carries them through its page's item", async () => {
    expect(await resolveAppLink("https://canifishthis.ca/water/vedder-river?view=map&whole=1&date=2026-12-24&tab=gear&age=u16", async () => new Response(page("gnis:3062")), NOW))
      .toEqual({ item: "gnis:3062", view: "map", part: null, theme: null, day: new Date(2026, 11, 24, 12), past: false, horizon: null,
                 regs: null, who: { age: "u16", residency: "resident" }, whole: true });
  });
});

describe("(T1038) a link with a day and no water or box: the map on that day, as the web's browse start", () => {
  const none = async () => { throw new Error("no fetch"); };
  it.each([
    ["date", "date=2026-12-24", { day: new Date(2026, 11, 24, 12) }],
    ["horizon", "horizon=3", { horizon: 3 }],
    ["a day gone by (today, said)", "date=2026-10-01", { past: true }],
  ])("%s opens the map there, as the web does", async (_k, q, want) => {
    const got = await resolveAppLink(`https://canifishthis.ca/?${q}`, none, NOW);
    expect(got).toEqual({ home: true, ...D0, ...want });
    const web = parseStartLink(`?${q}`, NOW)!;
    expect([web.route, { day: web.day, past: web.notice === "day-past", horizon: web.horizon }])
      .toEqual([HOME, { day: (got as { day: Date | null }).day, past: (got as { past: boolean }).past, horizon: (got as { horizon: unknown }).horizon }]);
  });
  it("(T1038 review) a water's own keys on it (view, part, theme) are said, never dropped without a word; a box's link too", async () => {
    const seen: string[] = [];
    setFailureSink((e) => seen.push(String((e as Error).message)));
    try {
      expect(await resolveAppLink("https://canifishthis.ca/?date=2026-12-24&view=map&part=1&theme=dark", none, NOW))
        .toEqual({ home: true, ...D0, day: new Date(2026, 11, 24, 12) });
      expect(seen).toEqual(["view", "part", "theme"].map((k) => `app link: ${k}= does nothing on a link that names no water: dropped`));
      seen.length = 0;
      await resolveAppLink("https://canifishthis.ca/?fit=-118,49,-114,52&theme=light", none, NOW);
      expect(seen).toEqual(["app link: theme= does nothing on a link that names no water: dropped"]);
    } finally { setFailureSink(null); }
  });
  it("naming today and Now opens nothing more, as the bare link (the web's start is no link then either)", async () => {
    expect(await resolveAppLink("https://canifishthis.ca/?date=2026-10-22", none, NOW)).toBeNull();
    expect(parseStartLink("?date=2026-10-22", NOW)).toBeNull();
  });
});

describe("(T1038) startForFrame: a link's start is its own water's page's", () => {
  const S = { tab: "gear" as const, sheet: null, scroll: 0 };
  it("handed to that water only; the web's (no water named) to the first page; none is none", () => {
    expect([startForFrame(S, "gnis:1" as never, "gnis:1" as never), startForFrame(S, "gnis:1" as never, "gnis:2" as never),
            startForFrame(S, null, "gnis:2" as never), startForFrame(null, null, "gnis:2" as never)]).toEqual([S, null, S, null]);
  });
});

describe("(T1049) a phone link to a water's Map or Conditions keeps no page start, as the web's", () => {
  it.each(["map", "conditions"])("view=%s: no start; its tab, sheet and scroll are said", (view) => {
    const q = `view=${view}&tab=gear&sheet=pos:pos&scroll=40`;
    const app = parseAppLink(`https://canifishthis.ca/?regs=gnis:3062&${q}`, NOW)!;
    const web = parseStartLink(`?regs=gnis:3062&${q}`, NOW)!;
    expect([app.page.regs, web.regs]).toEqual([null, null]);
    expect(app.problems).toEqual(["tab", "sheet", "scroll"].map((k) => `app link: ${k}= does nothing on view=${view}: dropped`));
    expect(web.dropped).toEqual(app.problems.map((p) => p.replace("app link", "start link")));
  });
});

describe("(T1572) a shared spot's link opened by the installed app", () => {
  const SPOT = { lat: 49.3812, lon: -121.9445, name: "Bar, below the bridge", note: "Park at the gate.", date: "2026-12-14", visits: [] };
  const HASH = frag(mintSpotLink("https://canifishthis.ca", SPOT));
  function frag(l: string) { return l.slice(l.indexOf("#")); }
  const NONE = { slug: null, item: null, view: "regs", part: null, theme: null, days: D0, page: { regs: null, who: null, whole: false }, problems: [] };
  it("reads the spot from the fragment, on both hosts, with or without the trailing slash", () => {
    for (const u of ["https://canifishthis.ca/spot/", "https://canifishthis.ca/spot", "https://staging.canifishthis.ca/spot/"])
      expect(parseAppLink(`${u}${HASH}`, NOW)).toEqual({ ...NONE, spot: SPOT });
  });
  it("carries the visits a sender included", () => {
    const v = [{ at: 1_765_000_000_000, rating: 4, clarity: null, notes: "fish" }];
    const l = mintSpotLink("https://canifishthis.ca", { ...SPOT, visits: v });
    expect(parseAppLink(l, NOW)).toEqual({ ...NONE, spot: { ...SPOT, visits: v } });
  });
  it("a fragment that cannot be read is a bad spot link, and it throws nothing and names nothing of the place", () => {
    for (const u of ["https://canifishthis.ca/spot/", "https://canifishthis.ca/spot/#", "https://canifishthis.ca/spot/#91,0,,,", "https://canifishthis.ca/spot/#v2.abc", "https://canifishthis.ca/spot/#v1.@@@@"])
      expect(parseAppLink(u, NOW)).toEqual({ ...NONE, spotBad: true });
  });
  it("opens as a spot request: the spot, or null for a link that cannot be read; no fetch is made", async () => {
    const fetcher = vi.fn();
    expect(await resolveAppLink(`https://canifishthis.ca/spot/${HASH}`, fetcher, NOW)).toEqual({ spotLink: SPOT, ...D0 });
    expect(await resolveAppLink("https://canifishthis.ca/spot/#nope", fetcher, NOW)).toEqual({ spotLink: null, ...D0 });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("a bad spot link reports nothing (the crash report would carry a place)", async () => {
    const seen: unknown[] = [];
    setFailureSink((r) => { seen.push(r); });
    await resolveAppLink("https://canifishthis.ca/spot/#49.1,-123.1,x", async () => new Response(""), NOW);
    setFailureSink(null);
    expect(seen).toEqual([]);
  });
  it("other paths on our hosts are still refused", () => {
    expect(() => parseAppLink("https://canifishthis.ca/spots/x", NOW)).toThrow(/not a water page/);
  });
});
