import { describe, expect, it } from "vitest";
import { factsWindowFit } from "./infoMap";

// (T1506) the Facts window keeps the browse map's zoom when the lake fits the slot at it: a pan only
const BOX = [-121.99, 49.03, -121.96, 49.06] as const;
const o = { maxZoom: 14, mapWidth: 400, mapHeight: 800, slot: { top: 100, height: 300 }, room: { top: 30, right: 12, bottom: 30, left: 12 } };

describe("factsWindowFit keepZoom", () => {
  it("pans only when the lake fits at the current zoom", () => {
    const fitted = factsWindowFit(BOX, o).camera;
    const keep = fitted.zoom - 1;
    expect(factsWindowFit(BOX, { ...o, keepZoom: keep }).camera.zoom).toBe(keep);
  });
  it("zooms (to the closest that fits) when it does not fit", () => {
    const fitted = factsWindowFit(BOX, o).camera;
    expect(factsWindowFit(BOX, { ...o, keepZoom: fitted.zoom + 2 }).camera.zoom).toBe(fitted.zoom);
  });
});
