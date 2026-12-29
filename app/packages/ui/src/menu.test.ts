/**
 * The menu's state (ui/menu.ts) and the recent error log (ui/errorLog.ts).
 */
import { describe, expect, it } from "vitest";
import { MENU_CLOSED, menuReduce, routeWhere, type MenuAction, type MenuState } from "./menu";
import type { ItemId, SectionId } from "@app/data";
import type { Route } from "./route";
import { createErrorLog, teeConsoleErrors } from "./errorLog";

const run = (...as: MenuAction[]): MenuState => as.reduce(menuReduce, MENU_CLOSED);

describe("the menu's state", () => {
  it("(T48) no drawer: the More tab lists the pages, and a page opens over it (back from the page is the More tab)", () => {
    expect([MENU_CLOSED, run({ type: "page", page: "glossary" }), menuReduce(MENU_CLOSED, { type: "closePage" })])
      .toEqual([{ page: null, term: null, report: null, from: null, under: null, settingsAsked: 0 }, { page: "glossary", term: null, report: null, from: null, under: null, settingsAsked: 0 }, MENU_CLOSED]);
    expect(menuReduce(MENU_CLOSED, { type: "closePage" })).toBe(MENU_CLOSED);
  });

  it("opens a term only on the glossary; closing the page forgets the term", () => {
    expect(run({ type: "page", page: "about" }, { type: "term", id: "bait" }).term).toBeNull();
    const t = run({ type: "page", page: "glossary" }, { type: "term", id: "bait" });
    expect(t.term).toBe("bait");
    expect(menuReduce(t, { type: "closeTerm" })).toEqual({ page: "glossary", term: null, report: null, from: null, under: null, settingsAsked: 0 });
    expect(menuReduce(t, { type: "closePage" })).toEqual(MENU_CLOSED);
  });

  it("(T2120) back from a page opened off About is About; `all` (the ✕, the tour) closes both", () => {
    const s = run({ type: "page", page: "about", from: "more" }, { type: "page", page: "sources", from: "more", under: "about" });
    const about = menuReduce(s, { type: "closePage" });
    expect([about, menuReduce(about, { type: "closePage" }), menuReduce(s, { type: "closePage", all: true })])
      .toEqual([{ ...MENU_CLOSED, page: "about", from: "more" }, MENU_CLOSED, MENU_CLOSED]);
  });

  it("(T2123, owner 2026-12-28) Help's button to Settings closes Help and asks More to open Settings, each time it is pressed", () => {
    const once = run({ type: "page", page: "help", from: "more" }, { type: "settings" });
    expect(once).toEqual({ ...MENU_CLOSED, settingsAsked: 1 });
    expect(menuReduce(menuReduce(once, { type: "page", page: "help" }), { type: "settings" }).settingsAsked).toBe(2);
  });

  it("keeps where a report was asked from, and only for a report", () => {
    const where = { screen: "water · regs", tab: "Gear", place: "Vedder River" };
    expect(run({ type: "page", page: "report", report: where }).report).toEqual(where);
    expect(run({ type: "page", page: "about", report: where }).report).toBeNull();
    expect(run({ type: "page", page: "report", report: where }, { type: "page", page: "report" }).report).toBeNull();
  });
});

describe("the recent error log", () => {
  it("keeps the last N lines, oldest first, stamped with the local time", () => {
    const at = new Date(2026, 9, 21, 9, 5).getTime();
    const log = createErrorLog(3, 240, () => at);
    for (const m of ["one", "two", "three", "four"]) log.record(m);
    expect(log.recent()).toEqual(["09:05 two", "09:05 three", "09:05 four"]);
  });

  it("words an Error, joins the logged values and cuts a long line", () => {
    const at = new Date(2026, 9, 21, 18, 2).getTime();
    const log = createErrorLog(5, 24, () => at);
    log.record("map:", new Error("style failed"));
    log.record("x".repeat(40));
    log.record("   ");
    expect(log.recent()).toEqual(["18:02 map: style failed", `18:02 ${"x".repeat(17)}…`]);
  });

  it("tees console.error once, still calling the console, and undoes", () => {
    const seen: unknown[][] = [];
    const c = { error: (...a: unknown[]) => { seen.push(a); } };
    const log = createErrorLog(5, 240, () => new Date(2026, 0, 1, 7, 30).getTime());
    const undo = teeConsoleErrors(c, log);
    teeConsoleErrors(c, log);                       // a second tee is a no-op
    c.error("regs store:", new Error("fetch failed"));
    expect(seen).toHaveLength(1);
    expect(log.recent()).toEqual(["07:30 regs store: fetch failed"]);
    undo();
    c.error("after");
    expect(log.recent()).toHaveLength(1);
    expect(seen).toHaveLength(2);
  });
});

describe("where the reader was (a report from the More tab or a regulations page)", () => {
  const browse = { mode: "browse", tab: "map", spot: null, adding: null, search: false } as const;

  it("on a browse screen: the tab, and the day the map answers for", () => {
    expect(routeWhere(browse, null)).toEqual({ screen: "map" });
    expect(routeWhere({ ...browse, tab: "conditions" }, "Sat, Oct 25")).toEqual({ screen: "conditions", day: "Sat, Oct 25" });
  });

  it("on a water: its view, the water, the part and the section tapped", () => {
    const r: Route = { mode: "water", from: browse, stack: [
      { item: "1" as ItemId, part: 0, tapSid: 5 as SectionId, at: null, view: "regs" },
      { item: "356308001" as ItemId, part: 2, tapSid: 812345 as SectionId, at: { lat: 49.1, lon: -122 }, view: "conditions" }] };
    expect(routeWhere(r, null)).toEqual({ screen: "water · conditions", water: "356308001", part: 2, section: 812345 });
  });

  it("an unnamed reach has no water and no part; the reach tapped is kept, for the link to its place (T1926)", () => {
    const r: Route = { mode: "water", from: browse, stack: [{ item: null, part: null, tapSid: 9 as SectionId, at: null, view: "conditions" }] };
    expect(routeWhere(r, "Today")).toEqual({ screen: "water · conditions", section: 9, tapped: 9, day: "Today" });
  });
});

