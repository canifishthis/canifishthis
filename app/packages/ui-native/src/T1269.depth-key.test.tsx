/**
 * T1269 — THE MAP KEY NAMES THE DEPTH LINES WHILE THEY ARE DRAWN. With the "Depth contours" switch on (group `depth`),
 * the open key gains two entries in the line's own colour: the thin line with its number in metres, and the heavier 10 m
 * line. With it off the key is as it was.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { depthLineWords } from "@app/core";
import { createDepthUnitSetting, DepthUnitRoot } from "@app/ui";
import { resolveTheme } from "@app/map";
import { MapLegend } from "./shell/MapLegend";
import { LIGHT } from "./theme";

afterEach(cleanup);

const col = (depth: boolean) => ({
  flowParam: "discharge", horizon: 0, mm: { onConditions: false }, cond: { marks: [] }, gearMarked: true, regsLayer: "standard",
  salmonOffered: true, statusOk: true, salmonFacts: null, setRegsLayer: () => {}, isolated: null, isolate: () => {},
  layers: { water: { drawn: "regulations" }, effective: { groups: { depth } } },
}) as never;
const open = (depth: boolean, saved: string | null = null) => {
  render(<DepthUnitRoot setting={createDepthUnitSetting({ read: () => saved, write: () => {} })}>
    <MapLegend col={col(depth)} conditions={false} palette={LIGHT} theme="light" mapDay={null} />
  </DepthUnitRoot>);
  fireEvent.click(screen.getByTestId("map-key-chip"));
};

describe("(T1269) the depth lines in the Map key", () => {
  it("the words are whole strings", () => {
    expect([depthLineWords("metres"), depthLineWords("feet")]).toEqual([
      { line: "Depth line, in metres", index: "Every 10 m" }, { line: "Depth line, in feet", index: "Every 33 ft" }]);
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
  it("(T1401) Depth units set to Feet: the rows say feet, whole", () => {
    open(true, "feet");
    expect(screen.getByTestId("legend-depth-line").textContent).toBe("Depth line, in feet");
    expect(screen.getByTestId("legend-depth-index").textContent).toBe("Every 33 ft");
  });
});

describe("(T1289, T1397) the depth colours in the Map key", () => {
  it("the 13 steps, pale to dark, in the theme's band colours, each step's shallow edge in metres (the default), said whole", () => {
    open(true);
    expect(screen.getAllByTestId("legend-depth-band")).toHaveLength(13);
    expect(LIGHT.depthBands).toEqual(Array.from({ length: 13 }, (_v, i) => resolveTheme("light")[`color.depth.${i}`]));
    expect(screen.getByTestId("legend-depth-band-m").textContent).toBe("02510152030456090120150200+m");
    expect(screen.queryByTestId("legend-depth-band-ft")).toBeNull();
    expect(screen.getByTestId("legend-depth-bands").getAttribute("aria-label")).toBe(
      "Depth colours, pale to dark: 0 to 2 metres; 2 to 5 metres; 5 to 10 metres; 10 to 15 metres; 15 to 20 metres; "
      + "20 to 30 metres; 30 to 45 metres; 45 to 60 metres; 60 to 90 metres; 90 to 120 metres; 120 to 150 metres; "
      + "150 to 200 metres; deeper than 200 metres. Hatched: not charted");
    expect(screen.getByTestId("legend-depth-uncharted").textContent).toBe("Not charted");
    cleanup();
    open(false);
    expect(screen.queryByTestId("legend-depth-bands")).toBeNull();
  });
  it("(T1397) with feet chosen, the one row of numbers is feet and no metres row is drawn", () => {
    open(true, "feet");
    expect(screen.getByTestId("legend-depth-band-ft").textContent).toBe("071633496698148197295394492656+ft");
    expect(screen.queryByTestId("legend-depth-band-m")).toBeNull();
    expect(screen.getByTestId("legend-depth-bands").getAttribute("aria-label")).toBe(
      "Depth colours, pale to dark: 0 to 7 feet; 7 to 16 feet; 16 to 33 feet; 33 to 49 feet; 49 to 66 feet; 66 to 98 feet; "
      + "98 to 148 feet; 148 to 197 feet; 197 to 295 feet; 295 to 394 feet; 394 to 492 feet; 492 to 656 feet; "
      + "deeper than 656 feet. Hatched: not charted");
  });
});
