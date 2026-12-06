/**
 * (T876) THE LABEL HOLD ON THE PHONE'S MAP: `Map.native.tsx` over a recording `@rnmapbox/maps` (the seam of
 * `adapter-contract.render.test.tsx`), through the real engine (`native/engine.ts`, `native/mapbox/`). The camera is
 * reported as the binding reports it: a camera frame (`onCameraChanged`; the first after a rest starts the move) and the
 * map at rest with every tile in (`onMapIdle`: the move's end, and a full frame). What is read is the visibility each
 * ADOPTED label layer is handed (an `existing` `SymbolLayer` with the style's own id, under its own source).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { Children, cloneElement, isValidElement, useEffect, useImperativeHandle, type ReactNode } from "react";
import type { MapProps } from "./map-props";
import { LOST_END_MS, SETTLE_MS } from "./label-hold";

/** A source hands its children its id, as the binding does (`cloneReactChildrenWithProps`, `sourceID`). */
const withSource = (children: ReactNode, id: string) =>
  Children.map(children, (c) => (isValidElement(c) ? cloneElement(c, { sourceID: id } as never) : c));
const native: { props: Record<string, unknown> | null; layers: Record<string, { source?: string; style?: Record<string, unknown> }>;
                mounts: Record<string, number>; unmounts: string[] } = { props: null, layers: {}, mounts: {}, unmounts: [] };
/** Every layer element, recorded by id: its source and its `style` (paint and layout in one, the binding's). */
const layer = ({ id, sourceID, style }: { id: string; sourceID?: string; style?: Record<string, unknown> }) => {
  native.layers[id] = { source: sourceID, style };
  useEffect(() => {
    native.mounts[id] = (native.mounts[id] ?? 0) + 1;
    return () => { native.unmounts.push(id); };
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps
  return null;
};
const NO_FEATURES = { type: "FeatureCollection", features: [] };
vi.mock("@rnmapbox/maps", () => ({
  setTelemetryEnabled: () => {},
  MapView: ({ ref, children, ...props }: { ref?: unknown; children?: ReactNode } & Record<string, unknown>) => {
    native.props = props;
    useImperativeHandle(ref as never, () => ({
      queryRenderedFeaturesInRect: async () => NO_FEATURES, getVisibleBounds: async () => [[-121, 50], [-123, 48]],
      getPointInView: async () => [200, 400], setFeatureState: async () => {}, removeFeatureState: async () => {},
      getFeatureState: async () => ({}), querySourceFeatures: async () => NO_FEATURES,
    }));
    // a style finishes loading after the view mounts, and again after every style swap; the map is not drawn yet
    const loaded = props.onDidFinishLoadingStyle as (() => void) | undefined;
    useEffect(() => { loaded?.(); }, [props.styleJSON]);  // eslint-disable-line react-hooks/exhaustive-deps
    return <>{children}</>;
  },
  Camera: ({ ref }: { ref?: unknown }) => {
    useImperativeHandle(ref as never, () => ({ setCamera: () => {} }));
    return null;
  },
  VectorSource: ({ id, children }: { id: string; children?: ReactNode }) => <>{withSource(children, id)}</>,
  ShapeSource: ({ id, ref, children }: { id: string; ref?: unknown; children?: ReactNode }) => {
    useImperativeHandle(ref as never, () => ({ getClusterExpansionZoom: async () => 12 }));
    return <>{withSource(children, id)}</>;
  },
  Images: () => null,
  SymbolLayer: layer, CircleLayer: layer, FillLayer: layer, LineLayer: layer,
}));
// the app's tile server (`native/mapbox/tileServer.ts`), as its module answers: the vitest alias's fake
// (`app/tools/fake-expo.ts`) serves archives only, and every phone map's colouring also listens for tile events and watches
// (here they are no-ops)
vi.mock("expo", () => ({ requireNativeModule: () => ({
  archive: (path: string) => ({ url: `http://127.0.0.1:8123/1.json?${path}`, tag: 1 }),
  watch: () => null, stats: () => ({}), addListener: () => ({ remove: () => {} }),
}) }));

const { Map: NativeMap } = await import("./Map.native");
const { setLab, LAB_DEFAULT } = await import("./lab");

const AT = { atlas: "file:///d/atlas.pmtiles", basemap: "file:///d/basemap.pmtiles" };
const props = (p: Partial<MapProps> = {}): MapProps => ({
  at: AT, theme: "light", view: "plain", initial: { lon: -122, lat: 49, zoom: 10 }, ...p,
});
type Ev = { center?: [number, number]; zoom?: number; userInteraction?: boolean };
/** The camera as the binding reports it (`MapState`); the last one is what the next rest reports. */
let last: Ev = {};
const state = (e: Ev) => ({
  properties: { center: e.center ?? [-122, 49], zoom: e.zoom ?? 10, bounds: { ne: [-121, 50], sw: [-123, 48] } },
  gestures: { isGestureActive: !!e.userInteraction },
});
/** A camera frame (`onCameraChanged`): the first after a rest starts the move; `userInteraction`: under a gesture. */
const move = (e: Ev) => act(() => { last = e; (native.props!.onCameraChanged as (s: unknown) => void)(state(e)); });
/** The map at rest with every tile in (`onMapIdle`): the move's end (at `e`, else where the camera last was), a full frame. */
const rest = (e: Ev = last) => act(() => { last = e; (native.props!.onMapIdle as (s: unknown) => void)(state(e)); });
const vis = (id: string) => native.layers[id]?.style?.visibility;
/** One of each kind the hold takes, and the gauge pill it leaves. */
const HELD = ["stream__label", "lake__label", "places_locality", "roads_labels_major", "park__label", "mu__label", "route-arrows"];
const shown = () => HELD.map(vis);
const ALL_VISIBLE = HELD.map(() => "visible");
const ALL_HIDDEN = HELD.map(() => "none");
const later = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

beforeEach(() => { vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] }); });
afterEach(() => {
  cleanup(); vi.useRealTimers(); setLab(LAB_DEFAULT);
  native.props = null; native.layers = {}; native.mounts = {}; native.unmounts = []; last = {};
});

