/**
 * (T2102, owner 2026-12-28 "Only the tour") Tour card 4 shows the map's three colours with words, two of them "Open", in the
 * colours the map draws now; none while the map shows other colours; under 360 px the Key button's bars stand beside "Tap Key".
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, renderHook, screen } from "@testing-library/react";
import { useCoachRegistry } from "./CoachMarks";
import { guideColours } from "./shell/GuideColours";
import { DARK, LIGHT, onSatellite, type Palette } from "./theme";
import { GUIDE_STEPS, GuideCard, type Guide } from "./Walkthrough";

afterEach(cleanup);
const col = (o: { salmon?: boolean; drawn?: string; sat?: boolean } = {}) => ({
  regsLayer: o.salmon ? "salmon" : "standard", layers: { water: { drawn: o.drawn ?? "regulations" } }, mm: { waterOnImagery: !!o.sat } }) as never;
function card(at: string, c: ReturnType<typeof guideColours>, palette: Palette = LIGHT) {
  const reg = renderHook(() => useCoachRegistry()).result.current;
  const g: Guide = { open: true, pending: true, at: GUIDE_STEPS.findIndex((s) => s.key === at), reopen() {}, finish() {}, next() {}, back() {} };
  render(<GuideCard guide={g} palette={palette} registry={reg} top={60} bottom={64} colours={c} />);
}
const rgb = (hex: string) => { const e = document.createElement("i"); e.style.backgroundColor = hex; return e.style.backgroundColor; };
const lines = () => ["closed", "own", "base"].map((s) => {
  const r = screen.queryByTestId(`guide-colour-${s}`);
  return r && [r.textContent, (r.querySelector("[data-testid^=swatch-]") as HTMLElement).style.backgroundColor];
});
const want = (p: Palette) => [["Closed", rgb(p.waterStatus.closed)], ["Open: its own rules", rgb(p.waterStatus.own)],
                              ["Open: region rules only", rgb(p.waterStatus.base)]];

describe("(T2102) the tour's colours card", () => {
  it("shows the three colours as the map draws them: light, dark, over satellite", () => {
    card("modes", guideColours(col(), LIGHT, "light", 390));
    expect(lines()).toEqual(want(LIGHT));
    expect(screen.queryByTestId("swatch-striped")).not.toBeNull();       // closed is striped, as on the map and in the key
    cleanup();
    card("modes", guideColours(col(), DARK, "dark", 390), DARK);
    expect(lines()).toEqual(want(DARK));
    cleanup();
    card("modes", guideColours(col({ sat: true }), LIGHT, "light", 390));
    expect(lines()).toEqual(want(onSatellite(LIGHT, "light")));
  });

  it("says no colour the map does not show (Salmon, Stocked, Depth), and shows none on another card", () => {
    for (const c of [col({ salmon: true }), col({ drawn: "stocked" }), col({ drawn: "depth" })]) {
      const g = guideColours(c, LIGHT, "light", 390);
      card("modes", g);
      expect([screen.queryByTestId("guide-colours"), g.said]).toEqual([null, ""]);
      expect(screen.getByTestId("guide-body").textContent).toContain("Tap Key");
      cleanup();
    }
    card("days", guideColours(col(), LIGHT, "light", 390));
    expect(screen.queryByTestId("guide-colours")).toBeNull();
  });

  it("the Key button's bars stand beside the words only where the button has no word (under 360), and the lines are said aloud", () => {
    expect([320, 359, 360, 390].map((w) => guideColours(col(), LIGHT, "light", w).bars !== null)).toEqual([true, true, false, false]);
    expect(guideColours(col(), LIGHT, "light", 390).said).toBe("Closed. Open: its own rules. Open: region rules only.");
  });

  it("the card is never taller than its room: its words scroll, and Skip, Back and Next stay outside the scroll, on every card", () => {
    const h = document.documentElement;
    Object.defineProperty(h, "clientWidth", { configurable: true, value: 320 });
    Object.defineProperty(h, "clientHeight", { configurable: true, value: 568 });
    window.dispatchEvent(new Event("resize"));
    try {
      for (const { key } of GUIDE_STEPS) {
        card(key, guideColours(col(), LIGHT, "light", 320));
        const scroll = screen.getByTestId("guide-scroll");
        const inside = (id: string) => { const e = screen.queryByTestId(id); return e && scroll.contains(e); };
        expect([key, screen.getByTestId(`guide-step-${key}`).style.maxHeight, getComputedStyle(scroll).overflowY]).toEqual([key, `${568 - 60 - 64}px`, "auto"]);
        expect([inside("guide-body"), inside("guide-colours"), inside("guide-skip"), inside("guide-back"), inside("guide-primary")])
          .toEqual([true, key === "modes" ? true : null, key === "done" ? null : false, key === "search" ? null : false, false]);
        cleanup();
      }
    } finally {
      delete (h as { clientWidth?: number }).clientWidth; delete (h as { clientHeight?: number }).clientHeight;
      window.dispatchEvent(new Event("resize"));
    }
  });
});
