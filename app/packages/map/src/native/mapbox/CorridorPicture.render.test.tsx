/** (T1411, W46) THE SAVE WINDOW'S LIVE PICTURE says so for EVERY map loading error: a bad token or a rejected style (type
 *  "style") must not leave a silent grey box. The Mapbox view is a stub that hands its props to the test. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { createElement } from "react";

let props: { onMapLoadingError?: (e?: { error: string; type?: string }) => void; onMapIdle?: () => void;
             onDidFinishRenderingFrameFully?: () => void; surfaceView?: boolean } = {};
let camera: { centerCoordinate?: number[] } = {};
const os = vi.hoisted(() => ({ OS: "android" }));
vi.mock("react-native", () => ({ Platform: { select: <T,>(o: { ios?: T; android?: T; default?: T }) => (os.OS === "ios" ? o.ios : o.android) ?? o.default } }));
vi.mock("@rnmapbox/maps", () => ({
  MapView: (p: typeof props & { children?: unknown }) => { props = p; return p.children ?? null; },
  Camera: (p: typeof camera) => { camera = p; return null; },
}));
import { CorridorPicture } from "./CorridorPicture";

afterEach(cleanup);

describe("(T1411, pick A) CorridorPicture draws only the tiles its detail saves", () => {
  it("the phone's satellite tileset by its tiles' address, cut at the detail's last tile zoom", async () => {
    const { pictureStyle } = await import("./CorridorPicture");
    expect(JSON.parse(pictureStyle(13)).sources.imagery).toEqual({ type: "raster", tileSize: 256, maxzoom: 13,
      tiles: ["mapbox://tiles/mapbox.satellite/{z}/{x}/{y}.webp"] });
  });
});

describe("(T1411) CorridorPicture reports every loading error", () => {
  for (const type of ["style", "source", "tile", "sprite", "glyphs", undefined]) {
    it(`calls onFailed for an error of type ${String(type)}`, () => {
      const onFailed = vi.fn();
      render(<CorridorPicture at={[-123, 49.7]} zoom={14} tileMax={13} onFailed={onFailed} />);
      props.onMapLoadingError?.({ error: "x", type });
      expect(onFailed).toHaveBeenCalledTimes(1);
    });
  }
  it("calls onFailed when the error has no payload", () => {
    const onFailed = vi.fn();
    render(<CorridorPicture at={[-123, 49.7]} zoom={14} tileMax={13} onFailed={onFailed} />);
    props.onMapLoadingError?.();
    expect(onFailed).toHaveBeenCalledTimes(1);
  });
});

describe("(T1531 review) when a picture counts as drawn", () => {
  it("Android: only the map's idle (it sends the full-frame event for every frame)", () => {
    os.OS = "android";
    const onDrawn = vi.fn(), onIdle = vi.fn();
    render(<CorridorPicture at={[-123, 49.7]} zoom={16} tileMax={13} onFailed={() => {}} onDrawn={onDrawn} onIdle={onIdle} />);
    expect(props.onDidFinishRenderingFrameFully).toBeUndefined();
    props.onMapIdle?.();
    expect([onDrawn.mock.calls.length, onIdle.mock.calls.length]).toEqual([1, 1]);
  });
  it("iOS: a full frame too", () => {
    os.OS = "ios";
    const onDrawn = vi.fn();
    render(<CorridorPicture at={[-123, 49.7]} zoom={16} tileMax={13} onFailed={() => {}} onDrawn={onDrawn} />);
    props.onDidFinishRenderingFrameFully?.();
    expect(onDrawn).toHaveBeenCalledTimes(1);
    os.OS = "android";
  });
  it("Android draws it in a TextureView, which the window's scroll clips (a GLSurfaceView drew over the map)", () => {
    render(<CorridorPicture at={[-123, 49.7]} zoom={16} tileMax={13} onFailed={() => {}} />);
    expect(props.surfaceView).toBe(false);
  });
  it("the camera's centre is the same array across renders of the same spot (a new one sets the camera again)", () => {
    const el = (at: [number, number]) => createElement(CorridorPicture, { at, zoom: 16, tileMax: 13, onFailed: () => {} });
    const r = render(el([-123, 49.7]));
    const first = camera.centerCoordinate;
    r.rerender(el([-123, 49.7]));
    expect(camera.centerCoordinate).toBe(first);
  });
});
