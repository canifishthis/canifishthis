/** (T2211) The Key of the map beside a river's Conditions on a computer, the private land sample, and Escape. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Dimensions } from "react-native";
import { privateLandKeyColours } from "@app/map/colours";
import { LayoutWidthContext, WindowWidthContext } from "@app/ui";
import { LIGHT } from "../theme";
import { PaneKey } from "./PaneKey";
import { PrivateLandKeyGroup } from "./PrivateLandKey";

beforeEach(() => { vi.spyOn(Dimensions, "get").mockReturnValue({ width: 1280, height: 800, scale: 1, fontScale: 1 }); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const draw = (o: { clarity?: boolean; gauges?: boolean } = {}) => render(
  <WindowWidthContext.Provider value={1280}><LayoutWidthContext.Provider value={700}>
    <PaneKey palette={LIGHT} theme="light" clarity={o.clarity ?? true} gauges={o.gauges ?? true} />
  </LayoutWidthContext.Provider></WindowWidthContext.Provider>);

it("the colours and the same Key button; open, the Conditions key with the drops, and Escape shuts it", () => {
  draw();
  expect(screen.getByTestId("map-key-row").textContent).toBe("LowNormalHighNo estimateKey");
  fireEvent.click(screen.getByTestId("map-key-chip"));
  const rows = screen.getAllByTestId("legend-entry").map((e) => e.textContent);
  for (const w of ["Gauge on this river", "No estimate", "Gauge", "Clear", "Stained", "Dirty", "Not fishable", "No entry or no fishing"]) expect(rows).toContain(w);
  fireEvent.keyDown(document.body, { key: "Escape" });
  expect(screen.queryByTestId("map-key-card")).toBeNull();
});
it("with no clarity and no gauges on the map neither is named", () => {
  draw({ clarity: false, gauges: false });
  fireEvent.click(screen.getByTestId("map-key-chip"));
  const rows = screen.getAllByTestId("legend-entry").map((e) => e.textContent);
  for (const w of ["Gauge", "Dirty", "How clear the water is: not known"]) expect(rows).not.toContain(w);
});
it("private land's sample is the map's: a pale tint with thin lot lines", () => {
  const c = privateLandKeyColours("light");
  render(<PrivateLandKeyGroup palette={LIGHT} theme="light" far={false} />);
  const row = screen.getByTestId("legend-private-land"), fill = row.querySelector("rect")!, lots = row.querySelector("path")!;
  expect([fill.getAttribute("fill"), fill.getAttribute("fill-opacity"), lots.getAttribute("stroke"), lots.getAttribute("stroke-width"), lots.getAttribute("stroke-opacity")])
    .toEqual([c.colour, String(c.opacity), c.colour, String(c.line.width), String(c.line.opacity)]);
});
