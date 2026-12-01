/**
 * (T1342, owner 2026-12-01 "A: Grey, still opens") On a water no gauge fits, the strip draws Conditions grey and a screen reader
 * says "Conditions, no gauge data"; a tap still opens it (never aria-disabled). Unknown (still loading) and a fitting gauge: as before.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ConditionsFit } from "@app/core";
import { FaceBar } from "./Faces";
import { WaterViewsContext, type WaterViews } from "./ViewSwipe";
import { DARK, LIGHT, type Palette } from "./theme";
import { FACE } from "./type";

afterEach(cleanup);

function mount(conditionsFit: ConditionsFit | undefined, onView = vi.fn(), palette: Palette = LIGHT) {
  const ctx: WaterViews = { views: ["regs", "conditions", "map"], conditionsFit, on: "regs", onView, onBack: () => {}, backLabel: "Map",
                            close: () => {}, closeLabel: "Close", swipe: null, bodySwipe: null };
  render(<WaterViewsContext.Provider value={ctx}><FaceBar palette={palette} face="regulations" onFace={() => {}} /></WaterViewsContext.Provider>);
  const tab = screen.getByTestId("water-view-conditions");
  const style = getComputedStyle(tab.querySelector("div,span") as Element);
  return { tab, onView, colour: style.color, face: style.fontFamily };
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

  it("none draws exactly the chosen token (tabNone) in each theme; the others keep sub", () => {
    const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; };
    for (const p of [LIGHT, DARK]) {
      expect(mount("none", undefined, p).colour).toBe(rgb(p.tabNone)); cleanup();
      expect(mount("fits", undefined, p).colour).toBe(rgb(p.sub)); cleanup();
    }
    // and it is text: 4.5:1 on the card in both themes, and set back from sub (a different colour)
    const lum = (h: string) => { const f = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); const n = parseInt(h.slice(1), 16);
                                 return 0.2126 * f((n >> 16) / 255) + 0.7152 * f(((n >> 8) & 255) / 255) + 0.0722 * f((n & 255) / 255); };
    const ratio = (a: string, b: string) => { const hi = Math.max(lum(a), lum(b)), lo = Math.min(lum(a), lum(b)); return (hi + 0.05) / (lo + 0.05); };
    for (const p of [LIGHT, DARK]) expect([ratio(p.tabNone, p.card) >= 4.5, p.tabNone !== p.sub]).toEqual([true, true]);
  });

  it("none is drawn in the regular weight (FACE.text); fits, unknown and absent keep the bold tab face", () => {
    const face = (f: ConditionsFit | undefined) => { const r = mount(f).face; cleanup(); return r; };
    expect([face("none").includes(FACE.text), face("fits").includes(FACE.textBold), face("unknown").includes(FACE.textBold),
            face(undefined).includes(FACE.textBold)]).toEqual([true, true, true, true]);
  });

  it("unknown and fits keep the plain name", () => {
    expect([mount("unknown").tab.getAttribute("aria-label")]).toEqual(["Conditions"]);
    cleanup();
    expect([mount("fits").tab.getAttribute("aria-label")]).toEqual(["Conditions"]);
  });
});
