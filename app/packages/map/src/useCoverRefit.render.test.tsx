/** (T2031) A pick is framed again when what covers the map changes under it, and only then: never at its first framing, never for a new pick. */
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import { useCoverRefit } from "./useCoverRefit";
import type { MapProps } from "./map-props";

afterEach(cleanup);

it("the list moves from beside the pick to under it: framed again once", () => {
  const refit = { current: vi.fn() }, side = { top: 0, sheet: 0, left: 454 }, half = { top: 68, sheet: 0.55 };
  const at = (key: string, cover: object | null) => ({ key, bbox: [0, 0, 1, 1], cover }) as unknown as MapProps["fit"];
  const h = renderHook(({ fit }) => useCoverRefit(fit, refit), { initialProps: { fit: at("a", side) } });
  const times = (fit: MapProps["fit"]) => { h.rerender({ fit }); return refit.current.mock.calls.length; };
  expect([times(at("a", { ...side })), times(at("a", half)), times(at("a", { ...half })), times(at("b", side)), times(at("b", null))])
    .toEqual([0, 1, 1, 1, 1]);
});
