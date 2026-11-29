/**
 * T1269 — THE MAP KEY NAMES THE DEPTH LINES WHILE THEY ARE DRAWN. With the "Depth contours" switch on (group `depth`),
 * the open key gains two entries in the line's own colour: the thin line with its number in metres, and the heavier 10 m
 * line. With it off the key is as it was.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MAP_KEY } from "@app/core";
import { resolveTheme } from "@app/map";
import { MapLegend } from "./shell/MapLegend";
import { LIGHT } from "./theme";

afterEach(cleanup);

const col = (depth: boolean) => ({
  flowParam: "discharge", horizon: 0, mm: { onConditions: false }, cond: { marks: [] }, gearMarked: true, regsLayer: "standard",
  salmonOffered: true, statusOk: true, salmonFacts: null, setRegsLayer: () => {}, isolated: null, isolate: () => {},
  layers: { water: { drawn: "regulations" }, effective: { groups: { depth } } },
}) as never;
const open = (depth: boolean) => {
  render(<MapLegend col={col(depth)} conditions={false} palette={LIGHT} theme="light" mapDay={null} />);
  fireEvent.click(screen.getByTestId("map-key-chip"));
};

describe("(T1269) the depth lines in the Map key", () => {
  it("the words are whole strings", () => {
    expect(MAP_KEY.depthLine).toEqual({ line: "Depth line, in metres", index: "Every 10 m" });
  });
  it("switch on: both entries are in the key, in the line's own colour; off: neither", () => {
    open(true);
    expect(screen.getByTestId("legend-depth-line").textContent).toBe("Depth line, in metres");
    expect(screen.getByTestId("legend-depth-index").textContent).toBe("Every 10 m");
    expect(LIGHT.contour).toMatch(/^#[0-9a-f]{6}$/i);
    cleanup();
    open(false);
    expect(screen.queryByTestId("legend-depth-lines")).toBeNull();
  });
});

describe("(T1289) the depth colours in the Map key", () => {
  it("the 13 steps, pale to dark, in the theme's band colours, each step's shallow edge in metres and in feet, said whole", () => {
    open(true);
    expect(screen.getAllByTestId("legend-depth-band")).toHaveLength(13);
    expect(LIGHT.depthBands).toEqual(Array.from({ length: 13 }, (_v, i) => resolveTheme("light")[`color.depth.${i}`]));
    expect(screen.getByTestId("legend-depth-band-m").textContent).toBe("02510152030456090120150200+m");
    expect(screen.getByTestId("legend-depth-band-ft").textContent).toBe("071633496698148197295394492656+ft");
    expect(screen.getByTestId("legend-depth-bands").getAttribute("aria-label")).toBe(
      "Depth colours, pale to dark: 0 to 2 m, 0 to 7 ft; 2 to 5 m, 7 to 16 ft; 5 to 10 m, 16 to 33 ft; 10 to 15 m, 33 to 49 ft; "
      + "15 to 20 m, 49 to 66 ft; 20 to 30 m, 66 to 98 ft; 30 to 45 m, 98 to 148 ft; 45 to 60 m, 148 to 197 ft; "
      + "60 to 90 m, 197 to 295 ft; 90 to 120 m, 295 to 394 ft; 120 to 150 m, 394 to 492 ft; 150 to 200 m, 492 to 656 ft; "
      + "deeper than 200 m, 656 ft. Hatched: not charted");
    expect(screen.getByTestId("legend-depth-uncharted").textContent).toBe("Not charted");
    cleanup();
    open(false);
    expect(screen.queryByTestId("legend-depth-bands")).toBeNull();
  });
});
