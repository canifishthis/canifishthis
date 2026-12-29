/**
 * (T1252) WHAT GL 6 CHANGED UNDER THE WEB MAP, pinned on the map `useMapInstance` builds:
 *  - `zoomLevelsToOverscale` is passed as `undefined` (GL 6 defaults it to 4 and slices z13 tiles from z14 up);
 *  - GL's worker file failing to load (its `error` event) is SAID on the map (reason "worker") and REPORTED once a
 *    page, from whichever map meets it first — through `onError`, or `reportFailure` without one — as `MapWorkerMissing`;
 *  - the no-WebGL error GL 6 raises on the `error` event (a lost context it cannot restore) is the browser
 *    (`MapUnavailable`, the map says so), never passed on as a defect.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import type { MapProps } from "../map-props";
import type { WebMapRefs } from "./refs";

type Handler = (e?: unknown) => void;
let gl: FakeGl | null = null;
class FakeGl {
  opts: Record<string, unknown>;
  private on_ = new globalThis.Map<string, Set<Handler>>();
  touchZoomRotate = { disableRotation: () => {} };
  keyboard = { disableRotation: () => {} };
  constructor(o: Record<string, unknown>) { this.opts = o; gl = this; }
  setMissingStyleImageResolver() {}
  on(ev: string, fn: Handler) { (this.on_.get(ev) ?? this.on_.set(ev, new Set()).get(ev)!).add(fn); return this; }
  once(ev: string, fn: Handler) { return this.on(ev, fn); }
  off(ev: string, fn: Handler) { this.on_.get(ev)?.delete(fn); return this; }
  fire(ev: string, e?: unknown) { for (const fn of [...(this.on_.get(ev) ?? [])]) fn(e); }
  addControl() {} remove() {} resize() {}
  getSource() { return undefined; }
  getContainer() { return { clientWidth: 400, clientHeight: 800 }; }
  getCanvas() { return { style: { width: "400px", height: "800px" } }; }
  getCanvasContainer() { return { style: { cursor: "" } }; }
}
class Control { constructor(_o?: unknown) {} }
vi.mock("maplibre-gl", () => ({ Map: FakeGl, NavigationControl: Control, ScaleControl: Control, addProtocol: () => {},
                                setWorkerUrl: () => {}, getVersion: () => "6.19.0" }));
vi.mock("pmtiles", () => ({ Protocol: class { tile = () => {}; } }));
/** a fresh module per test: what was reported "once a page" is per page, and each test is a page */
let useMapInstance: typeof import("./useMapInstance").useMapInstance;
let setFailureSink: typeof import("@app/core").setFailureSink;   // the fresh module's own core, where it reports
beforeEach(async () => {
  vi.resetModules();
  ({ useMapInstance } = await import("./useMapInstance"));
  ({ setFailureSink } = await import("@app/core"));
});

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

/** (T1375) a browser's Worker: reads `type` off the options, then raises the `error` event a failed load raises */
function stubWorker(ev: Event | null) {
  const made: string[] = [];
  vi.stubGlobal("Worker", class {
    onerror: ((e: unknown) => void) | null = null;
    constructor(url: string, o?: { type?: string }) {
      made.push(`${url} ${o?.type}`);
      if (ev) setTimeout(() => this.onerror?.(ev), 0);
    }
    terminate() {}
  });
  return made;
}

const at = { atlas: "a", basemap: "b", glyphs: "g", sprite: "s", assets: "x" } as unknown as MapProps["at"];
const refs = () => ({ host: { current: document.createElement("div") }, map: { current: null }, renderer: { current: null },
                      adapter: { current: null }, copy: { current: null }, colouring: { current: null }, pill: { current: null },
                      refit: { current: null } }) as unknown as WebMapRefs;
