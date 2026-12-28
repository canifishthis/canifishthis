/** The Map key while the depths are drawn (group `depth`): the 13 colours with their numbers, in the reader's unit. */
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createUnitsSetting, UnitsRoot } from "@app/ui";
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
  render(<UnitsRoot setting={createUnitsSetting({ read: () => saved, write: () => {} })}>
    <MapLegend col={col(depth)} conditions={false} palette={LIGHT} theme="light" mapDay={null} />
  </UnitsRoot>);
  fireEvent.click(screen.getByTestId("map-key-chip"));
};

describe("(T1856) the key has only what the map draws", () => {
  it("no row for a depth line: the map draws the depth colours and the numbers, and no lines", () => {
    open(true);
    expect(screen.getByTestId("legend-depth-lines").textContent).toBe(screen.getByTestId("legend-depth-bands").textContent);
    cleanup();
    open(false);
    expect(screen.queryByTestId("legend-depth-lines")).toBeNull();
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
