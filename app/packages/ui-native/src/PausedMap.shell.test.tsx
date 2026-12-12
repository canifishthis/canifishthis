/** (T1386) THE PAUSED-MAP CARD: step 3 and step 2 words, whole. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { PixelRatio } from "react-native";
import { cleanup, render, screen } from "@testing-library/react";
import { PausedMap } from "./PausedMap";
import { LIGHT } from "./theme";

afterEach(cleanup);
const lines = () => ["map-paused-title", "map-paused-why", "map-paused-still"].map((id) => screen.getByTestId(id).textContent);
describe("(T1386) PausedMap", () => {
  it("step 3: the map is paused", () => {
    render(<PausedMap palette={LIGHT} step={3} />);
    expect(lines()).toEqual(["The map is paused.", "Maps cost us money when many people use them. We paused it to keep this app free.",
      "Rules, lists and water pages still work."]);
  });
  it("step 2: only the first line changes", () => {
    render(<PausedMap palette={LIGHT} step={2} />);
    expect(lines()).toEqual(["This app has no map for now.", "Maps cost us money when many people use them. We paused it to keep this app free.",
      "Rules, lists and water pages still work."]);
  });
  it("(T1537) compact, at the largest text: the title line alone, held inside its box (overflow hidden, scrolls before it cuts)", () => {
    vi.spyOn(PixelRatio, "getFontScale").mockReturnValue(2);
    for (const step of [3, 2] as const) {
      render(<PausedMap palette={LIGHT} step={step} compact />);
      expect(screen.getByTestId("map-paused-title").textContent).toBe(step === 3 ? "The map is paused." : "This app has no map for now.");
      expect(screen.queryByTestId("map-paused-why")).toBeNull();
      expect(screen.queryByTestId("map-paused-still")).toBeNull();
      const box = screen.getByTestId("map-paused");
      expect([box.style.overflowX, box.style.overflowY, box.style.minHeight, box.style.flex]).toEqual(["hidden", "hidden", "0px", "1 1 0%"]);
      cleanup();
    }
    vi.restoreAllMocks();
  });
});
