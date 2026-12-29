/**
 * (T1306) THE ONE TABLE of where More's rows show (menu/where.ts), pinned against what is drawn on each surface: the
 * website's More lists no offline-map or other phone-only row, a phone's lists no website-only row, and a row with no
 * entry cannot ship (every group is held to its full key list).
 */
import { describe, expect, it } from "vitest";
import { dataVM, dataRowsOn, DATA_ROWS, menuVM, MORE_ROWS, type DataInput } from "./more";
import { MORE_WHERE, showsOn, SOURCE_ORDER, MENU_WORDS, type Surface } from "./menu";
import { helpVM } from "./help";

const NOW = Date.parse("2026-10-22T18:00:00Z");
const DATA: DataInput = {
  sources: null, validUntil: null, tiles: null, tilesPaired: true, feedFetchedAt: null, now: NOW, newRelease: null,
  updates: { sources: [], release: null },
};
const SURFACES: readonly Surface[] = ["app", "web"];

describe("MORE_WHERE: every row has one entry", () => {
  it("pages: every menu page, and Settings, no more and no fewer", () => {
    expect(Object.keys(MORE_WHERE.pages).sort()).toEqual([...Object.keys(MENU_WORDS.items), "settings"].sort());
  });
  it("sources: every source the app reads", () => {
    expect(Object.keys(MORE_WHERE.sources).sort()).toEqual([...SOURCE_ORDER].sort());
    expect([...DATA_ROWS]).toEqual([...SOURCE_ORDER]);
  });
  it("every entry is both, app or web", () => {
    for (const g of Object.values(MORE_WHERE)) for (const [k, w] of Object.entries(g)) expect(["both", "app", "web"], k).toContain(w);
  });
});

describe("what More lists on the website and in the app", () => {
  const pages = (surface: Surface) => menuVM({ data: DATA, contact: null, notifications: true, surface }).rows.map((r) => r.k);

  it("the website's list: no Offline maps, no Notifications", () => {
    expect(pages("web")).toEqual(["help", "glossary", "sources", "about", "report"]);
  });
  it("the app's list: Offline maps and Notifications too", () => {
    expect(pages("app")).toEqual(["offline", "notifications", "help", "glossary", "sources", "about", "report"]);
  });
  it("each surface lists exactly the pages the table gives it, in MORE_ROWS' order (notifications needs the capability too)", () => {
    for (const s of SURFACES) expect(pages(s)).toEqual(MORE_ROWS.filter((k) => showsOn(MORE_WHERE.pages[k], s)));
    expect(menuVM({ data: DATA, contact: null, surface: "app" }).rows.map((r) => r.k)).not.toContain("notifications");
  });
  it("a surface not said is the phone's (the existing callers)", () => {
    expect(menuVM({ data: DATA, contact: null, notifications: true }).rows.map((r) => r.k)).toEqual(pages("app"));
  });

  it("the Data block: the update service's lines are the app's; neither surface draws an offline line (owner 2026-12-17)", () => {
    const web = dataVM({ ...DATA, surface: "web" }), app = dataVM({ ...DATA, surface: "app" });
    expect([web.updates === null, app.updates === null]).toEqual([true, false]);
    expect("offline" in web || "offline" in app).toBe(false);
  });
  it("(T1465, T1413) a page too old for the data: the website says reload, the phone says update the app; nothing when it is not", () => {
    const feed = { k: "gauges" as const, checkedAt: NOW, updatedAt: NOW, error: null, failedAt: null, offline: false };
    const release = { phase: "app-too-old" as const, progress: null };
    const said = (surface: Surface, updates: DataInput["updates"], siteNewer = true) => {
      const vm = dataVM({ ...DATA, updates, surface, siteNewer });
      return [vm.reload, vm.updates?.notice ?? null];
    };
    const RELOAD = { line: "New data needs a new page. Reload this page.", button: "Reload" };
    // the release needs newer code, then a live feed alone does
    expect(said("web", { sources: [feed], release })).toEqual([RELOAD, null]);
    expect(said("web", { sources: [feed, { ...feed, k: "dfo", needsApp: "9.9.9" }], release: null })).toEqual([RELOAD, null]);
    // a feed with no row of its own (run timing) asks for it
    expect(said("web", { sources: [feed], release: null, needsApp: "9.9.9" })).toEqual([RELOAD, null]);
    // (T1698) the site still serves this page's code, or that is not known: a reload would only lose the map, so none is offered
    expect([said("web", { sources: [feed], release }, false), dataVM({ ...DATA, updates: { sources: [feed], release }, surface: "web" }).reload]).toEqual([[null, null], null]);
    expect(said("app", { sources: [feed], release })).toEqual([null, "Update the app to get new regulations"]);
    expect(said("web", { sources: [feed], release: { phase: "current", progress: null } })).toEqual([null, null]);
    expect(said("web", { sources: [{ ...feed, error: "HTTP 500" }], release: { phase: "ready", progress: null } })).toEqual([null, null]);
    expect(said("web", null)).toEqual([null, null]);
  });
  it("the Data block's source rows follow the table on each surface", () => {
    for (const s of SURFACES) expect(dataVM({ ...DATA, surface: s }).rows.map((r) => r.k)).toEqual([...dataRowsOn(s)]);
  });
});

describe("Help follows the same table", () => {
  it("the bell is the app's: the website's Help has no bell section", () => {
    const keys = (s: Surface) => helpVM(s).map((x) => x.key);
    expect(keys("web")).not.toContain("bell");
    expect(keys("app")).toContain("bell");
    for (const s of SURFACES) expect(keys(s).includes("bell")).toBe(showsOn(MORE_WHERE.help.bell, s));
  });
});

describe("Settings and Help's buttons are pinned to the table too", () => {
  it("the table says: the mobile-data setting is the app's, the low-bandwidth mode the website's, the Offline maps button the app's", () => {
    expect({ mobileData: MORE_WHERE.settings.mobileData, lowData: MORE_WHERE.settings.lowData, offlineButton: MORE_WHERE.help.offlineButton })
      .toEqual({ mobileData: "app", lowData: "web", offlineButton: "app" });
    expect(Object.entries(MORE_WHERE.settings).filter(([, w]) => w !== "both").map(([k]) => k).sort()).toEqual(["lowData", "mobileData", "textSize"]);
    expect(MORE_WHERE.settings.textSize).toBe("app");   // (T2144) a browser does not follow the phone's text size
  });
});