describe("labels wait while the zoom moves, on a phone (T876)", () => {
  it("adopts every label layer under its own source, at the style's own visibility; the gauge pill is not held", () => {
    render(<NativeMap {...props()} />);
    expect(shown()).toEqual(ALL_VISIBLE);
    expect(HELD.map((id) => native.layers[id]!.source)).toEqual(["atlas", "atlas", "basemap", "basemap", "atlas", "mus", "atlas"]);
    // a layer the style itself does not draw is adopted at none, never shown by the hold
    expect(vis("obstacle")).toBe("none");
    expect(native.layers["gauge-label"]).toBeUndefined();
    // the map's own layers (the location dot) are not adopted labels
    expect(Object.keys(native.layers).filter((id) => id.startsWith("trace-"))).toEqual([]);
  });

  it("a pinch hides them once the zoom leaves where it started; at rest they come back after the settle", () => {
    render(<NativeMap {...props()} />);
    move({ zoom: 10, userInteraction: true });
    move({ zoom: 10.005 });
    expect(shown()).toEqual(ALL_VISIBLE);
    move({ zoom: 10.4 });
    expect(shown()).toEqual(ALL_HIDDEN);
    rest({ zoom: 11.2, userInteraction: true });
    later(SETTLE_MS - 10);
    expect(shown()).toEqual(ALL_HIDDEN);
    later(10);
    expect(shown()).toEqual(ALL_VISIBLE);
  });

  it("a quick run of pinches keeps them away between pinches: the next pinch before the settle cancels it", () => {
    render(<NativeMap {...props()} />);
    move({ zoom: 10, userInteraction: true });
    move({ zoom: 11 });
    rest({ zoom: 11.3 });
    later(SETTLE_MS - 50);
    move({ zoom: 11.3, userInteraction: true });
    later(100);
    expect(shown()).toEqual(ALL_HIDDEN);
    move({ zoom: 10.2 });
    rest({ zoom: 10 });
    later(SETTLE_MS);
    expect(shown()).toEqual(ALL_VISIBLE);
  });

  it("a fit's glide keeps the labels (it runs behind a held pane; Android calls it user interaction)", async () => {
    render(<NativeMap {...props({ fit: { key: "part", bbox: [-122.1, 48.9, -121.9, 49.1] } })} />);
    await act(async () => {});
    move({ zoom: 10, userInteraction: true });
    move({ zoom: 11.5 });
    move({ zoom: 13 });
    expect(shown()).toEqual(ALL_VISIBLE);
    // the next move after the fit is the reader's: held as any
    later(2000);
    rest({ zoom: 13 });
    move({ zoom: 13, userInteraction: true });
    move({ zoom: 12 });
    expect(shown()).toEqual(ALL_HIDDEN);
  });

  it("a pan that keeps its zoom keeps its labels", () => {
    render(<NativeMap {...props()} />);
    move({ zoom: 10, userInteraction: true });
    for (let i = 0; i < 5; i++) move({ zoom: 10, center: [-122 + i / 100, 49] });
    rest({ zoom: 10 });
    expect(shown()).toEqual(ALL_VISIBLE);
    later(LOST_END_MS * 2);
    expect(shown()).toEqual(ALL_VISIBLE);
  });

  it("never left hidden: a lost 'did change' gives them back after the last camera report", () => {
    render(<NativeMap {...props()} />);
    move({ zoom: 10, userInteraction: true });
    move({ zoom: 10.6 });
    later(LOST_END_MS - 100);
    move({ zoom: 10.9 });          // still moving: the clock starts again
    later(LOST_END_MS - 100);
    expect(shown()).toEqual(ALL_HIDDEN);
    later(100);
    expect(shown()).toEqual(ALL_VISIBLE);
  });

  it("the hold switched off in the lab: the labels are given back at once and never held; nothing is unmounted", () => {
    render(<NativeMap {...props()} />);
    move({ zoom: 10, userInteraction: true });
    move({ zoom: 10.6 });
    expect(shown()).toEqual(ALL_HIDDEN);
    act(() => { setLab({ holdLabels: false }); });
    expect(shown()).toEqual(ALL_VISIBLE);
    // a whole new pinch with the hold off: no frame of it hides them
    rest({ zoom: 10.6 });
    move({ zoom: 10.6, userInteraction: true });
    move({ zoom: 11.4 });
    expect(shown()).toEqual(ALL_VISIBLE);
    rest({ zoom: 12 });
    later(LOST_END_MS);
    expect(shown()).toEqual(ALL_VISIBLE);
    // unmounting an adopted layer removes it from the style: a re-render never does
    expect(native.unmounts).toEqual([]);
  });

  it("a style swap keeps the same adopted layers mounted, at the new style's visibility, and the hold over it", () => {
    const r = render(<NativeMap {...props()} />);
    const ids = Object.keys(native.mounts).sort();
    move({ zoom: 10, userInteraction: true });
    move({ zoom: 10.6 });
    r.rerender(<NativeMap {...props({ theme: "dark" })} />);
    expect(shown()).toEqual(ALL_HIDDEN);
    // a kind switched off in the lab is a style whose layer is at none: the hold gives back none for it
    act(() => { setLab({ waterNames: false }); });
    rest({ zoom: 10.6 });
    later(SETTLE_MS);
    expect(shown()).toEqual(["none", "none", ...ALL_VISIBLE.slice(2)]);
    expect(Object.keys(native.mounts).sort()).toEqual(ids);
    expect(Object.values(native.mounts).every((n) => n === 1)).toBe(true);
    expect(native.unmounts).toEqual([]);
  });

  it("a map opened dark adopts the light style's own labels when it turns light (the ids grow, none is dropped)", () => {
    const r = render(<NativeMap {...props({ theme: "dark" })} />);
    expect(native.layers.pois).toBeUndefined();
    r.rerender(<NativeMap {...props({ theme: "light" })} />);
    expect(vis("pois")).toBe("visible");
    move({ zoom: 10, userInteraction: true });
    move({ zoom: 10.6 });
    expect(vis("pois")).toBe("none");
    r.rerender(<NativeMap {...props({ theme: "dark" })} />);
    rest({ zoom: 10.6 });
    later(SETTLE_MS);
    expect(vis("pois")).toBe("none");               // the dark style has none: kept, at none, never unmounted
    expect(native.unmounts).toEqual([]);
  });

  it("the map is said drawn whole only once the labels are back (a test-bed shot on 'whole' has its names)", () => {
    const drawn = vi.fn();
    render(<NativeMap {...props({ onDrawn: drawn })} />);
    // a full frame: on Mapbox only the map at rest says every tile is in (`onMapIdle`)
    const fully = () => rest();
    move({ zoom: 10, userInteraction: true });
    move({ zoom: 10.6 });
    rest({ zoom: 11 });                              // at rest, every tile in, the labels still held
    later(SETTLE_MS - 10);
    fully();
    expect(drawn).not.toHaveBeenCalled();
    later(10);                                       // the labels come back …
    expect(shown()).toEqual(ALL_VISIBLE);
    fully();                                         // … and their full frame is the whole one
    expect(drawn).toHaveBeenCalledTimes(1);
  });

  it("a release that draws no frame: the last full frame stands for it a moment later", () => {
    const drawn = vi.fn();
    render(<NativeMap {...props({ onDrawn: drawn })} />);
    move({ zoom: 10, userInteraction: true });
    move({ zoom: 10.6 });
    rest({ zoom: 11 });                              // the last full frame, the labels still held
    later(SETTLE_MS);
    expect(drawn).not.toHaveBeenCalled();
    later(400);
    expect(drawn).toHaveBeenCalledTimes(1);
  });

  it("unmounting the map leaves no timer behind", () => {
    const r = render(<NativeMap {...props()} />);
    move({ zoom: 10, userInteraction: true });
    move({ zoom: 10.6 });
    r.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
