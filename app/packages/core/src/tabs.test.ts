/**
 * (T1189, owner 2026-11-28) THE BOTTOM BAR'S WORDS: Rules · Conditions · Info · Spots · More. Only the words changed: the tab keys
 * (`map`, `conditions`, `runs`, `spots`, `more`) are in saved links (`?browse=runs`), test ids and the icon table, so they are pinned
 * here as they were. The words are the water card's own (`WATER_VIEW_LABEL`): the bar, a water's ‹ and the card's strip agree.
 */
import { describe, expect, it } from "vitest";
import { BROWSE_TABS } from "./tabs";
import { WATER_VIEW_LABEL } from "./waterViews";

describe("the bottom bar", () => {
  it("prints Rules · Conditions · Facts · Spots · More, under the keys it always had", () => {
    expect(BROWSE_TABS.map((t) => [t.k, t.t])).toEqual([
      ["map", "Rules"], ["conditions", "Conditions"], ["runs", "Facts"], ["spots", "Spots"], ["more", "More"],
    ]);
  });

  it("names the same place with the same word as the card's strip (Rules, Conditions, Facts)", () => {
    const word = (k: string) => BROWSE_TABS.find((t) => t.k === k)!.t;
    expect([word("map"), word("conditions"), word("runs")]).toEqual([WATER_VIEW_LABEL.regs, WATER_VIEW_LABEL.conditions, WATER_VIEW_LABEL.info]);
  });
});
