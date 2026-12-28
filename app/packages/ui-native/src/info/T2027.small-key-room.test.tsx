/**
 * (T2027, Dawson 2026-12-25, r106-large-4: "The key shows its lines whole") THE FACTS MAP'S OPEN KEY HAS THE ROOM THAT IS THERE: under the name as
 * it is drawn, not under the four lines a name may take at the largest text.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useSmallKeyRoom } from "./SmallMapKey";

// a window 568 high: jsdom's own is 0
beforeEach(() => { Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 568 }); window.dispatchEvent(new Event("resize")); });
afterEach(() => { cleanup(); Reflect.deleteProperty(document.documentElement, "clientHeight"); });
const box = (height: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width: 200, height } } }) as never;

describe("(T2027) the room of the Facts map's open key", () => {
  // MUTATION: the room of a name at its most, whatever it takes -> 44 px here, and the key shows half a line
  it("is what is left under the name as it is drawn", () => {
    const h = renderHook(() => useSmallKeyRoom(253, 4));
    const before = h.result.current.room;
    act(() => h.result.current.onName(box(49)));
    const oneLine = h.result.current.room;
    act(() => h.result.current.onName(box(166.2)));
    expect([before, oneLine, h.result.current.room]).toEqual([44, 112, 44]);
  });
  it("follows the map's height", () => {
    const h = renderHook(({ map }) => useSmallKeyRoom(map, 2), { initialProps: { map: 200 } });
    act(() => h.result.current.onName(box(30)));
    const low = h.result.current.room;
    h.rerender({ map: 320 });
    expect([low, h.result.current.room]).toEqual([78, 198]);
  });
  // MUTATION: the map kept at its height -> the Chilliwack's key at the largest text on a small phone showed 66 px of 110
  it("the map is taller while an open key needs it, and as it was once the key is shut", () => {
    const h = renderHook(() => useSmallKeyRoom(207, 4)), said = () => [h.result.current.height, h.result.current.room];
    act(() => h.result.current.onName(box(49)));
    const shut = said();
    act(() => h.result.current.onNeed(112));
    const open = said();
    act(() => h.result.current.onNeed(null));
    expect([shut, open, said()]).toEqual([[207, 66], [253, 112], [207, 66]]);
  });
  it("a key that fits leaves the map alone, and one past six tenths of the window scrolls", () => {
    const h = renderHook(() => useSmallKeyRoom(207, 4));
    act(() => h.result.current.onName(box(49)));
    act(() => h.result.current.onNeed(60));
    const fits = h.result.current.height;
    act(() => h.result.current.onNeed(5000));
    expect([fits, h.result.current.height]).toEqual([207, 341]);
  });
});
