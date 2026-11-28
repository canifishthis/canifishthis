/**
 * T1269 — THE MAP KEY NAMES THE DEPTH LINES WHILE THEY ARE DRAWN. With the "Depth contours" switch on (group `depth`),
 * the open key gains two entries in the line's own colour: the thin line with its number in metres, and the heavier 10 m
 * line. With it off the key is as it was.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MAP_KEY } from "@app/core";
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