const mount = (onError?: (e: Error) => void, said: (string | null)[] = []) => {
  renderHook(() => useMapInstance(refs(), { at, theme: "light", modes: undefined, gauges: undefined, bare: true,
                                            initial: { lon: -123, lat: 49, zoom: 6 }, onError } as never, (u) => { said.push(u); }));
  return gl!;
};
it("(T2105) the map leaves the plain wheel to a page that scrolls, until it is taken away", () => {
  const page = document.createElement("div"), r = refs(), host = r.host.current!, inner = host.appendChild(document.createElement("div"));
  page.append(host); page.style.overflowY = "auto";
  Object.defineProperty(page, "scrollHeight", { value: 900 });
  let heard = 0;
  inner.addEventListener("wheel", () => { heard += 1; });
  const turn = (ctrlKey: boolean) => { inner.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, ctrlKey, bubbles: true })); return heard; };
  const h = renderHook(() => useMapInstance(r, { at, theme: "light", modes: undefined, gauges: undefined, bare: true, initial: { lon: -123, lat: 49, zoom: 6 } } as never));
  expect([turn(false), turn(true)]).toEqual([0, 1]);
  h.unmount();
  expect(turn(false)).toBe(2);
});

/** what GL 6's actor fires when the worker file 404s (src/util/actor.ts createActors) */
const workerMissing = { type: "error", error: new Error("Worker failed to load. Check that the worker URL is correct.") };
/** what GL 6's `_contextRestored` fires when it cannot make a context again (src/ui/map.ts) */
const gpuLost = { type: "error", error: Object.assign(new Error("WebGL2 is required to display this map."),
                                                      { name: "GPUInitializationError", statusMessage: "context lost" }) };

