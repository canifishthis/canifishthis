import type { StationId } from "@app/data";
import { describe, expect, it, vi } from "vitest";
import { START_NOTICE_WORDS, type NumberedAsk } from "@app/ui";
import { applyAppLink, numbered, shownNotice } from "./appLinkOpen";

const D0 = { day: null, past: false, horizon: null };
const P0 = { regs: { tab: "keep" as const, sheet: null, scroll: 0 }, who: null, whole: false };
/** `req.n`: how many asks after the last one (1: the next) */
const run = (o: Parameters<typeof applyAppLink>[0]) => {
  const setTheme = vi.fn(), setWho = vi.fn(), setNotice = vi.fn();
  let req: NumberedAsk | null = null;
  const last = numbered({ to: "map" }).n;
  applyAppLink(o, { setTheme, setWho, setNotice, setAsk: (r) => { req = { ...r, n: r.n - last }; } });
  return { setTheme, setWho, setNotice, req: req as NumberedAsk | null };
};

describe("(T1034, T1035) a tapped link in the app", () => {
  it("its theme is applied, its part and view reach the open request, and the count moves on", () => {
    const { setTheme, req } = run({ item: "gnis:3062" as never, view: "map", part: 2, theme: "dark", ...D0, ...P0 });
    expect(setTheme).toHaveBeenCalledWith("dark");
    expect(req).toEqual({ to: "water", water: { item: "gnis:3062", view: "map", part: 2, whole: false }, day: null, horizon: 0, regs: P0.regs, n: 1 });
  });
  it("(T1516) a water's Conditions link names its gauge: it reaches the open request, and none names none", () => {
    expect(run({ item: "gnis:3062" as never, view: "conditions", part: null, theme: null, pick: "08MH024" as StationId, ...D0, ...P0 }).req)
      .toEqual({ to: "water", water: { item: "gnis:3062", view: "conditions", part: null, whole: false, gauge: "08MH024" }, day: null, horizon: 0, regs: P0.regs, n: 1 });
    expect(run({ item: "gnis:3062" as never, view: "conditions", part: null, theme: null, pick: null, ...D0, ...P0 }).req).not.toHaveProperty("water.gauge");
  });
  it("(T1140) a plain link says so to the Shell (a water of several parts opens its Map, list open); a named one does not", () => {
    expect(run({ item: "gnis:3062" as never, view: "regs", part: null, theme: null, plain: true, ...D0, ...P0 }).req)
      .toEqual({ to: "water", water: { item: "gnis:3062", view: "regs", part: null, whole: false, plain: true }, day: null, horizon: 0, regs: P0.regs, n: 1 });
    expect(run({ item: "gnis:3062" as never, view: "regs", part: null, theme: null, ...D0, ...P0 }).req).not.toHaveProperty("water.plain");
  });
  it("(T1698) a place says the part: it reaches the open request, on a water or an unnamed reach; the app's own note says it is one", () => {
    const place = { blk: 356363114, m: 2000 };
    expect(run({ item: null, place, view: "regs", part: null, theme: null, ...D0, ...P0 }).req)
      .toEqual({ to: "water", water: { item: null, place, view: "regs", part: null, whole: false }, day: null, horizon: 0, regs: P0.regs, n: 1 });
    expect(run({ item: "gnis:3062" as never, place, resumed: true, view: "map", part: null, theme: null, ...D0, ...P0 }).req).toMatchObject({ water: { place, missedView: "map" }, quiet: true });
  });
  it("no theme in the link: the theme is left alone; a box link carries no theme or part", () => {
    expect(run({ item: "gnis:3062" as never, view: "regs", part: null, theme: null, ...D0, ...P0 }).setTheme).not.toHaveBeenCalled();
    const box = run({ fit: [-118, 49, -114, 52], ...D0 });
    expect([box.setTheme.mock.calls.length, box.req]).toEqual([0, { to: "box", box: [-118, 49, -114, 52], day: null, horizon: 0, n: 1 }]);
    // (T1194) a gauge's page link is a request of its own: no water, the station named
    expect(run({ gauge: "08MH024" as StationId, ...D0 }).req).toEqual({ to: "gauge", station: "08MH024", day: null, horizon: 0, n: 1 });
  });
});

describe("(T1038) a tapped link hands the Shell what the web's start link hands it", () => {
  const XMAS = new Date(2026, 11, 24, 12);
  it("its day, horizon, page start and whole reach the open request; its angler is the session's", () => {
    const { setWho, setNotice, req } = run({ item: "gnis:3062" as never, view: "map", part: null, theme: null, day: XMAS, past: false,
                                             horizon: 3, regs: { tab: "gear", sheet: "pos:pos", scroll: 40 },
                                             who: { age: "u16", residency: "resident" }, whole: true });
    expect(req).toEqual({ to: "water", water: { item: "gnis:3062", view: "map", part: null, whole: true }, day: XMAS, horizon: 3,
                          regs: { tab: "gear", sheet: "pos:pos", scroll: 40 }, n: 1 });
    expect(setWho).toHaveBeenCalledWith({ age: "u16", residency: "resident" });
    expect(setNotice).toHaveBeenCalledWith(null);
  });
  it("no angler in the link: the session's stands; a day gone by is said in the web's words; a box carries its day", () => {
    const w = run({ item: "gnis:3062" as never, view: "regs", part: null, theme: null, ...D0, past: true, ...P0 });
    expect([w.setWho.mock.calls.length, w.setNotice.mock.calls]).toEqual([0, [[START_NOTICE_WORDS["day-past"]]]]);
    expect(run({ fit: [-118, 49, -114, 52], day: XMAS, past: false, horizon: "change" }).req)
      .toEqual({ to: "box", box: [-118, 49, -114, 52], day: XMAS, horizon: "change", n: 1 });
  });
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
      .toEqual([{ to: "map", day: XMAS, horizon: 3, n: 1 }, 0, 0]);
  });
});

describe("(T1572) a shared spot's link in the app", () => {
  it("is a request of its own: the spot, no day, no water, no theme and no notice", () => {
    const spot = { lat: 49.5, lon: -123.25, name: "Bar", note: "", date: "", visits: [] };
    const r = run({ spotLink: spot, day: null, past: false, horizon: null });
    expect(r.req).toEqual({ to: "spot", spot, n: 1 });
    expect([r.setTheme.mock.calls.length, r.setWho.mock.calls.length, r.setNotice.mock.calls.length]).toEqual([0, 0, 0]);
  });
  it("a link that could not be read is a request with a null spot", () => {
    expect(run({ spotLink: null, day: null, past: false, horizon: null }).req).toEqual({ to: "spot", spot: null, n: 1 });
  });
});
