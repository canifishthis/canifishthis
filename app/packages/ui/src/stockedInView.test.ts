/**
 * (T2144) The Stocked map with no lake on the screen: said from the part of the map in view, and "Show the nearest" goes where a lake is drawn.
 * MUTATION: the far lake no longer has to be `counted`; the strip under the bar no longer taken off; nothing asked again after a pan.
 */
// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { nearestStocked, useStockedInView, type StockedMark } from "./stockedMap";

const mark = (item: string, lon: number, lat: number, counted = false) => ({ item, lon, lat, counted }) as unknown as StockedMark;
const NEAR = mark("near", -120.3, 50.1), OLD = mark("old", -121.8, 50), BIG = mark("big", -123, 50, true);
const COVER = { top: 0, bottom: 0, width: 390, height: 700 };

it("the nearest: close by any lake; so far off that only numbers are drawn, the nearest lake in a number", () => {
  const view = [-120.1, 49.9, -119.9, 50.1] as const;
  expect(nearestStocked([BIG, OLD, NEAR], view, 390)).toEqual([-120.3, 50, -120, 50.1]);
  expect(nearestStocked([BIG, OLD], view, 390)).toEqual([-123, 50, -120, 50]);
  expect(nearestStocked([OLD], view, 390)).toEqual([-121.8, 50, -120, 50]);
  expect(nearestStocked([], view, 390)).toBeNull();
});

it("none in view is asked at the start, after each pan and when the lakes arrive; a lake under the bar is not in view", () => {
  const at = (lon: number, lat: number) => ({ lon, lat, zoom: 10, bounds: [lon - 0.2, lat - 0.2, lon + 0.2, lat + 0.2] as const });
  const { result, rerender } = renderHook(({ marks, top }) => useStockedInView(marks, { lon: -120.3, lat: 50.1, zoom: 11 }, { ...COVER, top }),
    { initialProps: { marks: null as readonly StockedMark[] | null, top: 0 } });
  expect(result.current.none).toBe(false);          // not read yet: nothing said
  rerender({ marks: [NEAR], top: 0 });
  expect(result.current.none).toBe(false);
  act(() => result.current.note(at(-119, 50)));
  expect([result.current.none, result.current.nearest()]).toEqual([true, [-120.3, 50, -119, 50.1]]);
  act(() => result.current.note(at(-120.3, 49.95)));  // the lake is in the top quarter of the map
  expect(result.current.none).toBe(false);
  rerender({ marks: [NEAR], top: 200 });
  act(() => result.current.note(at(-120.3, 49.95)));
  expect(result.current.none).toBe(true);
});
