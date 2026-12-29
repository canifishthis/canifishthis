/**
 * (T1607 item 6, owner 2026-12-16) THE WATER PAGE'S HEADER GROUND: the tint on EVERY tab below the desktop class (the phone app and the mobile
 * web draw one look), a plain header on a desktop, on every tab.
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LayoutWidthContext } from "@app/ui";
import { Text } from "react-native";
import { WaterFrame, WaterTitle } from "./WaterFrame";
import { OtherNamesContext } from "./otherNamesContext";
import { WaterWhereContext } from "./waterWhere";
import type { Face } from "./Faces";
import { LIGHT } from "./theme";

afterEach(cleanup);
const FACES: Face[] = ["regulations", "conditions", "info"];
const ground = (width: number, face: Face) => {
  render(<LayoutWidthContext.Provider value={width}>
    <WaterFrame palette={LIGHT} face={face}><Text>body</Text></WaterFrame></LayoutWidthContext.Provider>);
  const bg = getComputedStyle(screen.getByTestId("water-frame-header")).backgroundColor;
  cleanup();
  return bg;
};
/** the colour as the DOM reads the palette's hex */
const dom = (hex: string) => { const e = document.createElement("div"); e.style.backgroundColor = hex; return e.style.backgroundColor; };

describe("the water header's ground (T1607)", () => {
  it("is the tint on every tab on a phone and a tablet", () => {
    for (const w of [390, 1024]) for (const f of FACES) expect(ground(w, f), `${w} ${f}`).toBe(dom(LIGHT.tint));
  });
  it("is plain (no ground of its own) on a desktop, on every tab", () => {
    for (const f of FACES) expect(ground(1440, f), f).not.toBe(dom(LIGHT.tint));
  });
});

describe("(T2144, owner 2026-12-29, ui-late-top B) the name beside Back", () => {
  const page = (width: number, name: string | null, where: string | null = null, back: (() => void) | undefined = () => {}) => render(
    <LayoutWidthContext.Provider value={width}><WaterWhereContext.Provider value={where}>
      <OtherNamesContext.Provider value={name === "Wahleach Lake" ? [{ name: "Jones Lake", sources: ["regulation"], chart: null, survey: null }] : []}>
        <WaterFrame palette={LIGHT} face="regulations" onBack={back} backLabel="Rules" name={name} title={<WaterTitle name={name} palette={LIGHT} />}><Text>body</Text></WaterFrame>
      </OtherNamesContext.Provider></WaterWhereContext.Provider></LayoutWidthContext.Provider>);
  const row = () => screen.getByTestId("water-back").parentElement!;
  it("a phone and a tablet: the one heading is in the back row, back is an arrow that is still named", () => {
    for (const w of [390, 1024]) {
      page(w, "Vedder River");
      expect([screen.getAllByRole("heading").map((h) => h.textContent), row().textContent, screen.getByTestId("water-back").getAttribute("aria-label")])
        .toEqual([["Vedder River"], "Vedder River", "Back to Rules"]);
      cleanup();
    }
  });
  it("a desktop: back's word, and the name in its own row", () => {
    page(1440, "Vedder River");
    expect([screen.getAllByRole("heading").map((h) => h.textContent), row().textContent]).toEqual([["Vedder River"], "Rules"]);
  });
  it("the other names' press stands beside it, and the line that tells a shared name apart under the views", () => {
    page(390, "Wahleach Lake", "Fraser Valley · near Hope");
    expect([row().contains(screen.getByTestId("other-names-open")), screen.getByTestId("water-under-name").textContent]).toEqual([true, "Fraser Valley · near Hope"]);
  });
  it("still loading: the row stands, with no heading; nothing under the views", () => {
    page(390, null);
    expect([screen.queryByRole("heading"), !!screen.getByTestId("water-title"), screen.queryByTestId("water-under-name")]).toEqual([null, true, null]);
  });
  it("a name two lines cut is shown whole by a press, and cut again by the next; one that fits has no press", () => {
    // jsdom lays nothing out: the row is told its width as the browser would
    const width = (px: number) => { const e = screen.getByTestId("water-title") as unknown as { __reactLayoutHandler?: (e: unknown) => void };
      act(() => e.__reactLayoutHandler!({ nativeEvent: { layout: { x: 0, y: 0, width: px, height: 32 } }, timeStamp: 0 })); };
    const long = "East Branch of the Little Qualicum River", cut = () => getComputedStyle(screen.getByRole("heading")).textOverflow === "ellipsis";
    page(390, long); width(130);
    const seen = [cut()];
    for (let i = 0; i < 2; i++) { fireEvent.click(screen.getByRole("heading")); seen.push(cut()); }
    cleanup();
    const fits = (name: string, px: number) => { page(390, name); width(px); fireEvent.click(screen.getByRole("heading")); const c = cut(); cleanup(); return c; };
    // a long name takes the second line before anything is cut
    expect([seen, fits("Vedder River", 250), fits(long, 250)]).toEqual([[true, false, true], true, true]);
  });
});
