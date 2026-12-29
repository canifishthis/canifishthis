/**
 * A water's views: the one order the strip draws and the swipe walks, every step from every view, both ends.
 */
import { describe, expect, it } from "vitest";
import { TO_REGULATIONS, WATER_BACK, WATER_GONE_WORDS, WATER_VIEWS, WATER_VIEWS_LABEL, WATER_VIEW_LABEL, stepView, viewTab, waterBackName, waterExit,
         type WaterView } from "./waterViews";

describe("the views and their words", () => {
  it("Rules · Conditions · Facts · Map, left to right (owner 2026-10-21; T1189, owner 2026-11-28: the Info view, and Rules for Regulations; T1401, owner 2026-12-04: Info is called Facts)", () => {
    expect(WATER_VIEWS.map((v) => [v, WATER_VIEW_LABEL[v]]))
      .toEqual([["regs", "Rules"], ["conditions", "Conditions"], ["info", "Facts"], ["map", "Map"]]);
    expect({ WATER_VIEWS_LABEL, TO_REGULATIONS }).toEqual({
      WATER_VIEWS_LABEL: "Views of this water",
      TO_REGULATIONS: { label: "Regulations", hint: "The fishing regulations for this water" },
    });
  });
});

describe("leaving a water (owner 2026-10-22 late): ‹ one layer, × all of them", () => {
  it("the first water's ‹ names the tab it was opened from; a water opened inside another says Back; × always names the tab", () => {
    expect([WATER_BACK, waterExit(1, "Map"), waterExit(2, "Conditions"), waterExit(5, "Map")]).toEqual([
      "Back",
      { back: "Map", close: "Close, back to Map" },
      { back: "Back", close: "Close, back to Conditions" },
      { back: "Back", close: "Close, back to Map" },
    ]);
  });

  it("(T405) the ‹'s name holds the word it shows (WCAG 2.5.3): Back, or Back to the place it names", () => {
    expect([waterExit(1, "Map"), waterExit(2, "Map"), waterExit(1, "Map", true)].map((e) => waterBackName(e.back)))
      .toEqual(["Back to Map", "Back", "Back to Search"]);
  });

  it("(owner 2026-10-22 late) a water over an OPEN SEARCH (a map tap beside it) names search, which is where back goes; " +
     "a water opened from a result never is (the search was consumed: it names the map)", () => {
    expect([waterExit(1, "Map", true), waterExit(2, "Conditions", true), waterExit(1, "Map", false)]).toEqual([
      { back: "Search", close: "Close, back to Search" },
      { back: "Back", close: "Close, back to Search" },
      { back: "Map", close: "Close, back to Map" },
    ]);
  });
});

describe("stepView", () => {
  it("next is the view to the right, prev the view to the left; nothing past either end (no wrap)", () => {
    const rows = WATER_VIEWS.flatMap((v) => (["next", "prev"] as const).map((d) => [v, d, stepView(v, d)]));
    expect(rows).toEqual([
      ["regs", "next", "conditions"], ["regs", "prev", null],
      ["conditions", "next", "info"], ["conditions", "prev", "regs"],
      ["info", "next", "map"], ["info", "prev", "conditions"],
      ["map", "next", null], ["map", "prev", "info"],
    ]);
  });
  it("within a narrower set keeps the one order (the Conditions tab's reach offers Regulations and Conditions)", () => {
    const two: WaterView[] = ["conditions", "regs"];            // given out of order: the order is still the strip's
    expect([stepView("conditions", "prev", two), stepView("conditions", "next", two), stepView("regs", "next", two),
            stepView("map", "prev", two), stepView("regs", "next", ["regs", "map"])])
      .toEqual(["regs", null, "conditions", null, "map"]);
    // (T1189) a nameless reach offers Rules · Conditions · Info: the swipe walks those three and no Map
    expect([stepView("conditions", "next", ["regs", "conditions", "info"]), stepView("info", "next", ["regs", "conditions", "info"])])
      .toEqual(["info", null]);
  });
});

describe("(T2096) a water the app does not have", () => {
  it("says the words the owner picked, whole", () => {
    expect(WATER_GONE_WORDS).toEqual({
      title: "The app does not have this water", body: "Search for its name, or look for it on the map.",
      waiting: "New data is waiting. It may have this water.", search: "Search", map: "Map",
    });
  });
});

describe("(T1342) the Conditions tab on a water no gauge fits", () => {
  it("is named and greyed only on a KNOWN none; unknown and fits leave every tab as it was", () => {
    expect(WATER_VIEWS.map((v) => viewTab(v, "none")))
      .toEqual([{ name: "Rules", grey: false }, { name: "Conditions, no gauge data", grey: true },
                { name: "Facts", grey: false }, { name: "Map", grey: false }]);
    expect(viewTab("conditions", "unknown")).toEqual({ name: "Conditions", grey: false });
    expect(viewTab("conditions", "fits")).toEqual({ name: "Conditions", grey: false });
  });
});
