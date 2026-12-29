/**
 * (T2122) A MAP WITH NO ROOM IS NOT FRAMED YET. In a window exactly 640 px high a water's map is 16 px high while its page opens: with 8 px
 * kept clear at each edge nothing is left, MapLibre's `cameraForBounds` made a centre of NaN and threw, and the page said that it could not
 * be drawn. The fit waits for the map's size, and the resize sends it.
 */
import { afterEach, expect, it } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import type { MapProps } from "../map-props";
import type { WebMapRefs } from "./refs";
import { useFit } from "./useFit";

afterEach(cleanup);

it("waits while the map's edges meet, whatever its height, and frames the water once the map has its size", () => {
  for (const opening of [0, 15, 16]) {
    const box = { clientWidth: 320, clientHeight: opening }, sent: number[] = [];
    const map = { getContainer: () => box, getCanvas: () => ({ style: { width: `${box.clientWidth}px`, height: `${box.clientHeight}px` } }),
                  getPadding: () => ({ left: 0 }), resize: () => {}, on: () => {}, off: () => {} };
    // MapLibre's own room: the map less the padding on both sides; 0 is the place that is not a number
    const renderer = { fitBounds: (_b: unknown, o: { padding: number }) => { sent.push(box.clientHeight - 2 * o.padding); } };
    const refs = { map: { current: map }, renderer: { current: renderer }, refit: { current: null as (() => void) | null } };
    const fit = { key: "fraser", bbox: [-122, 49, -121, 50] } as unknown as MapProps["fit"];
    renderHook(() => useFit(refs as unknown as WebMapRefs, fit, undefined));
    const before = [...sent];
    box.clientHeight = 189;
    refs.refit.current?.();
    expect([opening, before, sent]).toEqual([opening, [], [143]]);
  }
});
