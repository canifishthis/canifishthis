import { describe, expect, it } from "vitest";
import { setFailureSink } from "@app/core";
import { onMapZoomRequest, requestMapZoom, type WindowRect } from "./zoom-request";
import { zoomStep } from "./zoom-step";

const map = (log: string[], name: string, r: WindowRect | null) =>
  onMapZoomRequest({ rect: async () => r, zoom: (d) => { log.push(`${name}:${d}`); } });

describe("(T1214) a zoom asked of the map from outside", () => {
  const SCREEN = { x: 0, y: 0, w: 390, h: 800 };
  it("only the newest map under the press answers; a held pane (box beside the screen) and an older map under it do not", async () => {
    const log: string[] = [];
    const offs = [map(log, "held", { ...SCREEN, x: 100_000 }), map(log, "browse-kept", SCREEN), map(log, "water", SCREEN)];
    await requestMapZoom(1, { x: 350, y: 90 });
    offs[2]!();   // the water's page closes: the browse map answers again
    await requestMapZoom(-1, { x: 350, y: 90 });
    offs.forEach((o) => o());
    expect(log).toEqual(["water:1", "browse-kept:-1"]);
  });
  it("no map under the press is reported, not passed over", async () => {
    const said: unknown[] = [];
    const undo = setFailureSink((e) => said.push(e));
    const off = map([], "held", { ...SCREEN, x: 100_000 });
    await requestMapZoom(1, { x: 350, y: 90 });
    off(); undo();
    expect(said.map((e) => (e as Error).message)).toEqual(["the zoom buttons found no map under them"]);
  });
  it("a press is one level, inside the camera's limits", () => {
    expect([zoomStep(8, 1), zoomStep(8, -1)]).toEqual([9, 7]);
  });
});
