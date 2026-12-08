/**
 * (T1378, owner 2026-12-03 pick A) The layer switch on every map: the spot location picker (add page and parking) draws the
 * app's one ground and has the rail's Layers button, its own sheet holds Map and Satellite (no Corridors row), and it is the map in
 * front while it is open. Outside a Shell (no ground given) it keeps the drawn ground and shows no button.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { groundOnly, layersVM, LAYER_DEFAULTS } from "@app/core";
import { LIGHT } from "../theme";

const mapProps: { last: Record<string, unknown> | null } = { last: null };
vi.mock("@app/map", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  Map: (p: Record<string, unknown>) => { mapProps.last = p; return null; },
}));

const { MapGroundProvider } = await import("./MapGround");
const { ParkingPick } = await import("../spot/ParkingPick");

afterEach(cleanup);

const vm = groundOnly(layersVM("info", LAYER_DEFAULTS, { carries: { stocked: false }, online: true, corridors: false }));
const ground = (over: Record<string, unknown> = {}) => ({
  basemap: "satellite" as const, onImageryError: vi.fn(), corridors: null, vm, choose: vi.fn(), open: vi.fn(), noteCamera: vi.fn(), pick: vi.fn(), ...over });
const PROPS = { palette: LIGHT, tiles: { atlas: "a", basemap: "b" } as never, theme: "light", camera: { lon: -122, lat: 49, zoom: 8 } as never,
                point: null, onPoint: () => {}, onUse: () => {}, onCancel: () => {} };

describe("the spot location picker's ground (T1378)", () => {
  it("draws the app's ground, offers the Layers button, and is the map in front while open", () => {
    const g = ground();
    const { unmount } = render(<MapGroundProvider value={g}><ParkingPick {...PROPS} /></MapGroundProvider>);
    expect(mapProps.last!.basemap).toBe("satellite");
    expect(mapProps.last!.onImageryError).toBe(g.onImageryError);
    expect(g.pick).toHaveBeenLastCalledWith(true);
    expect(screen.getByRole("button", { name: "Choose layers" })).toBeTruthy();
    unmount();
    expect(g.pick).toHaveBeenLastCalledWith(false);
  });

  it("its Layers button opens a sheet with Map and Satellite only, and a press chooses through the app's one choice", () => {
    const g = ground();
    render(<MapGroundProvider value={g}><ParkingPick {...PROPS} /></MapGroundProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Choose layers" }));
    expect([screen.queryByText("Corridors"), screen.queryByText("Spots"), screen.queryByText("Fish obstacles")]).toEqual([null, null, null]);
    fireEvent.click(screen.getByText("Satellite"));
    expect(g.choose).toHaveBeenCalledWith("ground.satellite");
  });

  it("the picker's own camera, at rest, is told to the corridors' scene (saved satellite on screen, offline)", () => {
    const g = ground();
    render(<MapGroundProvider value={g}><ParkingPick {...PROPS} /></MapGroundProvider>);
    (mapProps.last!.onMoved as (a: unknown) => void)({ lon: 1, lat: 2, zoom: 12 });
    expect(g.noteCamera).toHaveBeenCalledWith({ lon: 1, lat: 2, zoom: 12 });
  });

  it("with no ground given (no Shell) it draws its own ground and shows no button", () => {
    render(<ParkingPick {...PROPS} />);
    expect(mapProps.last!.basemap).toBeUndefined();
    expect(screen.queryByRole("button", { name: "Choose layers" })).toBeNull();
  });
});

describe("the small maps' Layers button (T1378, owner: a button, much smaller than the normal map's)", () => {
  it("is 28 px drawn, still reaches 44 px, opens the Shell's sheet, and is absent without a Shell", async () => {
    const { MapLayersMini, MINI_LAYERS_SIZE } = await import("./MapLayersMini");
    const g = ground();
    const { unmount } = render(<MapGroundProvider value={g}><MapLayersMini palette={LIGHT} /></MapGroundProvider>);
    const b = screen.getByRole("button", { name: "Choose layers" });
    expect(MINI_LAYERS_SIZE).toBeLessThan(44);
    expect(b.getAttribute("data-hitslop")).toBe(`${MINI_LAYERS_SIZE} ${MINI_LAYERS_SIZE} 8 8 8 8`);
    fireEvent.click(b);
    expect(g.open).toHaveBeenCalledTimes(1);
    unmount();
    render(<MapLayersMini palette={LIGHT} />);
    expect(screen.queryByRole("button", { name: "Choose layers" })).toBeNull();
  });
});
