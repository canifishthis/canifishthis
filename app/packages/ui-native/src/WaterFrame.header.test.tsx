/**
 * (T1607 item 6, owner 2026-12-16) THE WATER PAGE'S HEADER GROUND: the tint on EVERY tab below the desktop class (the phone app and the mobile
 * web draw one look), a plain header on a desktop, on every tab.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { LayoutWidthContext } from "@app/ui";
import { Text } from "react-native";
import { WaterFrame } from "./WaterFrame";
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
