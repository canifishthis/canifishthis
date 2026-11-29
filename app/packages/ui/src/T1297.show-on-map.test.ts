import { describe, expect, it } from "vitest";
import type { ItemId } from "@app/data";
import { HOME, reduce, type Route, type RouteAction } from "./route";

const LAKE = "gnis:lake" as ItemId;
const run = (r: Route, ...as: RouteAction[]) => as.reduce(reduce, r);

describe("(T1297) the Info tab's Show on map: a water has no tab bar, so the move is close, then the browse map's Info tab", () => {
  it("lands on the browse route with the Info (runs) tab in front; a bare tab move on a water does nothing", () => {
    const water = run(HOME, { type: "openWater", item: LAKE, view: "info" });
    expect(reduce(water, { type: "tab", tab: "runs" })).toBe(water);
    const there = run(water, { type: "close" }, { type: "tab", tab: "runs" });
    expect([there.mode, there.mode === "browse" ? there.tab : null]).toEqual(["browse", "runs"]);
  });
});
