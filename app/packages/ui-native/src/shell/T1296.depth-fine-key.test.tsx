/**
 * (T1296, owner 2026-11-30: "B: whole ramp") THE INFO MAP'S DEPTH KEY WITH A VERY SHALLOW LAKE ON SCREEN: under the 13 steps, the
 * line that says on that lake the colours mean other depths, and that lake's own 7 steps (0.5 m each, the ramp's first 7 colours).
 * With no such lake on screen the key is as before.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createDepthUnitSetting, DepthUnitRoot, LayoutWidthContext } from "@app/ui";
import { InfoFoot } from "./InfoFoot";
import { LIGHT } from "../theme";

afterEach(cleanup);

const info = (fine: boolean) => ({
  runsOffered: true, infoDepth: true, chooseInfo: () => {}, mm: { onConditions: false },
  depthSegment: { has: true, file: "ready", sheets: 0, fine }, layers: { effective: { water: "regulations", groups: {} } }, onChooseLayer: () => {},
  runs: { species: [], chosen: [], facts: null, loading: false, problem: null, pentad: 0, today: 0, year: 2026, playing: false,
          toggle: () => {}, only: () => {}, all: () => {}, setPentad: () => {}, setPlaying: () => {} },
}) as never;
// (T1401) the key is the card the one Key chip opens
const show = (fine: boolean, saved: string | null = null) => {
  const r = render(<LayoutWidthContext.Provider value={390}>
    <DepthUnitRoot setting={createDepthUnitSetting({ read: () => saved, write: () => {} })}><InfoFoot col={info(fine)} palette={LIGHT} theme="light" /></DepthUnitRoot>
  </LayoutWidthContext.Provider>);
  fireEvent.click(screen.getByTestId("map-key-chip"));
  return r;
};
const rgb = (h: string) => `rgb(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(", ")})`;

describe("(T1296) the Depth key with a very shallow lake on the map", () => {
  it("says so in plain words, whole, and shows that lake's 7 steps in metres on the ramp's first 7 colours", () => {
    show(true);
    expect(screen.getByTestId("legend-depth-fine-note").textContent).toBe(
      "A very shallow lake is on this map. Its deepest depth line is 3 m or less. On that lake, the colours mean these depths:");
    expect(screen.getByTestId("legend-depth-fine-m").textContent).toBe("00.511.522.53+m");
    expect(screen.queryByTestId("legend-depth-fine-ft")).toBeNull();
    const swatches = screen.getAllByTestId("legend-depth-fine-swatch").map((e) => getComputedStyle(e).backgroundColor);
    expect(swatches).toEqual(LIGHT.depthBands.slice(0, 7).map(rgb));
    // the 13 steps stay above it, for every other lake on the map
    expect(screen.getAllByTestId("legend-depth-band")).toHaveLength(13);
    expect(screen.getByTestId("legend-depth-fine").getAttribute("aria-label")).toBe(
      "A very shallow lake is on this map. Its deepest depth line is 3 m or less. On that lake, the colours mean these depths: " +
      "0 to 0.5 metres; 0.5 to 1 metres; 1 to 1.5 metres; 1.5 to 2 metres; 2 to 2.5 metres; 2.5 to 3 metres; deeper than 3 metres.");
  });

  it("(T1397) with feet chosen: the note, the numbers and the words aloud are all feet", () => {
    show(true, "feet");
    expect(screen.getByTestId("legend-depth-fine-note").textContent).toBe(
      "A very shallow lake is on this map. Its deepest depth line is 10 ft or less. On that lake, the colours mean these depths:");
    expect(screen.getByTestId("legend-depth-fine-ft").textContent).toBe("023578" + "10+ft");
    expect(screen.queryByTestId("legend-depth-fine-m")).toBeNull();
  });

  it("no such lake on the map: the key is as before, no line, no second strip", () => {
    show(false);
    expect([screen.queryByTestId("legend-depth-fine-note"), screen.queryByTestId("legend-depth-fine")]).toEqual([null, null]);
    expect(screen.getAllByTestId("legend-depth-band")).toHaveLength(13);
  });
});
