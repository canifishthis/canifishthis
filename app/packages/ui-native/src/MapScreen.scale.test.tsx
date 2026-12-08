/**
 * (T1462) THE SCALE STANDS UNDER THE MAP'S TOP-LEFT CORNER, whatever it holds: the screen measures its corner (`map-corner`) and tells
 * the map (`cornerHeight`); the map's scale takes `scaleAt(insetTop, cornerHeight)`. With the day chip (Map tab), with a corner that
 * wrapped to two rows (a picked day, 320 wide, large text), and with no chip at all (Conditions, Runs, search), where the scale takes
 * the chip's place. The renderer is not under test (as in MapScreen.test.tsx).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
const mapProps: { last: Record<string, unknown> | null } = vi.hoisted(() => ({ last: null }));
// react-native-web reads a view's layout from a ResizeObserver and offsetHeight; jsdom has neither
const H = vi.hoisted(() => ({ corner: 0 }));
vi.hoisted(() => {
  (window as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    constructor(private cb: (e: { target: Element }[]) => void) {}
    observe(el: Element) { queueMicrotask(() => this.cb([{ target: el }])); }
    unobserve() {} disconnect() {}
  };
});
vi.mock("@app/map", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  Map: (p: Record<string, unknown>) => { mapProps.last = p; return null; },
}));
import { cleanup, render, waitFor } from "@testing-library/react";
import { MAP_GEOMETRY, scaleAt } from "@app/map";
import { View } from "react-native";
import { MAP_CELL } from "./CornerStrip";
import { LIGHT } from "./theme";
const { MapScreen } = await import("./MapScreen");

Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
  configurable: true,
  get(this: HTMLElement) { return this.getAttribute("data-testid") === "map-corner" ? H.corner : 0; },
});
afterEach(cleanup);
const BASE = { at: { atlas: "a", basemap: "b" } as never, palette: LIGHT, theme: "light", view: "plain", camera: { lon: -122, lat: 49, zoom: 8 } as never, insetTop: 62 };

describe("<MapScreen> tells the map how tall its corner is, and the scale stands under it", () => {
  it("the chip's height is one number: CornerStrip's cell and its two 1 px edges are GEOMETRY.dayChip", () => {
    expect(MAP_CELL + 2).toBe(MAP_GEOMETRY.dayChip);
  });
  it("with the day chip: the scale is under the chip (corner's top + 44 + gap)", async () => {
    H.corner = MAP_GEOMETRY.dayChip;
    render(<MapScreen {...BASE} corner={<View style={{ height: 44 }} />} />);
    await waitFor(() => expect(mapProps.last!.cornerHeight).toBe(44));
    expect(scaleAt(62, mapProps.last!.cornerHeight as number).top).toBe(62 + MAP_GEOMETRY.cornerTop + 44 + MAP_GEOMETRY.cornerGap);
  });
  it("a corner that wrapped to two rows (a picked day, 320 wide, large text): the scale stands under both", async () => {
    H.corner = 44 + MAP_GEOMETRY.cornerGap + 44;
    render(<MapScreen {...BASE} corner={<View style={{ height: 96 }} />} />);
    await waitFor(() => expect(mapProps.last!.cornerHeight).toBe(96));
    expect(scaleAt(62, 96).top).toBe(62 + 8 + 96 + 8);
  });
  it("no chip (Conditions, Runs, while searching): the corner is empty and the scale takes the chip's place", async () => {
    H.corner = 0;
    render(<MapScreen {...BASE} />);
    await waitFor(() => expect(mapProps.last!.cornerHeight).toBe(0));
    expect(scaleAt(62, 0).top).toBe(62 + MAP_GEOMETRY.cornerTop);
  });
});
