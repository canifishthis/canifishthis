import type { StationId } from "@app/data";
import { describe, expect, it, vi } from "vitest";
import { START_NOTICE_WORDS } from "@app/ui";
import { applyAppLink, nextAsk, shownNotice, stockedRequest, tapRequest, type OpenRequest } from "./appLinkOpen";

const D0 = { day: null, past: false, horizon: null };
const P0 = { regs: { tab: "keep" as const, sheet: null, scroll: 0 }, who: null, whole: false };
/** `req.n`: how many asks after the last one (1: the next) */
const run = (o: Parameters<typeof applyAppLink>[0]) => {
  const setTheme = vi.fn(), setWho = vi.fn(), setNotice = vi.fn();
  let req: OpenRequest | null = null;
  const last = nextAsk();
  applyAppLink(o, { setTheme, setWho, setNotice, setOpenRequest: (f) => { const r = f(); req = { ...r, n: r.n - last }; } });
  return { setTheme, setWho, setNotice, req: req as OpenRequest | null };
};

describe("(T1034, T1035) a tapped link in the app", () => {
  it("its theme is applied, its part and view reach the open request, and the count moves on", () => {
    const { setTheme, req } = run({ item: "gnis:3062" as never, view: "map", part: 2, theme: "dark", ...D0, ...P0 });
    expect(setTheme).toHaveBeenCalledWith("dark");
    expect(req).toEqual({ item: "gnis:3062", view: "map", part: 2, day: null, horizon: 0, regs: P0.regs, n: 1 });
  });
  it("(T1516) a water's Conditions link names its gauge: it reaches the open request, and none names none", () => {
    expect(run({ item: "gnis:3062" as never, view: "conditions", part: null, theme: null, pick: "08MH024" as StationId, ...D0, ...P0 }).req)
      .toEqual({ item: "gnis:3062", view: "conditions", part: null, pick: "08MH024", day: null, horizon: 0, regs: P0.regs, n: 1 });
    expect(run({ item: "gnis:3062" as never, view: "conditions", part: null, theme: null, pick: null, ...D0, ...P0 }).req).not.toHaveProperty("pick");
  });
  it("(T1140) a plain link says so to the Shell (a water of several parts opens its Map, list open); a named one does not", () => {
    expect(run({ item: "gnis:3062" as never, view: "regs", part: null, theme: null, plain: true, ...D0, ...P0 }).req)
      .toEqual({ item: "gnis:3062", view: "regs", part: null, day: null, horizon: 0, regs: P0.regs, plain: true, n: 1 });
    expect(run({ item: "gnis:3062" as never, view: "regs", part: null, theme: null, ...D0, ...P0 }).req).not.toHaveProperty("plain");
  });
  it("(T1698) a place says the part: it reaches the open request, on a water or an unnamed reach; the app's own note says it is one", () => {
    const place = { blk: 356363114, m: 2000 };
    expect(run({ item: null, place, view: "regs", part: null, theme: null, ...D0, ...P0 }).req)
      .toEqual({ item: null, place, view: "regs", part: null, day: null, horizon: 0, regs: P0.regs, n: 1 });
    expect(run({ item: "gnis:3062" as never, place, resumed: true, view: "map", part: null, theme: null, ...D0, ...P0 }).req).toMatchObject({ place, resumed: true });
  });
  it("no theme in the link: the theme is left alone; a box link carries no theme or part", () => {
    expect(run({ item: "gnis:3062" as never, view: "regs", part: null, theme: null, ...D0, ...P0 }).setTheme).not.toHaveBeenCalled();
    const box = run({ fit: [-118, 49, -114, 52], ...D0 });
    expect([box.setTheme.mock.calls.length, box.req]).toEqual([0, { item: null, fit: [-118, 49, -114, 52], day: null, horizon: 0, n: 1 }]);
    // (T1194) a gauge's page link is a request of its own: no water, the station named
    expect(run({ gauge: "08MH024" as StationId, ...D0 }).req).toEqual({ item: null, gauge: "08MH024", day: null, horizon: 0, n: 1 });
  });
});

