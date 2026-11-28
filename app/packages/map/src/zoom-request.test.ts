import { describe, expect, it } from "vitest";
import { onMapZoomRequest, requestMapZoom } from "./zoom-request";
import { zoomStep } from "./zoom-step";

describe("(T1214) a zoom asked of the map from outside", () => {
  it("reaches every listening map, once each, until it stops listening; a level a press", () => {
    const a: number[] = [], b: number[] = [];
    const offA = onMapZoomRequest((d) => a.push(d)), offB = onMapZoomRequest((d) => b.push(d));
    requestMapZoom(1); offB(); requestMapZoom(-1); offA(); requestMapZoom(1);
    expect([a, b]).toEqual([[1, -1], [1]]);
    expect([zoomStep(8, 1), zoomStep(8, -1)]).toEqual([9, 7]);
  });
});