describe("T1252 the GL 6 map", () => {
  it("overzooms past a source's deepest zoom, never slices (zoomLevelsToOverscale: undefined, set, not left out)", () => {
    const m = mount(() => {});
    expect(Object.prototype.hasOwnProperty.call(m.opts, "zoomLevelsToOverscale")).toBe(true);
    expect(m.opts.zoomLevelsToOverscale).toBeUndefined();
  });

  it("GL's worker failing to load: the map says so in its own words' reason, reported through onError ONCE (a pool of 3), naming the worker's own error and module-worker support (T1375)", async () => {
    const made = stubWorker(new ErrorEvent("error", { message: "SyntaxError: import.meta", filename: "https://x.example/maplibre-gl-6.19.0-old1/maplibre-gl-worker.mjs", lineno: 7 }));
    const errors: Error[] = [];
    const said: (string | null)[] = [];
    const m = mount((e) => { errors.push(e); }, said);
    for (let i = 0; i < 3; i++) m.fire("error", workerMissing);   // GL subscribes each worker of its pool (3 on Safari)
    expect(said).toEqual([null, "worker", "worker", "worker"]);
    await vi.waitFor(() => expect(errors).toHaveLength(1));
    await new Promise((r) => setTimeout(r, 20));
    expect(made).toEqual(["/maplibre-gl-6.19.0-old1/maplibre-gl-worker.mjs module"]);
    expect(errors.map((e) => `${e.name}: ${e.message}`)).toEqual([
      "MapWorkerMissing: GL's worker failed to load (/maplibre-gl-6.19.0-old1/maplibre-gl-worker.mjs): module workers read; " +
      "worker error event \"SyntaxError: import.meta\" at /maplibre-gl-6.19.0-old1/maplibre-gl-worker.mjs:7"]);
    expect(errors[0]!.cause).toBe(workerMissing.error);
  });

  it("(T1375) a worker that failed to load or parse fires a plain Event: the report says so, never 'undefined at undefined'", async () => {
    stubWorker(new Event("error"));
    const errors: Error[] = [];
    mount((e) => { errors.push(e); }).fire("error", workerMissing);
    await vi.waitFor(() => expect(errors).toHaveLength(1));
    expect(errors[0]!.message).toBe("GL's worker failed to load (/maplibre-gl-6.19.0-old1/maplibre-gl-worker.mjs): module workers read; " +
      "worker error event with no details: the file did not load or parse");
  });

  it("(T1375) a browser with no Worker, or one that refuses `type: module`, says so in the report", async () => {
    const errors: Error[] = [];
    mount((e) => { errors.push(e); }).fire("error", workerMissing);   // jsdom has no Worker
    await vi.waitFor(() => expect(errors).toHaveLength(1));
    expect(errors[0]!.message).toBe("GL's worker failed to load (/maplibre-gl-6.19.0-old1/maplibre-gl-worker.mjs): this browser has no Worker");
    vi.stubGlobal("Worker", class { constructor() { throw new TypeError("module workers unsupported"); } });
    vi.resetModules();
    ({ useMapInstance } = await import("./useMapInstance"));
    const errors2: Error[] = [];
    mount((e) => { errors2.push(e); }).fire("error", workerMissing);
    await vi.waitFor(() => expect(errors2).toHaveLength(1));
    expect(errors2[0]!.message).toContain("module workers not read; Worker constructor threw TypeError: module workers unsupported");
  });

  it("a map with no onError (MiniMap) says so and reports it, once a page with every other map", async () => {
    stubWorker(null);
    const failures: unknown[] = [];
    const said: (string | null)[] = [];
    const unsink = setFailureSink((e) => { failures.push(e); });
    mount(undefined, said).fire("error", workerMissing);
    mount(undefined, said).fire("error", workerMissing);
    const errors: Error[] = [];
    mount((e) => { errors.push(e); }).fire("error", workerMissing);   // the screen map, on the same page
    expect(said).toEqual([null, "worker", null, "worker"]);
    await vi.waitFor(() => expect(failures).toHaveLength(1), { timeout: 6000 });
    unsink();
    expect(failures.map((e) => (e as Error).name)).toEqual(["MapWorkerMissing"]);
    expect((failures[0] as Error).message).toContain("no worker error event in 4000 ms");
    expect(errors).toEqual([]);
  }, 10000);

  it("a context GL cannot restore is the browser: the map says it is unavailable, reported as MapUnavailable", () => {
    const errors: Error[] = [];
    const said: (string | null)[] = [];
    mount((e) => { errors.push(e); }, said).fire("error", gpuLost);
    expect(said).toEqual([null, "webgl"]);
    expect(errors.map((e) => `${e.name}: ${e.message}`)).toEqual(["MapUnavailable: Failed to initialize WebGL (context lost)"]);
  });

  it("any other map error is passed on as it was", () => {
    const errors: Error[] = [];
    const e = new Error("layers.x: bad");
    mount((x) => { errors.push(x); }).fire("error", { type: "error", error: e });
    expect(errors).toEqual([e]);
  });

  it("(T1825) a lost tile is told as one the map asks for again, and once it has come the map says it is whole; any other failure is not", () => {
    vi.useFakeTimers();
    const told: unknown[] = [];
    renderHook(() => useMapInstance(refs(), { at, theme: "light", modes: undefined, gauges: undefined, bare: true, initial: { lon: -123, lat: 49, zoom: 6 },
      onError: (e: Error, again?: boolean) => told.push([e.message, again]), onWhole: () => told.push("whole") } as never));
    const m = gl! as unknown as Omit<FakeGl, "getSource"> & { getSource: () => unknown; refreshTiles: () => void };
    m.getSource = () => ({ tiles: ["x"] });
    m.refreshTiles = () => {};
    m.fire("idle");
    m.fire("error", { error: new Error("tile lost"), sourceId: "atlas", tile: { tileID: { canonical: { z: 9, x: 81, y: 175 } } } });
    m.fire("idle");
    expect(told).toEqual([["tile lost", true]]);
    vi.advanceTimersByTime(1000);
    m.fire("idle");
    m.fire("idle");
    m.fire("error", { error: new Error("bad paint") });
    m.fire("idle");
    expect(told).toEqual([["tile lost", true], "whole", ["bad paint", false]]);
    vi.useRealTimers();
  });
});
