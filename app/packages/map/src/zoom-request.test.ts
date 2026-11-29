import { afterEach, describe, expect, it, vi } from "vitest";
import { setFailureSink } from "@app/core";
import { onMapZoomRequest, requestMapZoom, RECT_WAIT_MS, type WindowRect } from "./zoom-request";
import { pendingZoom, zoomStep } from "./zoom-step";

const map = (log: string[], name: string, r: WindowRect | null, layer = 0) =>
  onMapZoomRequest({ rect: async () => r, zoom: (d) => { log.push(`${name}:${d}`); }, layer });
const SCREEN = { x: 0, y: 0, w: 390, h: 800 };
afterEach(() => { vi.useRealTimers(); });

describe("(T1214) a zoom asked of the map from outside", () => {
  it("only one map answers: a held pane (box beside the screen) never; the page over the browse map before it, however the mount order fell", async () => {
    const log: string[] = [];
    // the water's map (layer 1) mounted FIRST; a landing's browse map (layer 0) was warmed behind it afterwards
    const offs = [map(log, "held", { ...SCREEN, x: 100_000 }, 1), map(log, "water", SCREEN, 1), map(log, "browse-kept", SCREEN, 0)];
    await requestMapZoom(1, { x: 350, y: 90 });
    offs[1]!();   // the water's page closes: the browse map answers
    await requestMapZoom(-1, { x: 350, y: 90 });
    offs.forEach((o) => o());
    expect(log).toEqual(["water:1", "browse-kept:-1"]);
  });
  it("equal layers: the newest-mounted answers", async () => {
    const log: string[] = [];
    const offs = [map(log, "a", SCREEN), map(log, "b", SCREEN)];
    await requestMapZoom(1, { x: 5, y: 5 });
    offs.forEach((o) => o());
    expect(log).toEqual(["b:1"]);
  });
  it("no map under the press is reported, not passed over", async () => {
    const said: unknown[] = [];
    const undo = setFailureSink((e) => said.push(e));
    const off = map([], "held", { ...SCREEN, x: 100_000 });
    await requestMapZoom(1, { x: 350, y: 90 });
    off(); undo();
    expect(said.map((e) => (e as Error).message)).toEqual(["the zoom buttons found no map under them"]);
  });
  it("a map that never says where it is counts as not under the press, after a wait, and is reported; the next map answers", async () => {
    vi.useFakeTimers();
    const said: unknown[] = [], log: string[] = [];
    const undo = setFailureSink((e) => said.push(e));
    const offs = [map(log, "ok", SCREEN, 0),
                  onMapZoomRequest({ rect: () => new Promise(() => {}), zoom: () => { log.push("hung:zoomed"); }, layer: 1 })];
    const done = requestMapZoom(1, { x: 5, y: 5 });
    await vi.advanceTimersByTimeAsync(RECT_WAIT_MS + 1);
    await done;
    offs.forEach((o) => o()); undo();
    expect(log).toEqual(["ok:1"]);
    expect(said.map((e) => (e as Error).message)).toEqual([`a map did not say where it is within ${RECT_WAIT_MS} ms`]);
  });
});

describe("(T1214) a level asked for, not yet reached", () => {
  it("two quick presses are two levels; after the ease a press steps from the camera again; reset forgets it", () => {
    const p = pendingZoom();
    expect([p.next(8, 1, 1000), p.next(8, 1, 1100), p.next(8, -1, 1150)]).toEqual([9, 10, 9]);   // the camera still reads 8 mid-ease
    expect(p.next(9, 1, 5000)).toBe(10);                                                          // long after: from where it is
    p.next(9, 1, 6000); p.reset();
    expect(p.next(7, 1, 6050)).toBe(8);                                                           // a hand moved the map
  });
  it("stays inside the camera's limits, and a level is one step", () => {
    expect([zoomStep(8, 1), zoomStep(8, -1)]).toEqual([9, 7]);
  });
});
