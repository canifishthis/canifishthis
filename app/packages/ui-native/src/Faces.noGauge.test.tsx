/**
 * (T1342, owner 2026-12-01 "A: Grey, still opens") On a water no gauge fits, the strip draws Conditions grey and a screen reader
 * says "Conditions, no gauge data"; a tap still opens it (never aria-disabled). Unknown (still loading) and a fitting gauge: as before.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ConditionsFit } from "@app/core";
import { FaceBar } from "./Faces";
import { WaterViewsContext, type WaterViews } from "./ViewSwipe";
import { LIGHT } from "./theme";

afterEach(cleanup);

function mount(conditionsFit: ConditionsFit | undefined, onView = vi.fn()) {
  const ctx: WaterViews = { views: ["regs", "conditions", "map"], conditionsFit, on: "regs", onView, onBack: () => {}, backLabel: "Map",
                            close: () => {}, closeLabel: "Close", swipe: null, bodySwipe: null };
  render(<WaterViewsContext.Provider value={ctx}><FaceBar palette={LIGHT} face="regulations" onFace={() => {}} /></WaterViewsContext.Provider>);
  const tab = screen.getByTestId("water-view-conditions");
  return { tab, onView, colour: getComputedStyle(tab.querySelector("div,span") as Element).color };
}

describe("(T1342) the Conditions tab with no gauge", () => {
  it("none: named 'Conditions, no gauge data', drawn faint, not aria-disabled, and it still opens", () => {
    const { tab, onView } = mount("none");
    fireEvent.click(tab);
    expect([tab.getAttribute("aria-label"), tab.getAttribute("aria-disabled"), onView.mock.calls]).toEqual(
      ["Conditions, no gauge data", null, [["conditions"]]]);
  });

  it("none draws a different colour from fits; unknown and absent draw as fits does", () => {
    const none = mount("none").colour; cleanup();
    const fits = mount("fits").colour; cleanup();
    const unknown = mount("unknown").colour; cleanup();
    const absent = mount(undefined).colour;
    expect([none !== fits, unknown, absent]).toEqual([true, fits, fits]);
  });

  it("unknown and fits keep the plain name", () => {
    expect([mount("unknown").tab.getAttribute("aria-label")]).toEqual(["Conditions"]);
    cleanup();
    expect([mount("fits").tab.getAttribute("aria-label")]).toEqual(["Conditions"]);
  });
});
