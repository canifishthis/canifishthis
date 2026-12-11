/**
 * (T1411 review) A PHONE'S CORRIDORS HOOK (`./useCorridors.native.ts`, imported by its own name: the tests run as the web).
 * Each map keeps its own camera and the map in front decides (the browse map stays mounted under a water's page); a change
 * of the key alone hands the maps the very same `draw`, so no new style is made.
 */
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { corridorShape, type Corridor } from "@app/core/corridors";
import type { Camera } from "@app/map";
import { CORRIDORS } from "./native/store";
import { useCorridors } from "./useCorridors.native";

const kept: Corridor = { id: "a", item: "item-a", name: "River A", detail: "standard", state: "kept", bytes: null, noun: "river", part: "whole", km: 1, of: null, progress: null,
                         ...corridorShape([[[-124.1, 48.75], [-123.7, 48.75]]])! };
const on = (zoom: number): Camera => ({ lon: -123.9, lat: 48.75, zoom, bounds: [-123.95, 48.74, -123.85, 48.76] });
const far = (zoom: number): Camera => ({ lon: -120, lat: 50, zoom, bounds: [-121, 49.5, -119, 50.5] });

afterEach(() => { act(() => CORRIDORS.set([])); });

describe("(T1411 review) useCorridors on a phone", () => {
  it("each map its own camera: Back from a water at z13 to the browse map at z8 takes the browse map's scene", () => {
    act(() => CORRIDORS.set([kept]));
    const { result, rerender } = renderHook((p: { front: "browse" | "water" }) =>
      useCorridors({ layer: true, front: p.front }), { initialProps: { front: "browse" } });
    act(() => result.current.noteCamera("browse", far(8)));
    rerender({ front: "water" });
    act(() => result.current.noteCamera("water", on(13)));
    expect([result.current.heldHere, result.current.key.map((r) => r.label)]).toEqual([true, ["Satellite saved"]]);
    rerender({ front: "browse" });                                       // Back: the browse map never moved
    expect([result.current.heldHere, result.current.key]).toEqual([false, []]);
  });

  it("a camera of the map behind changes nothing in front", () => {
    act(() => CORRIDORS.set([kept]));
    const { result } = renderHook(() => useCorridors({ layer: true, front: "water" }));
    act(() => result.current.noteCamera("water", on(13)));
    const before = result.current;
    act(() => result.current.noteCamera("browse", far(8)));
    expect(result.current).toBe(before);
  });

  it("the key alone changed (past z15): the very same draw, so the same style", () => {
    act(() => CORRIDORS.set([kept]));
    const { result } = renderHook(() => useCorridors({ layer: true, front: "browse" }));
    act(() => result.current.noteCamera("browse", on(12)));
    const draw = result.current.draw;
    act(() => result.current.noteCamera("browse", on(15.5)));
    expect([result.current.draw === draw, draw !== null, result.current.key[0]!.label])
      .toEqual([true, true, "Satellite saved: less sharp at this zoom"]);
  });

  it("a camera move that changes nothing shown renders nothing new", () => {
    act(() => CORRIDORS.set([kept]));
    const { result } = renderHook(() => useCorridors({ layer: true, front: "browse" }));
    act(() => result.current.noteCamera("browse", on(12)));
    const before = result.current;
    act(() => result.current.noteCamera("browse", on(12.4)));
    expect(result.current).toBe(before);
  });

  // (T1501, owner 2026-12-09: "Should only be able to view where in corridor layer")
  it("(T1501) the Map or Satellite layer: nothing drawn, no saved satellite, no key row", () => {
    act(() => CORRIDORS.set([kept]));
    const { result } = renderHook(() => useCorridors({ layer: false, front: "browse" }));
    act(() => result.current.noteCamera("browse", on(13)));
    expect([result.current.draw, result.current.heldHere, result.current.key]).toEqual([null, false, []]);
  });
});