describe("(T1038) a tapped link hands the Shell what the web's start link hands it", () => {
  const XMAS = new Date(2026, 11, 24, 12);
  it("its day, horizon, page start and whole reach the open request; its angler is the session's", () => {
    const { setWho, setNotice, req } = run({ item: "gnis:3062" as never, view: "map", part: null, theme: null, day: XMAS, past: false,
                                             horizon: 3, regs: { tab: "gear", sheet: "pos:pos", scroll: 40 },
                                             who: { age: "u16", residency: "resident" }, whole: true });
    expect(req).toEqual({ item: "gnis:3062", view: "map", part: null, day: XMAS, horizon: 3,
                          regs: { tab: "gear", sheet: "pos:pos", scroll: 40 }, whole: true, n: 1 });
    expect(setWho).toHaveBeenCalledWith({ age: "u16", residency: "resident" });
    expect(setNotice).toHaveBeenCalledWith(null);
  });
  it("no angler in the link: the session's stands; a day gone by is said in the web's words; a box carries its day", () => {
    const w = run({ item: "gnis:3062" as never, view: "regs", part: null, theme: null, ...D0, past: true, ...P0 });
    expect([w.setWho.mock.calls.length, w.setNotice.mock.calls]).toEqual([0, [[START_NOTICE_WORDS["day-past"]]]]);
    expect(run({ fit: [-118, 49, -114, 52], day: XMAS, past: false, horizon: "change" }).req)
      .toEqual({ item: null, fit: [-118, 49, -114, 52], day: XMAS, horizon: "change", n: 1 });
  });
});

describe("(T1698) a tapped flow alert asks for the gauge that rang", () => {
  const TAP = { kind: "gauge", rule: "r1", station: "08MF005" } as const;
  it("on a river: that water with its gauge chosen; made from the gauge list (no water): the gauge's own page", () => {
    expect([tapRequest({ ...TAP, item: "gnis:8" }, 3), tapRequest({ ...TAP, item: null }, 4)])
      .toEqual([{ item: "gnis:8", rang: "08MF005", n: 3 }, { item: null, gauge: "08MF005", n: 4 }]);
  });
});

it("(T200) a tapped stocked lake alert opens that lake's Facts; one of several lakes asks for none", () => {
  expect([stockedRequest({ kind: "stocking", item: "gnis:8" }, 3), stockedRequest({ kind: "stocking", item: null }, 4)])
    .toEqual([{ item: "gnis:8", view: "info", n: 3 }, null]);
});

describe("(T1038) the notice line", () => {
  it("the start's notice first, else the link's; none once shut", () => {
    expect([shownNotice("a", "b", false), shownNotice(null, "b", false), shownNotice(null, null, false), shownNotice("a", "b", true)])
      .toEqual(["a", "b", null, null]);
    expect([shownNotice(null, null, false, "d"), shownNotice("a", null, false, "d"), shownNotice(null, "b", false, "d"), shownNotice("a", null, true, "d")])
      .toEqual(["d", "a d", "b d", null]);
  });
});

describe("(T1038) a link with a day and no water or box", () => {
  it("asks the Shell for the map on that day and horizon; no theme or angler is read off it", () => {
    const XMAS = new Date(2026, 11, 24, 12);
    const r = run({ home: true, day: XMAS, past: false, horizon: 3 });
    expect([r.req, r.setTheme.mock.calls.length, r.setWho.mock.calls.length])
      .toEqual([{ item: null, home: true, day: XMAS, horizon: 3, n: 1 }, 0, 0]);
  });
});

describe("(T1572) a shared spot's link in the app", () => {
  it("is a request of its own: the spot, no day, no water, no theme and no notice", () => {
    const spot = { lat: 49.5, lon: -123.25, name: "Bar", note: "", date: "", visits: [] };
    const r = run({ spotLink: spot, day: null, past: false, horizon: null });
    expect(r.req).toEqual({ item: null, spot, n: 1 });
    expect([r.setTheme.mock.calls.length, r.setWho.mock.calls.length, r.setNotice.mock.calls.length]).toEqual([0, 0, 0]);
  });
  it("a link that could not be read is a request with a null spot", () => {
    expect(run({ spotLink: null, day: null, past: false, horizon: null }).req).toEqual({ item: null, spot: null, n: 1 });
  });
});
