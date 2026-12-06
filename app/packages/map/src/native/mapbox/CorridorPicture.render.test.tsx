/** (T1411, W46) THE SAVE WINDOW'S LIVE PICTURE says so for EVERY map loading error: a bad token or a rejected style (type
 *  "style") must not leave a silent grey box. The Mapbox view is a stub that hands its props to the test. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

let props: { onMapLoadingError?: (e?: { error: string; type?: string }) => void } = {};
vi.mock("@rnmapbox/maps", () => ({
  MapView: (p: typeof props) => { props = p; return null; },
  Camera: () => null,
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
