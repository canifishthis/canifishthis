/**
 * N2 — ONE CONTRACT, BOTH MAPS. The same op script (mount with status data and a selection, change the selection, tap,
 * settle) is run against `Map.web.tsx` over a recording maplibre-gl and against `Map.native.tsx` over a recording
 * `@rnmapbox/maps` (the phone's one engine, T1433, through the real `native/mapbox/`), each mocked AT ITS
 * BOUNDARY (the SDK module), and the two command logs must be the same strings: which feature-states were set and
 * removed on which source-layer with which id (and its TYPE), which boxes were queried, and what the app was told a tap
 * and the screen hold.
 *
 * The phone's fake answers like Android does (N1): ids come back from a query as STRINGS, and a feature with no id is "".
 *
 * Not proven here: the renderers themselves (no WebGL, no Maps SDK). That is the emulator run (a device or emulator walk).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect, useImperativeHandle, useMemo, type ReactNode } from "react";
import { CAMERA_BOUNDS, MIN_ZOOM, MAP_GESTURES, fitCamera, fitZoomLimit, fitZoomOf, setFailureSink } from "@app/core";
import type { MapProps } from "./map-props";
import type { StatusIndex } from "@app/core";
import { maplibreGestures } from "./web/gestures";
import { mapboxMapGestures } from "./native/gestures";
import { colour, footRow, GEOMETRY, scaleAt } from "./chrome";
import { requestMapZoom } from "./zoom-request";
import { MARK_LABEL, MARK_RING, MARK_SOURCE, PIN_DOT, PIN_SOURCE } from "./point-marks";
import { SPOT_SOURCE } from "./native/spot-marks";
import { encodeTile } from "./mvt.fixture";
import { project } from "./trace-geometry";

/** Every SDK call that matters to the contract, in order, as one string each. */
const log: string[] = [];
/** The log without the water copy's mirrored writes (T175): the atlas's own commands. */
const atlasLog = () => log.filter((x) => !x.includes("water-copy"));
const fmt = (id: unknown) => `${typeof id}:${String(id)}`;
/** What a query answers: by the layers it asked for, and whether the asker is the phone (string ids) or the web. */
let answer: (layers: readonly string[], phone: boolean) => { id?: unknown; properties?: unknown }[] = () => [];

// ---- maplibre-gl, recorded -------------------------------------------------------------------------------------------
type Handler = (e?: unknown) => void;
const web: { map: FakeGl | null; opts: Record<string, unknown> | null; rotationOff: boolean;
             keyboardRotationOff: boolean; tilesIn: boolean; fitOpts: unknown[]; canvasH: number;
             /** (T317) what each runtime GeoJSON source was last given (`addSource` or `setData`) */
             data: Record<string, unknown> } =
  { map: null, opts: null, rotationOff: false, keyboardRotationOff: false, tilesIn: true, fitOpts: [], canvasH: 800, data: {} };
/** (T674) where the fake web camera is: a test moves it, then fires `moveend`. */
const webCam = { lng: -122, lat: 49 };
class FakeGl {
  private on_ = new Map<string, Set<Handler>>();
  private style: { layers: { id: string; source?: string }[]; sources: Record<string, unknown> };
  touchZoomRotate = { disableRotation: () => { web.rotationOff = true; } };
  keyboard = { disableRotation: () => { web.keyboardRotationOff = true; } };
  /** (T1252) GL 6 asks this for an image a layer wants and the style lacks (`styleimagemissing` only notifies) */
  missing: ((id: string) => void) | null = null;
  setMissingStyleImageResolver(fn: (id: string) => void) { this.missing = fn; }
  constructor(opts: Record<string, unknown>) {
    web.opts = opts; web.map = this;
    this.style = opts.style as FakeGl["style"];
    // the style loads after the constructor returns, as in GL JS
    queueMicrotask(() => this.fire("load"));
  }
  on(ev: string, fn: Handler) { (this.on_.get(ev) ?? this.on_.set(ev, new Set()).get(ev)!).add(fn); return this; }
  once(ev: string, fn: Handler) { return this.on(ev, fn); }
  off(ev: string, fn: Handler) { this.on_.get(ev)?.delete(fn); return this; }
  fire(ev: string, e?: unknown) { for (const fn of [...(this.on_.get(ev) ?? [])]) fn(e); }
  // GL JS counts the SOURCES too: false through every tile burst, on a map that loaded long ago
  isStyleLoaded() { return web.tilesIn; }
  getStyle() { return this.style; }
  getLayer(id: string) { return this.style.layers.find((l) => l.id === id); }
  /** (T1332) a map held to a water's box (`lockTo`) */
  setMaxBounds(b: unknown) { log.push(`bounds ${JSON.stringify(b)}`); return this; }
  setMinZoom(z: number) { log.push(`minZoom ${z}`); return this; }
  getSource(id: string) { return { setData: (d: unknown) => { web.data[id] = d; } }; }
  /** (T317) the point marks' runtime sources and layers, over the style's */
  addSource(id: string, s: { data: unknown }) { web.data[id] = s.data; this.style.sources[id] = s; }
  addLayer(l: { id: string; source?: string }) { this.style.layers.push(l); }
  removeLayer(id: string) { this.style.layers = this.style.layers.filter((l) => l.id !== id); }
  setPaintProperty() {} getPaintProperty() { return undefined; } setLayoutProperty() {} setLayerZoomRange() {} setFilter() {}
  addControl() {} hasImage() { return false; } addImage() {} removeImage() {} remove() {}
  getContainer() { return { clientWidth: 400, clientHeight: 800 }; }
  /** the element whose cursor the hover sets (GL JS's canvas container) */
  container = { style: { cursor: "" } };
  getCanvasContainer() { return this.container; }
  /** (T856) the camera padding the web map sets for the desktop rail */
  padding = { top: 0, bottom: 0, left: 0, right: 0 };
  getPadding() { return this.padding; }
  setPadding(p: { top: number; bottom: number; left: number; right: number }) { this.padding = p; }
  isMoving() { return false; }
  /** The canvas as last sized: a test sets `web.canvasH` to leave it stale (its box changed, the observer not yet run). */
  getCanvas() { return { style: { width: "400px", height: `${web.canvasH}px` } }; }
  resize() { if (web.canvasH !== 800) log.push(`resize ${web.canvasH}->800`); web.canvasH = 800; }
  getCenter() { return { ...webCam }; }
  /** Screen x: a degree of longitude east of -122.2 is 1000 px (so -121.83788 sits at 362 of the 400 px map). */
  project(l: { lng: number; lat: number }) { return { x: Math.round((l.lng + 122.2) * 1000), y: 400 }; }
  /** Its inverse, and a degree of latitude north of 49 is 1000 px up from y 400. */
  unproject([x, y]: [number, number]) { return { lng: x / 1000 - 122.2, lat: 49 + (400 - y) / 1000 }; }
  /** the style and every tile in (T175's water copy asks a settled map at once) */
  loaded() { return true; }
  getZoom() { return 9; }
  zooming = false;
  isZooming() { return this.zooming; }
  getBounds() { return { getWest: () => -123, getSouth: () => 48, getEast: () => -121, getNorth: () => 50 }; }
  querySourceFeatures() { return []; }
  fitBounds(b: unknown, o?: unknown) { log.push(`fit ${JSON.stringify(b)}`); web.fitOpts.push(o); }
  easeTo(o: { center: [number, number]; zoom: number; duration: number }) {
    log.push(`ease ${JSON.stringify(o.center)} z${o.zoom} ${o.duration}ms`);
  }
  setFeatureState(t: { source: string; sourceLayer: string; id: unknown }, s: unknown) {
    log.push(`set ${t.source}/${t.sourceLayer} ${fmt(t.id)} ${JSON.stringify(s)}`);
  }
  removeFeatureState(t: { source: string; sourceLayer: string; id?: unknown }, key?: string) {
    log.push(`remove ${t.source}/${t.sourceLayer} ${fmt(t.id)} ${key ?? "*"}`);
  }
  queryRenderedFeatures(a?: unknown, b?: { layers?: string[] }) {
    const box = Array.isArray(a) ? a : null;
    const layers = (box ? b?.layers : (a as { layers?: string[] } | undefined)?.layers) ?? [];
    log.push(`query ${box ? JSON.stringify(box) : "viewport"} ${layers.join(",")}`);
    return answer(layers, false);
  }
}
class Control { constructor(_o?: unknown) {} }
class Marker {
  /** A custom element (the boundary marks, P15) is put in the document, as GL JS puts it over the map. */
  private el: HTMLElement | null;
  private at: { lng: number; lat: number } = { lng: 0, lat: 0 };
  constructor(o?: { element?: HTMLElement }) {
    this.el = o?.element ?? null;
    this.el?.classList.add("maplibregl-marker");          // as GL JS does: its stylesheet then places it absolutely
  }
  setLngLat(l: [number, number]) { this.at = { lng: l[0], lat: l[1] }; return this; } setPopup() { return this; }
  getLngLat() { return this.at; }
  getElement() { return this.el!; }
  addTo() { if (this.el) document.body.appendChild(this.el); return this; }
  remove() { this.el?.remove(); }
}
vi.mock("maplibre-gl", () => ({ Map: FakeGl, NavigationControl: Control, ScaleControl: Control, Marker,
                                Popup: class { setText() { return this; } }, addProtocol: () => {},
                                setWorkerUrl: () => {}, getVersion: () => "6.19.0" }));
// the protocol handler is the web renderer's (faked); the archive reader is the real one (T831: the route lines)
vi.mock("pmtiles", async (real) => ({ ...(await real<typeof import("pmtiles")>()), Protocol: class { tile = () => {}; } }));

// ---- @rnmapbox/maps, recorded (T1155; the phone's one engine, T1433) ----------------------------------------------
/*
 * Mapbox's binding, faked AT ITS BOUNDARY. `native.props` is the map view's props as the shell's engine hands them
 * (`native/mapbox/View.tsx`), plus `mapStyle`: the `styleJSON` it was handed, parsed. The SDK's conventions the shared
 * contract reads are undone HERE, never in the assertions: a box is Mapbox's `[top, left, bottom, right]`, read back as
 * the shell's `[[x1, y1], [x2, y2]]`; the camera's `maxBounds` (`{ ne, sw }`) as `[w, s, e, n]`; and an id is a STRING
 * on its bridge (`setFeatureState(id: string, …)`), logged as `number:<id>` only when it is the section's decimal text
 * (the MVT id Mapbox reads), so a non-string or a non-number id fails the same assertions as on the web.
 */
type Native = { props: Record<string, unknown> | null; camera: Record<string, unknown> | null;
                geojson: Record<string, unknown>; holdRender: boolean; watched?: string[]; writes?: [string, string, unknown][]; refuse?: boolean;
                /** (T1154) every tile-server `watch`, in order: each asks the server to send every tile's ids again */
                watches?: string[][];
                /** (T1194) a gate every phone query waits on once it is logged: shows which queries a tap issues BEFORE any answers */
                hold?: Promise<void>;
                /** each layer element by id: its type and its `style` (paint and layout in one, camelCase: the binding's) */
                layers?: Record<string, { type: string; style?: unknown }>;
                images?: Record<string, unknown>; fitOpts?: unknown[];
                easeOpts?: { center?: number[]; zoom?: number; duration?: number; mode?: string }[] };
const native: Native = { props: null, camera: null, geojson: {}, holdRender: false };
const tileServerFake = { tags: 0, listeners: [] as ((e: unknown) => void)[] };
const mbId = (id: unknown) => (typeof id === "string" && /^\d+$/.test(id) ? `number:${id}` : `BAD-ID ${fmt(id)}`);
const mbAt = (src: string, layer?: string) => (layer ? `${src}/${layer}` : src);
type MbState = { properties: { center: number[]; zoom: number; bounds: { ne: number[]; sw: number[] } }; gestures: { isGestureActive: boolean } };
type CamIn = { center?: number[]; zoom?: number; bounds?: number[]; userInteraction?: boolean };
const mbState = (n?: CamIn): MbState => {
  const b = n?.bounds ?? [-123, 48, -121, 50];
  return { properties: { center: n?.center ?? [-122, 49], zoom: n?.zoom ?? 9, bounds: { sw: [b[0]!, b[1]!], ne: [b[2]!, b[3]!] } },
           gestures: { isGestureActive: !!n?.userInteraction } };
};
/** Where the fake camera is: the camera's own start once it mounts, then each frame's; what the next idle reports. */
const cam = { last: mbState() };
/** A camera frame as the binding sends one (`onCameraChanged`): the first after a rest starts a move. Call inside `act`. */
const cameraFrame = (n?: CamIn) => { cam.last = mbState(n); (native.props!.onCameraChanged as (s: MbState) => void)(cam.last); };
/** The map at rest with every tile in (`onMapIdle`): a move's end, and a full render. Call inside `act`. */
const idle = (h: unknown = native.props!.onMapIdle) => { (h as (s: MbState) => void)(cam.last); };
/** A camera that moved and came to rest there: its frame, then its idle. Call inside `act`. */
const settleAt = (n?: CamIn) => { cameraFrame(n); idle(); };
/** A press as the binding hands one: a GeoJSON point with its screen point in dp. */
const pressAt = (x: number, y: number, lon: number, lat: number) =>
  ({ type: "Feature", geometry: { type: "Point", coordinates: [lon, lat] }, properties: { screenPointX: x, screenPointY: y } });
/** What the Mapbox engine asked of its SDK as it loaded, in order. */
const sdk = vi.hoisted(() => ({ setup: [] as string[] }));
const mapboxSdk = () => {
  const layer = (type: string) => ({ id, style }: { id: string; style?: unknown }) => {
    (native.layers ??= {})[id] = { type, style };
    return null;
  };
  return {
    setAccessToken: async (t: string) => { sdk.setup.push(`token ${t}`); },
    setTelemetryEnabled: (on: boolean) => { sdk.setup.push(`telemetry ${on}`); },
    MapView: ({ ref, children, ...props }: { ref?: unknown; children?: ReactNode } & Record<string, unknown>) => {
      const p = props as Record<string, (...a: any[]) => void>;
      const style = useMemo(() => JSON.parse(props.styleJSON as string), [props.styleJSON]);
      native.props = { ...props, mapStyle: style };
      useImperativeHandle(ref as never, () => ({
        queryRenderedFeaturesInRect: async (rect: number[], _filter: unknown, layers: string[] | null) => {
          // Mapbox's [top, left, bottom, right], read back as the shell's [[x1, y1], [x2, y2]]
          const box = rect.length ? [[rect[1], rect[0]], [rect[3], rect[2]]] : null;
          log.push(`query ${box ? JSON.stringify(box) : "viewport"} ${(layers ?? []).join(",")}`);
          if (native.hold) await native.hold;
          return { type: "FeatureCollection", features: answer(layers ?? [], true) };
        },
        getVisibleBounds: async () => [[-121, 50], [-123, 48]],
        // (T734) the marks' label shift: x 362 of 400 (62 px in)
        getCoordinateFromView: async () => [-122.3, 49.1],
        getPointInView: async ([lon, lat]: [number, number]) => { log.push(`project ${lon},${lat}`); return [362, 400]; },
        setFeatureState: async (id: unknown, s: unknown, src: string, sl?: string) => {
          log.push(`set ${mbAt(src, sl)} ${mbId(id)} ${JSON.stringify(s)}`);
        },
        removeFeatureState: async (id: unknown, key: string | null, src: string, sl?: string) => {
          log.push(`remove ${mbAt(src, sl)} ${mbId(id)} ${key ?? "*"}`);
        },
        getFeatureState: async () => ({}),
        // (T2149) a layer value written on the live style; the frame it makes ends in an idle
        setStyleLayerProperty: async (layer: string, property: string, value: unknown) => {
          if (native.refuse) throw new Error(`Layer ${layer} is not in style`);
          (native.writes ??= []).push([layer, property, value]);
          // the style the map wears now (`mapStyle`): the one loaded, with the value in it
          const l = style.layers.find((x: { id: string }) => x.id === layer);
          if (["minzoom", "maxzoom", "filter"].includes(property)) l[property] = value;
          else { const part = property === "visibility" || (l.layout && property in l.layout) ? "layout" : "paint"; l[part] = { ...l[part], [property]: value }; }
          setTimeout(() => act(() => p.onMapIdle!(cam.last)), 0);
        },
        querySourceFeatures: async () => ({ type: "FeatureCollection", features: [] }),
      }));
      // a style finishes loading after the view mounts, and again after every style swap, then the map goes idle
      useEffect(() => { p.onDidFinishLoadingStyle?.(); if (!native.holdRender) p.onMapIdle!(cam.last); }, [props.styleJSON]);
      return <>{children}</>;
    },
    Camera: ({ ref, ...props }: { ref?: unknown } & Record<string, unknown>) => {
      const { maxBounds: mb, ...rest } = props as { maxBounds: { ne: number[]; sw: number[] } } & Record<string, unknown>;
      // every prop as handed, the bounds read back as `[w, s, e, n]`
      native.camera = { ...rest, maxBounds: [mb.sw[0], mb.sw[1], mb.ne[0], mb.ne[1]] };
      const start = props.defaultSettings as { centerCoordinate: number[]; zoomLevel: number };
      // the camera starts where the shell put it: the first idle reports that (a child's effect runs before the view's)
      useEffect(() => { cam.last = mbState({ center: start.centerCoordinate, zoom: start.zoomLevel }); }, []);  // eslint-disable-line react-hooks/exhaustive-deps
      useImperativeHandle(ref as never, () => ({
        setCamera: (o: { bounds?: { ne: number[]; sw: number[] }; centerCoordinate?: number[]; zoomLevel?: number;
                         animationDuration?: number; animationMode?: string }) => {
          if (o.bounds) {
            (native.fitOpts ??= []).push(o);
            log.push(`fit ${JSON.stringify([o.bounds.sw[0], o.bounds.sw[1], o.bounds.ne[0], o.bounds.ne[1]])}`);
          } else {
            (native.easeOpts ??= []).push({ center: o.centerCoordinate, zoom: o.zoomLevel, duration: o.animationDuration,
                                           mode: o.animationMode });
            log.push(`ease ${JSON.stringify(o.centerCoordinate)} z${o.zoomLevel} ${o.animationDuration}ms`);
          }
        },
      }));
      return null;
    },
    VectorSource: ({ children }: { children?: ReactNode }) => <>{children}</>,
    ShapeSource: ({ id, shape, ref, children }: { id: string; shape: unknown; ref?: unknown; children?: ReactNode }) => {
      // as rnmapbox 10.3.19 on Android: a string shape is stringified AGAIN (ShapeSource `_getShape` -> toJSONString), and
      // the SDK refuses it ("GeoJSON Parse Error: GeoJSON must be an object", the first Mapbox APK's location dot)
      if (typeof shape === "string") throw new Error(`rnmapbox ShapeSource ${id}: a string shape (GeoJSON must be an object)`);
      native.geojson[id] = shape;
      useImperativeHandle(ref as never, () => ({ getClusterExpansionZoom: async () => 12 }));
      return <>{children}</>;
    },
    Images: ({ images }: { images: Record<string, unknown> }) => { native.images = images; return null; },
    FillLayer: layer("fill"), LineLayer: layer("line"), CircleLayer: layer("circle"), SymbolLayer: layer("symbol"),
  };
};
vi.mock("@rnmapbox/maps", () => mapboxSdk());
// the app's tile server (`native/mapbox/tileServer.ts`), as its module answers (over `app/tools/fake-expo.ts`: the watch
// and the tile events are recorded here)
vi.mock("expo", () => ({ requireNativeModule: () => ({
  archive: (path: string) => ({ url: `http://127.0.0.1:8123/${++tileServerFake.tags}.json?${path}`, tag: tileServerFake.tags }),
  // SYNC, as both platforms declare it (`Function("watch")`): it returns nothing, never a promise
  watch: (_tag: number, layers: string[]) => { native.watched = layers; (native.watches ??= []).push(layers); return null; },
  stats: () => ({}),
  addListener: (_e: string, l: (e: unknown) => void) => {
    tileServerFake.listeners.push(l);
    return { remove: () => { tileServerFake.listeners = tileServerFake.listeners.filter((x) => x !== l); } };
  },
}) }));

const { Map: WebMap } = await import("./Map.web");
const { Map: NativeMap } = await import("./Map.native");

afterEach(() => {
  cleanup();
  log.length = 0;
  answer = () => [];
  web.map = null; web.opts = null; web.rotationOff = false; web.keyboardRotationOff = false; web.tilesIn = true;
  web.fitOpts = []; web.canvasH = 800; web.data = {}; webCam.lng = -122; webCam.lat = 49;
  native.hold = undefined; native.props = null; native.camera = null; native.geojson = {}; native.holdRender = false; native.layers = {}; native.fitOpts = []; native.easeOpts = [];
  native.watches = []; native.writes = []; native.refuse = false;
  cam.last = mbState();
});

const AT = { atlas: "file:///d/atlas.pmtiles", basemap: "file:///d/basemap.pmtiles" };
/** One object for the whole test: a NEW data object is new data, and both maps re-apply it (as they should). */
/**
 * What a map may be pushed: never a section's status, standing, stocked or survey — those are the colouring engine's
 * channels on BOTH maps (one pathway, owner 2026-10-21; T74 for the phone; `withoutEngineKeys` refuses them). Any
 * other key carries the same contract through the same `data` path (`other` here: no colour mode reads it).
 */
const DATA = { stream: { 311274: { other: 12 } }, lake: { 1566515: { other: "sheet" } } };
const WEB_DATA = DATA;
const INITIAL = { lon: -122, lat: 49, zoom: 9 };
const LIT = [311274];
const base = (p: Partial<MapProps> = {}): MapProps => ({
  at: AT, theme: "light", view: "plain", initial: INITIAL, data: DATA, highlight: LIT, ...p,
});

/** The two maps, driven the same way: mount, re-render, tap at a point, settle. */
const PLATFORMS = {
  web: {
    Map: WebMap,
    data: WEB_DATA,
    pushed: ['set atlas/stream number:311274 {"other":12}', 'set atlas/lake number:1566515 {"other":"sheet"}'],
    tap: (x: number, y: number, lon: number, lat: number) => {
      act(() => web.map!.fire("click", { point: { x, y }, lngLat: { lng: lon, lat } }));
    },
    settle: () => { act(() => web.map!.fire("idle")); },
    // the browser's own long press (Chrome on Android) or a right click: `contextmenu` at the point
    hold: (x: number, y: number, _lon: number, _lat: number) => {
      act(() => web.map!.fire("contextmenu", { point: { x, y }, originalEvent: { preventDefault: () => {} } }));
    },
  },
  native: {
    Map: NativeMap,
    data: DATA,
    pushed: ['set atlas/stream number:311274 {"other":12}', 'set atlas/lake number:1566515 {"other":"sheet"}'],
    tap: (x: number, y: number, lon: number, lat: number) => {
      act(() => { (native.props!.onPress as (f: unknown) => void)(pressAt(x, y, lon, lat)); });
    },
    // the SDK's own long press
    hold: (x: number, y: number, lon: number, lat: number) => {
      act(() => { (native.props!.onLongPress as (f: unknown) => void)(pressAt(x, y, lon, lat)); });
    },
    // a hand pan's camera frame, then the map at rest with the tiles in: the order a phone reports them
    settle: () => {
      act(() => { settleAt({ center: [-122, 49], zoom: 9, bounds: [-123, 48, -121, 50], userInteraction: true }); });
    },
  },
} as const;

/**
 * The selection, once per SOURCE-layer (lake_flowing draws the lake features, wetland_flowing the wetland ones, and a
 * value a feature holds is not sent twice: `onceSink`).
 */
const unset = (sl: string, id: number, key: string) => (platform === "native"
  // (T345) a phone unsets a key by writing it (`native/renderer.ts` `raw.remove`); (T826) a highlight key is written
  // false, never null: iOS's bridge drops a null-valued key (`unsetValue`)
  ? `set atlas/${sl} number:${id} {"${key}":false}` : `remove atlas/${sl} number:${id} ${key}`);
let platform = "";
const selected = (id: number, on: boolean) => ["wetland", "lake", "stream"]
  .map((sl) => (on ? `set atlas/${sl} number:${id} {"selected":true}` : unset(sl, id, "selected")));

describe.each(Object.entries(PLATFORMS))("the map adapter contract: %s", (_name, P) => {
  beforeEach(() => { platform = _name; });
  it("pushed colours and the selection go to feature-state by the section's NUMBER id, on its source-layer", async () => {
    const r = render(<P.Map {...base({ data: P.data })} />);
    // on mount the pushed data and the selection are independent effects: which lands first is the renderer's business
    // (the water copy's own writes — T175, `water-copy.render.test.tsx` — are not the atlas's contract)
    await waitFor(() => expect(atlasLog().sort()).toEqual([...P.pushed, ...selected(311274, true)].sort()));
    log.length = 0;
    r.rerender(<P.Map {...base({ data: P.data, highlight: [1566515] })} />);
    // the old selection's `selected` key cleared (only that key, per feature: the status colours stay), then the new
    // one set
    await waitFor(() => expect(atlasLog()).toEqual([...selected(311274, false), ...selected(1566515, true)]));
  });

  it("P15: the rest of the water is `water`, set and cleared with the selection", async () => {
    const water = (id: number, on: boolean) => ["wetland", "lake", "stream"]
      .map((sl) => (on ? `set atlas/${sl} number:${id} {"water":true}` : unset(sl, id, "water")));
    const r = render(<P.Map {...base({ data: undefined, water: [1235781] })} />);
    await waitFor(() => expect(atlasLog().sort()).toEqual([...selected(311274, true), ...water(1235781, true)].sort()));
    log.length = 0;
    r.rerender(<P.Map {...base({ data: undefined, highlight: [1235781], water: [311274] })} />);
    // every key of the last highlight cleared, per feature (a key a feature does not hold is not sent), then the new
    await waitFor(() => expect(atlasLog().sort()).toEqual([
      ...selected(311274, false), ...water(1235781, false), ...selected(1235781, true), ...water(311274, true)].sort()));
  });

  it("(T499) the same highlight handed again in NEW arrays (a caller's re-render) writes nothing: no frame unlit", async () => {
    const r = render(<P.Map {...base({ data: undefined, highlight: [311274], water: [1235781], near: [1566515], selection: "dim" })} />);
    await waitFor(() => expect(atlasLog().some((x) => x.includes('{"part":true}'))).toBe(true));
    await act(async () => { await new Promise((d) => setTimeout(d, 50)); });
    log.length = 0;
    for (let i = 0; i < 3; i++)
      r.rerender(<P.Map {...base({ data: undefined, highlight: [311274], water: [1235781], near: [1566515], selection: "dim" })} />);
    await act(async () => { await new Promise((d) => setTimeout(d, 50)); });
    // before T499 each re-render cleared every lit key (null writes on a phone) and set it again: the Fraser's blink
    expect(atlasLog()).toEqual([]);
  });

  it("(T2125) the boundary marks are for the eye: no unseen button stands in the way of the keyboard or a screen reader (the list of parts has them)", async () => {
    render(<P.Map {...base({ data: undefined, onPressMark: () => {}, marks: [
      { lon: -121.83788, lat: 49.071839, label: "Tamihi Rapids Bridge", a11y: "Boundary: Tamihi Rapids Bridge", on: false },
      { lon: -121.710609, lat: 49.078392, label: null, a11y: "Boundary: Slesse", on: true }] })} />);
    await waitFor(() => expect(native.props ?? web.map).toBeTruthy());
    await act(async () => { await new Promise((d) => setTimeout(d, 50)); });
    expect(screen.queryAllByLabelText(/^Boundary/)).toEqual([]);
  });

  it("(T1332, owner) `lockTo` holds the camera to the water's box; a map without it keeps the province's", async () => {
    const lock = { box: [-125.7, 49.95, -125.3, 50.15] as const, minZoom: 9 };
    const r = render(<P.Map {...base({ data: undefined, lockTo: lock })} />);
    await waitFor(() => expect(native.props ?? web.map).toBeTruthy());
    if (platform === "native") expect([native.camera!.maxBounds, native.camera!.minZoomLevel]).toEqual([[-125.7, 49.95, -125.3, 50.15], 9]);
    else expect([web.opts!.maxBounds, web.opts!.minZoom]).toEqual([[[-125.7, 49.95], [-125.3, 50.15]], 9]);   // made held
    // a NEW water moves the hold (the web: the map is not made again)
    r.rerender(<P.Map {...base({ data: undefined, lockTo: { box: [-124, 49, -123, 50], minZoom: 8 } })} />);
    if (platform === "native") await waitFor(() => expect([native.camera!.maxBounds, native.camera!.minZoomLevel]).toEqual([[-124, 49, -123, 50], 8]));
    else await waitFor(() => expect(log).toEqual(expect.arrayContaining(["minZoom 8", "bounds [[-124,49],[-123,50]]"])));
    r.unmount();
    log.length = 0;
    // a map never held: the province's bounds and the app's least zoom, and nothing set after
    render(<P.Map {...base({ data: undefined })} />);
    await waitFor(() => expect(native.props ?? web.map).toBeTruthy());
    const province = [CAMERA_BOUNDS[0][0], CAMERA_BOUNDS[0][1], CAMERA_BOUNDS[1][0], CAMERA_BOUNDS[1][1]];
    if (platform === "native") expect([native.camera!.maxBounds, native.camera!.minZoomLevel]).toEqual([province, MIN_ZOOM]);
    else {
      expect([web.opts!.maxBounds, web.opts!.minZoom]).toEqual([CAMERA_BOUNDS, MIN_ZOOM]);
      expect(log.filter((l) => l.startsWith("bounds") || l.startsWith("minZoom"))).toEqual([]);
    }
  });

  it("a tap asks a 24 px box, streams first, and answers the section as a number (Android sends a string)", async () => {
    const press = vi.fn();
    const point = vi.fn();
    answer = (layers, phone) => (layers.includes("stream") ? [{ id: "" }, { id: phone ? "311274" : 311274 }] : []);
    render(<P.Map {...base({ data: undefined, highlight: undefined, onPressFeature: press, onMapPoint: point })} />);
    await waitFor(() => expect(native.props ?? web.map).toBeTruthy());
    log.length = 0;
    P.tap(100, 200, -122.3, 49.1);
    await waitFor(() => expect(press.mock.calls).toEqual([["stream", 311274, 49.1, -122.3]]));
    expect({ log, point: point.mock.calls }).toEqual({
      log: ["query [[88,188],[112,212]] stream,lake_flowing,wetland_flowing", "query [[88,188],[112,212]] lake"],
      point: [[49.1, -122.3]],
    });
  });

  it("(T1194) a gauge dot under the finger is the dot's: the PILL asked at the point and the DOT in its 44 px box, that station opens, no water and no map point", async () => {
    const gauge = vi.fn(), press = vi.fn(), point = vi.fn();
    const dot = (station: string, lon: number) => ({ properties: { station }, geometry: { type: "Point", coordinates: [lon, 49.1] } });
    // two dots in the box: the nearer to the press (-122.3) wins; a stream is under the finger too, and is not asked
    answer = (layers) => (layers.includes("gauge-dot") ? [dot("08MH002", -122.31), dot("08MH001", -122.3005)]
      : layers.includes("stream") ? [{ id: 311274 }] : []);
    render(<P.Map {...base({ data: undefined, highlight: undefined, onPressGauge: gauge, onPressFeature: press, onMapPoint: point })} />);
    await waitFor(() => expect(native.props ?? web.map).toBeTruthy());
    log.length = 0;
    P.tap(100, 200, -122.3, 49.1);
    await waitFor(() => expect(gauge.mock.calls).toEqual([["08MH001"]]));
    await act(async () => {});
    expect({ press: press.mock.calls, point: point.mock.calls, queries: [...new Set(log.filter((l) => l.startsWith("query")))].sort() })
      .toEqual({ press: [], point: [], queries: ["query [[85,185],[115,215]] gauge-dot", "query [[99,199],[101,201]] gauge-label"] });
  });

  it("(T1194) a pill under the finger opens ITS station, though another dot is nearer; a river 30 px from a dot opens the water", async () => {
    const gauge = vi.fn(), press = vi.fn();
    const f = (station: string, lon: number) => ({ properties: { station }, geometry: { type: "Point", coordinates: [lon, 49.1] } });
    answer = (layers) => (layers.includes("gauge-label") ? [f("PILL-A", -122.2)] : layers.includes("gauge-dot") ? [f("DOT-B", -122.3)]
      : layers.includes("stream") ? [{ id: 311274 }] : []);
    render(<P.Map {...base({ data: undefined, highlight: undefined, onPressGauge: gauge, onPressFeature: press })} />);
    await waitFor(() => expect(native.props ?? web.map).toBeTruthy());
    P.tap(100, 200, -122.3, 49.1);
    await waitFor(() => expect(gauge.mock.calls).toEqual([["PILL-A"]]));
    cleanup(); gauge.mockClear();
    answer = (layers) => (layers.includes("stream") ? [{ id: 311274 }] : []);          // nothing within the dot's box or under a pill
    render(<P.Map {...base({ data: undefined, highlight: undefined, onPressGauge: gauge, onPressFeature: press })} />);
    await waitFor(() => expect(native.props ?? web.map).toBeTruthy());
    P.tap(100, 200, -122.3, 49.1);
    await waitFor(() => expect(press.mock.calls.length).toBe(1));
    expect(gauge).not.toHaveBeenCalled();
  });

  it("(T1194) no gauge dot in the box: the water is asked as before; no gauge prop: the dot layers are never asked", async () => {
    const gauge = vi.fn(), press = vi.fn();
    answer = (layers) => (layers.includes("stream") ? [{ id: 311274 }] : []);
    render(<P.Map {...base({ data: undefined, highlight: undefined, onPressGauge: gauge, onPressFeature: press })} />);
    await waitFor(() => expect(native.props ?? web.map).toBeTruthy());
    P.tap(100, 200, -122.3, 49.1);
    await waitFor(() => expect(press.mock.calls.length).toBe(1));
    expect(gauge).not.toHaveBeenCalled();
    cleanup(); log.length = 0;
    render(<P.Map {...base({ data: undefined, highlight: undefined, onPressFeature: press })} />);
    await waitFor(() => expect(native.props ?? web.map).toBeTruthy());
    P.tap(100, 200, -122.3, 49.1);
    await waitFor(() => expect(press.mock.calls.length).toBe(2));
    expect(log.some((l) => l.includes("gauge-dot"))).toBe(false);
  });

  it("no stream under the finger: still water next; nothing at all: no answer", async () => {
    const press = vi.fn();
    answer = (layers, phone) => (layers.includes("lake") ? [{ id: phone ? "1566515" : 1566515 }] : []);
    render(<P.Map {...base({ data: undefined, highlight: undefined, onPressFeature: press })} />);
    await waitFor(() => expect(native.props ?? web.map).toBeTruthy());
    log.length = 0;
    P.tap(50, 60, -121.9, 49.4);
    await waitFor(() => expect(press.mock.calls).toEqual([["lake", 1566515, 49.4, -121.9]]));
    expect(log).toEqual(["query [[38,48],[62,72]] stream,lake_flowing,wetland_flowing",
                         "query [[38,48],[62,72]] lake", "query [[38,48],[62,72]] wetland"]);
    answer = () => [{ id: "" }, {}];
    P.tap(10, 10, -121, 49);
    await waitFor(() => expect(log.length).toBe(6));
    await act(async () => {});
    expect(press.mock.calls.length).toBe(1);
  });

  it("a long press answers WHERE, once, and asks the map nothing (owner 2026-10-21: a spot is dropped there)", async () => {
    const held = vi.fn();
    const press = vi.fn();
    render(<P.Map {...base({ data: undefined, highlight: undefined, onLongPress: held, onPressFeature: press })} />);
    await waitFor(() => expect(native.props ?? web.map).toBeTruthy());
    log.length = 0;
    P.hold(362, 300, -121.838, 49.1);
    await act(async () => {});
    expect({ held: held.mock.calls.map(([lat, lon]) => [lat.toFixed(4), lon.toFixed(4)]), log, press: press.mock.calls })
      .toEqual({ held: [["49.1000", "-121.8380"]], log: [], press: [] });
  });

  it("a long press still answers on a map rebuilt for new tile endpoints (the release's tiles replacing the dev ones)", async () => {
    const held = vi.fn();
    const r = render(<P.Map {...base({ data: undefined, highlight: undefined, onLongPress: held })} />);
    await waitFor(() => expect(native.props ?? web.map).toBeTruthy());
    const first = web.map;
    r.rerender(<P.Map {...base({ data: undefined, highlight: undefined, onLongPress: held,
                                 at: { ...AT, atlas: `${AT.atlas}?release` } })} />);
    await waitFor(() => expect(native.props !== null || (web.map !== null && web.map !== first)).toBe(true));
    P.hold(362, 300, -121.838, 49.1);
    await act(async () => {});
    expect(held.mock.calls.map(([lat, lon]) => [lat.toFixed(4), lon.toFixed(4)])).toEqual([["49.1000", "-121.8380"]]);
  });

  it("what is on screen: the visible water's sections, as numbers, once each", async () => {
    const seen = vi.fn();
    answer = (layers, phone) => (layers.length === 4
      ? [{ id: phone ? "311274" : 311274 }, { id: phone ? "1566515" : 1566515 }, { id: phone ? "311274" : 311274 },
         { id: "" }]
      : []);
    render(<P.Map {...base({ data: undefined, highlight: undefined, onVisible: seen })} />);
    await waitFor(() => expect(native.props ?? web.map).toBeTruthy());
    P.settle();
    await waitFor(() => expect(seen).toHaveBeenLastCalledWith([311274, 1566515]));
    expect(log.filter((l) => l.startsWith("query"))[0]).toBe("query viewport stream,lake,lake_flowing,wetland_flowing");
  });

  it("(T1296) whether a very shallow lake's bands are DRAWN on screen: said when it changes; an empty screen says false", async () => {
    const fine = vi.fn();
    let drawn = true;
    answer = (layers) => (layers.join() === "depth_band_fine" && drawn ? [{ id: "" }] : []);
    render(<P.Map {...base({ data: undefined, highlight: undefined, onDepthFine: fine })} />);
    await waitFor(() => expect(native.props ?? web.map).toBeTruthy());
    P.settle();
    await waitFor(() => expect(fine.mock.calls).toEqual([[true]]));
    expect(log.filter((l) => l.startsWith("query")).at(-1)).toBe("query viewport depth_band_fine");
    // a pan out over the sea: nothing drawn, so the key's line goes (never the last screen's answer)
    drawn = false;
    P.settle();
    await waitFor(() => expect(fine.mock.calls).toEqual([[true], [false]]));
    // the same answer again is not said again
    P.settle();
    await act(async () => {});
    expect(fine.mock.calls).toEqual([[true], [false]]);
  });

  it("(T2211) whether land of No entry or no fishing is DRAWN on screen, said when it changes, and only in the band asked", async () => {
    const closed = vi.fn(), all = "no_access,eco_reserve,park_closed";
    let drawn = true;
    answer = (layers) => (layers.join() === all && drawn ? [{ id: "" }] : []);
    const view = render(<P.Map {...base({ data: undefined, highlight: undefined, onClosedLand: closed })} />);
    await waitFor(() => expect(native.props ?? web.map).toBeTruthy());
    P.settle();
    await waitFor(() => expect(closed.mock.calls).toEqual([[true]]));
    expect(log.filter((l) => l.startsWith("query")).at(-1)).toBe(`query viewport ${all}`);
    drawn = false;
    P.settle();
    await waitFor(() => expect(closed.mock.calls).toEqual([[true], [false]]));
    view.rerender(<P.Map {...base({ data: undefined, highlight: undefined, onClosedLand: closed, closedLandBand: { top: 80, height: 200 } })} />);
    P.settle();
    await waitFor(() => expect(log.filter((l) => l.startsWith("query")).at(-1)).toMatch(/80.*280/));
  });

  it("(T1296 review, W46) a failed on-screen query is reported to onError, never dropped: the visible set and the shallow bands", async () => {
    const errors: string[] = [];
    answer = (layers) => { throw new Error(`no query: ${layers.join()}`); };
    render(<P.Map {...base({ data: undefined, highlight: undefined, onVisible: vi.fn(), onDepthFine: vi.fn(),
                                 onError: (e) => errors.push(e.message) })} />);
    await waitFor(() => expect(native.props ?? web.map).toBeTruthy());
    P.settle();
    await waitFor(() => expect([...new Set(errors)].sort()).toEqual(
      ["no query: depth_band_fine", "no query: stream,lake,lake_flowing,wetland_flowing"]));
  });
});

describe("(T1155) the Mapbox engine's own wiring", () => {
  it("telemetry off when the engine loads, and no token set from JavaScript (the native project holds it); the archives served by the tile server", async () => {
    render(<NativeMap {...base({ data: undefined })} />);
    await waitFor(() => expect(native.props).toBeTruthy());
    const style = native.props!.mapStyle as { sources: Record<string, { url?: string }> };
    expect({ setup: sdk.setup, atlas: style.sources.atlas!.url!.replace(/\/\d+\.json/, "/N.json") })
      .toEqual({ setup: ["telemetry false"], atlas: `http://127.0.0.1:8123/N.json?${AT.atlas}` });
  });
  it("(T1435) the Mapbox logo is on, the SDK's own (i) is OFF; our © is not drawn, the printed words are (bare, at the right)", async () => {
    render(<NativeMap {...base({ data: undefined })} />);
    await waitFor(() => expect(native.props).toBeTruthy());
    const row = footRow(0, true);
    expect({ logo: [native.props!.logoEnabled, native.props!.logoPosition], attribution: native.props!.attributionEnabled })
      .toEqual({ logo: [true, row.logo], attribution: false });
    expect(row.wordsLeft).toBe(16 + 85 + 14);
    expect(screen.getByTestId("map-credits-line").lastElementChild!.textContent).toBe("© Mapbox © OpenStreetMap · Province of BC");
  });
  it("(T1431) a bare map with no credits chip has the logo and no (i)", async () => {
    render(<NativeMap {...base({ data: undefined, bare: true })} />);
    await waitFor(() => expect(native.props).toBeTruthy());
    expect([native.props!.logoEnabled, native.props!.attributionEnabled]).toEqual([true, false]);
  });
  it("the colouring watches the atlas archive's tiles on the tile server", async () => {
    render(<NativeMap {...base()} />);
    await waitFor(() => expect(native.watches!.length).toBeGreaterThan(0));
    expect(native.watched).toEqual(expect.arrayContaining(["stream"]));
  });
});

describe("web only", () => {
  it("(T1464) a screen's own corner button (the water Map view's ⤢) keeps the credit words clear of it: they end GEOMETRY.cornerButton from the right edge", async () => {
    render(<WebMap {...base({ data: undefined, cornerButton: true })} />);
    await waitFor(() => expect(web.map).toBeTruthy());
    expect(screen.getByTestId("map-credits-line").style.right).toBe(`${GEOMETRY.cornerButton}px`);
    cleanup();
    render(<WebMap {...base({ data: undefined })} />);
    await waitFor(() => expect(web.map).toBeTruthy());
    expect(screen.getByTestId("map-credits-line").style.right).toBe(`${GEOMETRY.right}px`);
  });
  it("(T1464) the credit line with satellite on draws Esri's required 'Powered by Esri' (Esri's terms), and the words stay right of it", async () => {
    render(<WebMap {...base({ data: undefined, basemap: "satellite" })} />);
    await waitFor(() => expect(web.map).toBeTruthy());
    expect(screen.getByTestId("esri-badge-words").textContent).toBe("Powered by Esri");
    expect(screen.getByTestId("map-credits-line")).toBeTruthy();
    cleanup();
    render(<WebMap {...base({ data: undefined })} />);
    await waitFor(() => expect(web.map).toBeTruthy());
    expect(screen.queryByTestId("esri-badge")).toBeNull();            // streets: Esri's imagery is not drawn, so is not credited
  });
  it("(T1464) a ~330 px map in a wide window (a water pane's small map) wraps the credit words inside the MAP, never over 'Powered by Esri' or past its left edge", async () => {
    const box = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 330, height: 300, x: 0, y: 0, left: 0, top: 0, right: 330, bottom: 300, toJSON: () => ({}) });
    try {
      render(<WebMap {...base({ data: undefined, basemap: "satellite" })} />);
      await waitFor(() => expect(web.map).toBeTruthy());
      const row = footRow(0, false, { width: 330, badge: true });
      const words = screen.getByTestId("map-credits-line").style, badge = screen.getByTestId("esri-badge").style;
      expect(window.innerWidth).toBeGreaterThan(330);
      // the words' widest is the map's own width less the badge's end and the right grid: 330 - 122 - 16 (not the window's)
      expect(parseFloat(words.maxWidth)).toBe(330 - row.wordsLeft - row.wordsRight);
      // so their left end (right edge less width) cannot pass the badge's end, and the badge starts inside the map
      expect(330 - parseFloat(words.right) - parseFloat(words.maxWidth)).toBeGreaterThanOrEqual(parseFloat(badge.left) + GEOMETRY.esriBadgeMax);
      expect(parseFloat(badge.left)).toBeGreaterThanOrEqual(0);
    } finally { box.mockRestore(); }
  });
  it("a finger held still 500 ms drops it; its click is not a tap; a pan or a second finger drops nothing", async () => {
    vi.useFakeTimers();
    try {
      const held = vi.fn();
      const tapped = vi.fn();
      render(<WebMap {...base({ data: undefined, highlight: undefined, onLongPress: held, onMapPoint: tapped })} />);
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });
      const touch = (ev: string, x: number, y: number, n = 1) =>
        act(() => web.map!.fire(ev, { point: { x, y }, originalEvent: { touches: { length: n } } }));
      touch("touchstart", 362, 400);
      touch("touchmove", 366, 403);                    // 5 px: still a press
      act(() => { vi.advanceTimersByTime(500); });
      touch("touchend", 366, 403);
      act(() => web.map!.fire("click", { point: { x: 366, y: 403 }, lngLat: { lng: -121.834, lat: 48.997 } }));
      touch("touchstart", 100, 400);
      touch("touchmove", 110, 400);                    // a pan
      act(() => { vi.advanceTimersByTime(800); });
      touch("touchstart", 100, 400);
      touch("touchmove", 100, 400, 2);                 // a pinch
      act(() => { vi.advanceTimersByTime(800); });
      act(() => web.map!.fire("click", { point: { x: 100, y: 400 }, lngLat: { lng: -122.1, lat: 49 } }));
      expect({ held: held.mock.calls.map(([lat, lon]) => [lat.toFixed(3), lon.toFixed(3)]), tapped: tapped.mock.calls })
        .toEqual({ held: [["49.000", "-121.838"]], tapped: [[49, -122.1]] });
    } finally {
      vi.useRealTimers();
    }
  });

  it("a mouse over what a click would open shows the hand, asked by the click's own hit test; elsewhere the grab", async () => {
  const press = vi.fn();
  answer = (layers) => (layers.includes("stream") ? [{ id: 311274 }] : []);
  render(<WebMap {...base({ data: undefined, highlight: undefined, onPressFeature: press })} />);
  await waitFor(() => expect(web.map).toBeTruthy());
  const hover = (x: number, y: number, buttons = 0) =>
    act(() => web.map!.fire("mousemove", { point: { x, y }, lngLat: { lng: -122, lat: 49 }, originalEvent: { buttons } }));
  log.length = 0;
  hover(100, 200);
  await waitFor(() => expect(web.map!.container.style.cursor).toBe("pointer"));
  expect(log).toContain("query [[88,188],[112,212]] stream,lake_flowing,wetland_flowing");
  answer = () => [];
  hover(10, 10);
  await waitFor(() => expect(web.map!.container.style.cursor).toBe(""));
  // a drag (a button held) asks nothing; the map leaving the mouse clears it
  answer = (layers) => (layers.includes("stream") ? [{ id: 311274 }] : []);
  log.length = 0;
  hover(100, 200, 1);
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });
  expect([log, web.map!.container.style.cursor]).toEqual([[], ""]);
  expect(press).not.toHaveBeenCalled();
});

it("the lift that ends a long press is cancelled, so the browser makes no click of it on the sheet now under the " +
     "finger; a tap's lift is left alone", async () => {
    vi.useFakeTimers();
    try {
      render(<WebMap {...base({ data: undefined, highlight: undefined, onLongPress: () => {} })} />);
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });
      const lifts: string[] = [];
      const press = (ms: number) => {
        act(() => web.map!.fire("touchstart", { point: { x: 200, y: 400 }, originalEvent: { touches: { length: 1 } } }));
        act(() => { vi.advanceTimersByTime(ms); });
        act(() => web.map!.fire("touchend", { point: { x: 200, y: 400 },
                                              originalEvent: { touches: { length: 0 },
                                                               preventDefault: () => lifts.push(`${ms} ms`) } }));
      };
      press(120);
      press(600);
      press(120);
      expect(lifts).toEqual(["600 ms"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("SATELLITE ONLINE-ONLY: an imagery tile's failure goes to onImageryError with its status, not to onError; " +
     "any other source's error still goes to onError", async () => {
    const imagery: (number | undefined)[] = [];
    const errors: string[] = [];
    render(<WebMap {...base({ onImageryError: (s) => imagery.push(s), onError: (e) => errors.push(e.message) })} />);
    await act(async () => { await Promise.resolve(); });
    errors.length = 0;          // the fake map's own look-pass complaints are not this test's subject
    act(() => {
      web.map!.fire("error", { sourceId: "imagery", error: Object.assign(new Error("Failed to fetch"), {}) });
      web.map!.fire("error", { sourceId: "imagery", error: Object.assign(new Error("Forbidden"), { status: 403 }) });
      web.map!.fire("error", { sourceId: "atlas", error: new Error("atlas broke") });
    });
    expect({ imagery, errors }).toEqual({ imagery: [undefined, 403], errors: ["atlas broke"] });
  });

  it("pushed data that arrives mid tile burst is applied (no `load` fires again on a zoom out)", async () => {
    const r = render(<WebMap {...base({ highlight: undefined, data: WEB_DATA })} />);
    await waitFor(() => expect(log.length).toBe(2));
    log.length = 0;
    web.tilesIn = false;                  // zoomed out: a long tile burst, and no `load` will ever fire again
    r.rerender(<WebMap {...base({ highlight: undefined,
                                  data: { ...WEB_DATA, lake: { 1566515: { other: "digitised" } } } })} />);
    await waitFor(() => expect(log).toEqual(['set atlas/lake number:1566515 {"other":"digitised"}']));
  });

  it("(T345) a highlight moved mid tile burst is applied: a step's camera fly must not leave the old part lit", async () => {
    const r = render(<WebMap {...base({ data: undefined, highlight: [311274], water: [1235781] })} />);
    await waitFor(() => expect(log.length).toBeGreaterThan(0));
    log.length = 0;
    web.tilesIn = false;                  // ▲ / ▼: the camera flies to the new part, its tiles load, no `styledata` follows
    r.rerender(<WebMap {...base({ data: undefined, highlight: [1235781], water: [311274] })} />);
    await waitFor(() => expect(log.filter((l) => l.startsWith("set atlas/stream")).sort()).toEqual([
      'set atlas/stream number:1235781 {"selected":true}', 'set atlas/stream number:311274 {"water":true}']));
  });

  it("ONE PATHWAY: a pushed status, standing or lake fact is REFUSED on the web and reported; the rest lands", async () => {
    const errors: string[] = [];
    render(<WebMap {...base({ highlight: undefined, onError: (e) => errors.push(e.message), data: {
      stream: { 311274: { status: "open", other: 3 } },
      lake: { 1566515: { standing: 40 }, 1566516: { stocked: "recent", survey: "sheet" } },
      basin: { CHWK: { standing: 5 } } } })} />);
    await waitFor(() => expect(log).toEqual(['set atlas/stream number:311274 {"other":3}']));
    await act(async () => {});
    expect(log).toEqual(['set atlas/stream number:311274 {"other":3}']);
    const why = "the map colours sections through the colouring engine only "
      + "(MapProps.status, MapProps.standing, MapProps.temps, MapProps.lakes, MapProps.salmon, MapProps.method, MapProps.runs)";
    expect(errors).toEqual([`pushed p/standing/temp/status/stocked/survey/sp/salmon/gm/rt/kn/gi/bk/bb on "stream" refused: ${why}`,
                            `pushed p/standing/temp/status/stocked/survey/sp/salmon/gm/rt/kn/gi/bk/bb on "lake" refused: ${why}`,
                            `pushed p/standing/temp/status/stocked/survey/sp/salmon/gm/rt/kn/gi/bk/bb on "basin" refused: ${why}`]);
  });

  it("(T1424) a map REBUILT for new archives is seen by the hooks that read it from the refs: the marks come back on the new map", async () => {
    const marks = [{ lon: -121.83788, lat: 49.071839, label: "Tamihi Rapids Bridge", a11y: "Boundary: Tamihi Rapids Bridge", on: false }];
    const p = base({ data: undefined, marks });
    const r = render(<WebMap {...p} />);
    await waitFor(() => expect(web.map!.getLayer(MARK_LABEL)).toBeTruthy());
    const first = web.map;
    r.rerender(<WebMap {...p} at={{ ...p.at, atlas: `${p.at.atlas}-2` }} />);
    await waitFor(() => expect(web.map).not.toBe(first));
    await waitFor(() => expect(web.map!.getLayer(MARK_LABEL)).toBeTruthy());
  });

  it("T317: the marks are map layers — a ring each, a label each labelled one — and no DOM marker moves with the map", async () => {
    render(<WebMap {...base({ data: undefined, marks: [
      { lon: -121.83788, lat: 49.071839, label: "Tamihi Rapids Bridge", a11y: "Boundary: Tamihi Rapids Bridge", on: false },
      { lon: -121.70, lat: 49.02, label: null, a11y: "Boundary: Slesse Creek", on: true }] })} />);
    await waitFor(() => expect(web.map!.getLayer(MARK_LABEL)).toBeTruthy());
    expect([web.map!.getLayer(MARK_RING)?.source, web.map!.getLayer(MARK_LABEL)?.source]).toEqual([MARK_SOURCE, MARK_SOURCE]);
    const fc = web.data[MARK_SOURCE] as { features: { properties: Record<string, unknown> }[] };
    expect(fc.features.map((f) => f.properties)).toEqual([
      { i: 0, kind: "ring", on: false }, { i: 0, kind: "label", label: "Tamihi Rapids Bridge", anchor: expect.any(String), below: false },
      { i: 1, kind: "ring", on: true }]);
    expect(document.querySelectorAll(".maplibregl-marker").length).toBe(0);
  });

  it("P15/T929: a mark's label near the map's edge hangs inward from its own point, chosen where the camera settles", async () => {
    render(<WebMap {...base({ data: undefined, marks: [
      { lon: -121.83788, lat: 49.071839, label: "Tamihi Rapids Bridge", a11y: "Boundary: Tamihi Rapids Bridge", on: false }] })} />);
    type Fc = { features: { properties: { kind: string; anchor?: string }; geometry: { coordinates: number[] } }[] };
    const label = () => (web.data[MARK_SOURCE] as Fc | undefined)?.features.find((f) => f.properties.kind === "label");
    // x 362 of 400: hangs left of its ring, at the ring
    await waitFor(() => expect(label()?.properties.anchor).toBe("bottom-right"));
    expect(label()?.geometry.coordinates).toEqual([-121.83788, 49.071839]);
    const project = web.map!.project.bind(web.map);
    web.map!.project = (l) => ({ ...project(l), x: 30 });
    act(() => web.map!.fire("move"));
    expect(label()?.properties.anchor).toBe("bottom-right");                  // never per frame
    act(() => web.map!.fire("moveend"));
    await waitFor(() => expect(label()?.properties.anchor).toBe("bottom-left"));
    expect(label()?.geometry.coordinates).toEqual([-121.83788, 49.071839]);   // still the mark's own point
  });

  it("T317: the marker and a panel's pins are one GeoJSON source with the pin image per tone, not DOM markers", async () => {
    render(<WebMap {...base({ data: undefined, marker: { lat: 49.1, lon: -122.1 },
                             pins: [{ lat: 49.2, lon: -122.2, tone: colour("light", "color.ui.spot"), title: "Hope" }] })} />);
    await waitFor(() => expect(web.data[PIN_SOURCE]).toBeTruthy());
    const fc = web.data[PIN_SOURCE] as { features: { properties: Record<string, unknown> }[] };
    expect(fc.features.map((f) => [f.properties.kind, f.properties.tone, f.properties.img])).toEqual([
      ["pin", colour("light", "color.ui.spot"), `t317-pin-${colour("light", "color.ui.spot").slice(1)}`], ["marker", colour("light", "color.ui.accent"), `t317-pin-${colour("light", "color.ui.accent").slice(1)}`]]);
    expect(document.querySelectorAll(".maplibregl-marker").length).toBe(0);
  });
});

describe("(T734) the phone's marks' label anchors ask only a map that is there", () => {
  const MARKS = [{ lon: -121.83788, lat: 49.071839, label: "Tamihi Rapids Bridge", a11y: "Boundary: Tamihi Rapids Bridge", on: false }];
  const asked = () => log.filter((l) => /^(un)?project /.test(l));
  const layout = () => act(() => { (native.props!.onLayout as (e: unknown) => void)({ nativeEvent: { layout: { width: 400, height: 800 } } }); });
  /** the camera at zoom 12, then at rest: through the handlers of the map view `p` (the one mounted now, or a gone one) */
  const rest = (p = native.props!) => act(() => {
    cam.last = mbState({ center: [-122, 49], zoom: 12 });
    (p.onCameraChanged as (s: MbState) => void)(cam.last);
    idle(p.onMapIdle);
  });

  it("styled, not drawn yet: no project sent (asked before the first draw, it closed the app); once drawn: asked", async () => {
    native.holdRender = true;
    render(<NativeMap {...base({ data: undefined, highlight: undefined, marks: MARKS })} />);
    await waitFor(() => expect(native.props).toBeTruthy());
    layout();
    act(() => { cameraFrame({ center: [-122, 49], zoom: 12 }); });      // the camera moving before the first draw
    await act(async () => {});
    expect(asked()).toEqual([]);
    act(() => { idle(); });                          // the first idle: at rest and drawn
    await waitFor(() => expect(asked()).toEqual(["project -121.83788,49.071839"]));       // (T929) never an unproject
  });

  it("unmounted: a late settle sends nothing", async () => {
    const r = render(<NativeMap {...base({ data: undefined, highlight: undefined, marks: MARKS })} />);
    await waitFor(() => expect(native.props).toBeTruthy());
    layout();
    rest();
    await waitFor(() => expect(asked().length).toBeGreaterThan(0));
    const late = native.props!;
    r.unmount();
    log.length = 0;
    rest(late);
    await act(async () => {});
    expect(asked()).toEqual([]);
  });
});

describe.each(Object.entries(PLATFORMS))("T317 point marks: %s", (_name, P) => {
  it("a tap within 22 px of a mark is the mark's (its layers asked), and opens no water under it", async () => {
    const press = vi.fn();
    const feature = vi.fn();
    answer = (layers) => (layers.includes(MARK_RING) ? [{ properties: { i: 1 } }] : [{ id: 311274 }]);
    render(<P.Map {...base({ data: undefined, highlight: undefined, onPressMark: press, onPressFeature: feature, marks: [
      { lon: -121.83788, lat: 49.071839, label: "Tamihi Rapids Bridge", a11y: "Boundary: Tamihi Rapids Bridge", on: false },
      { lon: -121.710609, lat: 49.078392, label: null, a11y: "Boundary: Slesse", on: true }] })} />);
    await waitFor(() => expect(native.props ?? web.map).toBeTruthy());
    if (_name === "web") await waitFor(() => expect(web.map!.getLayer(MARK_RING)).toBeTruthy());
    log.length = 0;
    P.tap(100, 200, -122.3, 49.1);
    await waitFor(() => expect(press.mock.calls).toEqual([[1]]));
    await act(async () => {});
    expect(feature.mock.calls).toEqual([]);
    expect(log).toContain(`query [[78,178],[122,222]] ${MARK_RING},${MARK_LABEL}`);
  });
});

describe("native only (T317)", () => {
  it("the marker, pins and marks are GeoJSON sources with layers, not view annotations", async () => {
    render(<NativeMap {...base({ data: undefined, marker: { lat: 49.1, lon: -122.1 }, pins: [{ lat: 49.2, lon: -122.2 }],
                                marks: [{ lon: -121.8, lat: 49.07, label: "Bridge", a11y: "Boundary: Bridge", on: true }] })} />);
    await waitFor(() => expect(native.layers?.[MARK_LABEL]).toBeTruthy());
    expect(Object.keys(native.layers!).filter((k) => k.startsWith("t317-")).sort())
      .toEqual([MARK_LABEL, MARK_RING, PIN_DOT].sort());
    const pins = native.geojson[PIN_SOURCE] as { features: { properties: { kind: string } }[] };
    const marks = native.geojson[MARK_SOURCE] as { features: { properties: { kind: string } }[] };
    expect([pins.features.map((f) => f.properties.kind), marks.features.map((f) => f.properties.kind)])
      .toEqual([["pin", "marker"], ["ring", "label"]]);
  });
});

/**
 * (T831) THE ROUTE MAP'S PINS ON BOTH MAPS. A water's Conditions route map (`DonorMap`) hands `trace.pins`: a dot per
 * gauge in its donor tone with its share, and the "you are here" pin. The phone ignored `trace` (`trace: _noTrace`), so
 * its `trace-pins` source stayed the style's empty one: no dots, no pin, on Android and iOS, while the web drew them.
 *
 * What a phone DRAWS for a source its style declares is the style's own data until the binding's `data` CHANGES: its
 * `ShapeSource` adopts the existing source and never pushes the data it mounted with (`RNMBXShapeSource.addToMap`). So the
 * pins a route map opens with are in each style it is handed, the source's data is handed only once a style has loaded,
 * and a later change goes to the source — never a style swap.
 */
describe.each(["web", "native"] as const)("(T1214) the rail's + / − (Zoom buttons) step this map one level: %s", (name) => {
  const P = PLATFORMS[name];
  it("a press over the map steps it one level; presses inside the ease add up (in, in, out: +1, +2, +1 from where it started)", async () => {
    render(<P.Map {...base({ data: undefined, highlight: undefined })} />);
    await waitFor(() => expect(name === "web" ? web.map : native.props).toBeTruthy());
    // the native map's box is measured from its layout (jsdom has none to give: the engine view reports it as the host does)
    if (name === "native") act(() => { (native.props!.onLayout as (e: unknown) => void)({ nativeEvent: { layout: { width: 390, height: 700 } },
      currentTarget: { measureInWindow: (f: (x: number, y: number, w: number, h: number) => void) => f(0, 0, 390, 700) } }); });
    log.length = 0;
    await act(async () => { await requestMapZoom(1, { x: 0, y: 0 }); await requestMapZoom(1, { x: 0, y: 0 }); await requestMapZoom(-1, { x: 0, y: 0 }); });
    expect(log.filter((l) => l.startsWith("ease")).map((l) => /z(\d+)/.exec(l)![1])).toEqual([String(INITIAL.zoom + 1), String(INITIAL.zoom + 2), String(INITIAL.zoom + 1)]);
  });
});

it("(T1214 review) on the web, a hand on the map between two presses forgets the level asked for: the next press steps from where the map is", async () => {
  const { container } = render(<WebMap {...base({ data: undefined, highlight: undefined })} />);
  await waitFor(() => expect(web.map).toBeTruthy());
  log.length = 0;
  await act(async () => { await requestMapZoom(1, { x: 0, y: 0 }); });
  container.querySelector("div")!.dispatchEvent(new Event("wheel", { bubbles: true }));
  await act(async () => { await requestMapZoom(1, { x: 0, y: 0 }); });
  // the mock's camera reads 9 throughout: both presses step from it (10, 10); without the reset the second would be 11
  expect(log.filter((l) => l.startsWith("ease")).map((l) => /z(\d+)/.exec(l)![1])).toEqual(["10", "10"]);
});

describe.each(["web", "native"] as const)("T831 the route map's gauge dots and you-are-here pin: %s", (name) => {
  const HERE = { lat: 49.1, lon: -121.9, kind: "here" as const, tone: "tone-ink", label: "You are here", rank: 0 };
  const GAUGE = { lat: 49.2, lon: -122.1, kind: "gauge" as const, tone: "tone-blue", label: "62%", rank: 0 };
  const QUIET = { lat: 49.3, lon: -122.3, kind: "gauge" as const, tone: "tone-grey", label: null, rank: 1 };
  const trace = (pins: readonly (typeof HERE | typeof GAUGE | typeof QUIET)[]) => ({ key: "r1", routes: [], pins });
  const point = (lon: number, lat: number) => ({ type: "Point", coordinates: [lon, lat] });
  const OPENED = { type: "FeatureCollection", features: [
    { type: "Feature", properties: { kind: "gauge", tone: "tone-blue", rank: 0, label: "62%" }, geometry: point(-122.1, 49.2) },
    { type: "Feature", properties: { kind: "gauge", tone: "tone-grey", rank: 1 }, geometry: point(-122.3, 49.3) },
    { type: "Feature", properties: { kind: "here", tone: "tone-ink", rank: 0, label: "You are here" }, geometry: point(-121.9, 49.1) },
  ] };
  /** The pins the map draws now: the web's source as last set; a phone's source once its style has loaded. */
  const drawn = () => (name === "web" ? web.data["trace-pins"] : native.geojson["trace-pins"]);
  const ready = async () => {
    if (name === "web") await waitFor(() => expect(web.data["trace-pins"]).toBeTruthy());
    else await waitFor(() => expect(native.props).toBeTruthy());
  };

  it("a route map opens with every gauge's dot (its share beside it, a null share left out) and the pin", async () => {
    const M = PLATFORMS[name].Map;
    render(<M {...base({ data: undefined, highlight: undefined, trace: trace([GAUGE, QUIET, HERE]) })} />);
    await ready();
    expect(drawn()).toEqual(OPENED);
    // and a phone's style holds them too: what its adopted source draws before any change
    if (name === "native")
      expect((native.props!.mapStyle as { sources: Record<string, { data: unknown }> }).sources["trace-pins"]!.data).toEqual(OPENED);
  });

  it("a share that changes (a new horizon) moves the dots' words in place: no style swap, the same pins", async () => {
    const M = PLATFORMS[name].Map;
    const r = render(<M {...base({ data: undefined, highlight: undefined, trace: trace([GAUGE, HERE]) })} />);
    await ready();
    const style1 = native.props?.mapStyle;
    r.rerender(<M {...base({ data: undefined, highlight: undefined, trace: trace([{ ...GAUGE, label: "40%" }, HERE]) })} />);
    await act(async () => {});
    expect(drawn()).toEqual({ ...OPENED, features: [{ ...OPENED.features[0]!, properties: { ...OPENED.features[0]!.properties, label: "40%" } },
                                                    OPENED.features[2]] });
    if (name === "native") expect(native.props!.mapStyle).toBe(style1);
  });

  it("no route map: no pins", async () => {
    const M = PLATFORMS[name].Map;
    render(<M {...base({ data: undefined, highlight: undefined })} />);
    await ready();
    expect(drawn()).toEqual({ type: "FeatureCollection", features: [] });
  });
});

/**
 * (T831, T1445) THE ROUTE LINES ON A PHONE. The web copies a route's reaches out of the atlas over HTTP (`traceOverlay`);
 * a phone's atlas is an installed file, so the lines are read from its own tile server (`native/serverTiles.ts`: the
 * TileJSON, then each DECODED tile with `?quiet=1`) — here a fetch stub standing in for the server, over a real encoded
 * tile — into the style's own `trace` source.
 */
describe("T831 native: the route lines, read through the phone's tile server", () => {
  const [X, Y] = [660, 1404];
  const tileCentre = { lon: project(12, X, Y, 1, [0.5, 0.5])[0], lat: project(12, X, Y, 1, [0.5, 0.5])[1] };
  const TILE = encodeTile({ stream: [{ id: 311274, type: 2, parts: [[[0, 2048], [4096, 2048]]] }] }, 4096);
  const routes = [{ role: "down" as const, tone: "tone-blue", path: [311274 as never], from: tileCentre, to: tileCentre }];
  const LINE = { type: "Feature", properties: { role: "down", tone: "tone-blue", order: 1, on: false, kind: "line" },
                 geometry: { type: "MultiLineString", coordinates: [[project(12, X, Y, 4096, [0, 2048]), project(12, X, Y, 4096, [4096, 2048])]] } };
  let n = 0;
  let status = 200;
  const asked: string[] = [];
  beforeEach(() => {
    status = 200; asked.length = 0;
    vi.stubGlobal("fetch", async (input: string) => {
      const url = String(input);
      asked.push(url);
      if (/\.json\?/.test(url)) return new Response(JSON.stringify({ tiles: ["http://127.0.0.1:8123/t/{z}/{x}/{y}.pbf"], maxzoom: 12 }), { status: 200 });
      if (status !== 200) return new Response("", { status });
      return url.includes(`/t/12/${X}/${Y}.pbf`) ? new Response(TILE as BlobPart, { status: 200 }) : new Response(null, { status: 204 });
    });
  });
  afterEach(() => { vi.unstubAllGlobals(); });
  /** A fresh archive path per test: the overlay keeps one archive (and its sections) per path for the session. */
  const reader = () => ({ at: { ...AT, atlas: `file:///d/t831-${++n}/atlas.pmtiles` }, asked });
  const lines = () => native.geojson.trace as { features: unknown[] } | undefined;

  it("a route map's lines are copied out of the atlas through the app's reader, into the style's `trace` source", async () => {
    const { at, asked } = reader();
    render(<NativeMap {...base({ at, data: undefined, highlight: undefined, trace: { key: "r1", routes, pins: [] } })} />);
    await waitFor(() => expect(lines()?.features.length).toBe(1));
    expect({ asked: [...new Set(asked)].map((u) => u.replace(/\/\d+\.json\?/, "/N.json?")), lines: lines() })
      .toEqual({ asked: [`http://127.0.0.1:8123/N.json?${at.atlas}`, `http://127.0.0.1:8123/t/12/${X}/${Y}.pbf?quiet=1`], lines: { type: "FeatureCollection", features: [LINE] } });
  });

  it("a theme swap keeps the route: its lines and pins are in the new style", async () => {
    const { at } = reader();
    const pins = [{ lat: tileCentre.lat, lon: tileCentre.lon, kind: "here" as const, tone: "tone-ink", label: null, rank: 0 }];
    const r = render(<NativeMap {...base({ at, data: undefined, highlight: undefined, trace: { key: "r1", routes, pins } })} />);
    await waitFor(() => expect(lines()?.features.length).toBe(1));
    r.rerender(<NativeMap {...base({ at, theme: "dark", data: undefined, highlight: undefined, trace: { key: "r1", routes, pins } })} />);
    await act(async () => {});
    const sources = (native.props!.mapStyle as { sources: Record<string, { data: { features: unknown[] } }> }).sources;
    expect([sources.trace!.data.features, sources["trace-pins"]!.data.features.length]).toEqual([[LINE], 1]);
  });

  it("the routes change: the old lines go at once; no routes, no lines", async () => {
    const { at } = reader();
    const r = render(<NativeMap {...base({ at, data: undefined, highlight: undefined, trace: { key: "r1", routes, pins: [] } })} />);
    await waitFor(() => expect(lines()?.features.length).toBe(1));
    r.rerender(<NativeMap {...base({ at, data: undefined, highlight: undefined, trace: { key: "none", routes: [], pins: [] } })} />);
    await act(async () => {});
    expect(lines()).toEqual({ type: "FeatureCollection", features: [] });
  });

  it("the tiles come from the tile server, each asked quietly, never from the installed file", async () => {
    const { at } = reader();
    render(<NativeMap {...base({ at, data: undefined, highlight: undefined, trace: { key: "r1", routes, pins: [] } })} />);
    await waitFor(() => expect(lines()?.features.length).toBe(1));
    expect(asked.filter((u) => u.includes("/t/")).every((u) => u.endsWith("?quiet=1"))).toBe(true);
    expect(asked.some((u) => u.startsWith("file:"))).toBe(false);
  });

  it("the server answers an error: no line is drawn, and the failure is reported naming the tile, the archive and the status", async () => {
    status = 500;
    const { at } = reader();
    const sent: unknown[] = [];
    const undo = setFailureSink((e) => sent.push(e));
    try {
      render(<NativeMap {...base({ at, data: undefined, highlight: undefined, trace: { key: "r1", routes, pins: [] } })} />);
      await waitFor(() => expect(sent.length).toBeGreaterThan(0));
    } finally { undo(); }
    expect([/tile server: tile 12\/660\/1404 of file:\/\/\/d\/t831-\d+\/atlas\.pmtiles answered 500/.test(String((sent[0] as Error).message)), lines()?.features])
      .toEqual([true, []]);
  });
});

describe("overzoom: the camera past the tiles, every source at its own deepest zoom", () => {
  it("web: maplibre-gl is constructed with the camera to z18 and each source stopping where its archive stops", () => {
    render(<WebMap {...base()} />);
    const o = web.opts!;
    const sources = (o.style as { sources: Record<string, { maxzoom?: number }> }).sources;
    expect({ minZoom: o.minZoom, maxZoom: o.maxZoom, maxBounds: o.maxBounds,
             atlas: sources.atlas?.maxzoom, basemap: sources.basemap?.maxzoom, imagery: sources.imagery?.maxzoom })
      .toEqual({ minZoom: 4, maxZoom: 18, maxBounds: [[-147.1, 40.2], [-106.1, 68]],
                 // Esri World Imagery's own z19 (owner 2026-10-21): the camera never outruns it; holes 404 to the parent
                 // (T1438 review) the atlas and the basemap state none: each archive's own header (TileJSON) decides
                 atlas: undefined, basemap: undefined, imagery: 19 });
  });
  it("web: a fit goes no closer than the atlas's z14, though the camera may", async () => {
    render(<WebMap {...base({ fit: { key: "pond", bbox: [-121.9502, 49.1999, -121.9498, 49.2001] } })} />);
    await waitFor(() => expect(web.fitOpts.length).toBe(1));
    expect(web.fitOpts).toEqual([{ padding: 48, maxZoom: 14, duration: 450 }]);
  });
  it("native: a fit to a pond goes no closer than z14, centred on it — sent as a centre and a zoom (T929)", async () => {
    render(<NativeMap {...base({ fit: { key: "pond", bbox: [-121.9502, 49.1999, -121.9498, 49.2001] } })} />);
    await waitFor(() => expect(native.easeOpts?.length).toBe(1));
    const [c] = native.easeOpts as { center: number[]; zoom: number }[];
    expect([...c!.center.map((v) => Math.round(v * 1e6) / 1e6), c!.zoom]).toEqual([-121.95, 49.2, 14]);
    expect(log.filter((l) => l.startsWith("fit"))).toEqual([]);
  });
  it("(T400) native: a fit EASES — never the binding's default 'fly' arc, out and back in, in 450 ms", async () => {
    render(<NativeMap {...base({ fit: { key: "pond", bbox: [-121.9502, 49.1999, -121.9498, 49.2001] } })} />);
    await waitFor(() => expect(native.easeOpts?.length).toBe(1));
    expect(native.easeOpts).toEqual([{ center: [expect.closeTo(-121.95, 6), expect.closeTo(49.2, 6)], zoom: 14,
                                       duration: 450, mode: "easeTo" }]);
    expect(native.fitOpts).toEqual([]);
  });
  it("(T929) native: a fit framed in a 48 pt strip is framed again in the grown map by a zoom worked out from the NEW size " +
     "— never a fitBounds the binding measures against a frame iOS has not grown yet", async () => {
    const part = [-121.75, 49.03, -121.55, 49.12] as const;
    const layout = (height: number) => act(() => {
      (native.props!.onLayout as (e: unknown) => void)({ nativeEvent: { layout: { width: 390, height } } });
    });
    const r = render(<NativeMap {...base({ data: undefined, highlight: undefined })} />);
    await waitFor(() => expect(native.props).toBeTruthy());
    layout(259);
    layout(48);                                        // the parts list open: the map a strip
    r.rerender(<NativeMap {...base({ data: undefined, highlight: undefined, fit: { key: "part 3", bbox: part } })} />);
    await waitFor(() => expect(native.easeOpts?.length).toBe(1));
    layout(259);                                       // the pick closed the list: the map back to its height
    const eases = native.easeOpts as { center: number[]; zoom: number }[];
    const want = (h: number) => {
      const p = Math.max(8, Math.round(Math.min(56, 390 * 0.12, h * 0.12)));
      return fitCamera(part, fitZoomLimit({}, fitZoomOf(part, 390, h, p)), 390, h, p);
    };
    expect(eases.map((e) => Math.round(e.zoom * 1e6) / 1e6))
      .toEqual([want(48).zoom, want(259).zoom].map((z) => Math.round(z * 1e6) / 1e6));
    expect(eases[1]!.zoom).toBeGreaterThan(9.9);         // the part fills the map: not the zoom 4 a 48 pt fit landed at
    expect(eases[1]!.center).toEqual([want(259).lon, want(259).lat]);
    expect(native.fitOpts).toEqual([]);
  });
  it("(T48) a fit to a CAMERA puts it back exactly (search's cancel), the same command on both maps, once per key", async () => {
    const fit = { key: "restore:1", bbox: null, camera: { lon: -121.85, lat: 49.15, zoom: 9.4 } };
    const w = render(<WebMap {...base({ fit })} />);
    await waitFor(() => expect(log.some((l) => l.startsWith("ease"))).toBe(true));
    w.rerender(<WebMap {...base({ fit: { ...fit } })} />);
    const onWeb = log.filter((l) => l.startsWith("ease") || l.startsWith("fit"));
    cleanup();
    log.length = 0;
    const n = render(<NativeMap {...base({ fit })} />);
    await waitFor(() => expect(log.some((l) => l.startsWith("ease"))).toBe(true));
    n.rerender(<NativeMap {...base({ fit: { ...fit } })} />);
    const onPhone = log.filter((l) => l.startsWith("ease") || l.startsWith("fit"));
    expect({ onWeb, onPhone }).toEqual({ onWeb: ["ease [-121.85,49.15] z9.4 450ms"],
                                         onPhone: ["ease [-121.85,49.15] z9.4 450ms"] });
  });
  it("(T48) web: a camera put back measures its box FIRST — eased on a stale canvas, it lands half the change off", async () => {
    // Search hides the legend strip, so the map is taller while it is open; closing brings the strip back. GL JS's
    // easeTo pins the centre to the canvas's middle AS IT WAS when the ease began, so easing before the canvas follows
    // its (now shorter) box put the reader's map back ~33 px low — and each search drifted it further.
    web.canvasH = 866;
    render(<WebMap {...base({ fit: { key: "restore:1", bbox: null, camera: { lon: -121.85, lat: 49.15, zoom: 9.4 } } })} />);
    await waitFor(() => expect(log.some((l) => l.startsWith("ease"))).toBe(true));
    expect(log.filter((l) => l.startsWith("ease") || l.startsWith("resize")))
      .toEqual(["resize 866->800", "ease [-121.85,49.15] z9.4 450ms"]);
  });
});

describe("the gesture policy reaches each renderer", () => {
  it("web: maplibre-gl is constructed with it, and pinch- and keyboard-rotation are turned off after", () => {
    render(<WebMap {...base()} />);
    const o = web.opts!;
    const got = Object.fromEntries(Object.keys(maplibreGestures()).map((k) => [k, o[k]]));
    expect({ got, rotationOff: web.rotationOff, keyboardRotationOff: web.keyboardRotationOff })
      .toEqual({ got: maplibreGestures(), rotationOff: true, keyboardRotationOff: true });
  });
  it("native: the binding's switches are the policy's — no rotate, no tilt, no compass", async () => {
    render(<NativeMap {...base()} />);
    await waitFor(() => expect(native.props).toBeTruthy());
    const p = native.props!;
    expect({ gestureSettings: p.gestureSettings, compassEnabled: p.compassEnabled, rotateEnabled: p.rotateEnabled,
             pitchEnabled: p.pitchEnabled })
      .toEqual({ gestureSettings: { panEnabled: true, pinchZoomEnabled: true, pinchPanEnabled: true, doubleTapToZoomInEnabled: true,
                                    doubleTouchToZoomOutEnabled: true, quickZoomEnabled: true, rotateEnabled: false,
                                    simultaneousRotateAndPinchZoomEnabled: false, pitchEnabled: false },
                 compassEnabled: false, rotateEnabled: false, pitchEnabled: false });
    expect(mapboxMapGestures()).toEqual({ gestureSettings: p.gestureSettings, compassEnabled: p.compassEnabled });
    expect(MAP_GESTURES.rotate || MAP_GESTURES.tilt).toBe(false);
  });
});

describe("native only", () => {
it("(T716) the phone map says what a tap opens at the finger's lift, off the view's own touches; the click reads that answer; a pan says nothing", async () => {
  const start = vi.fn(), press = vi.fn();
  answer = (layers) => (layers.includes("stream") ? [{ id: "311274" }] : []);
  render(<NativeMap {...base({ data: undefined, highlight: undefined, onPressStart: start, onPressFeature: press })} />);
  await waitFor(() => expect(native.props).toBeTruthy());
  await act(async () => {});
  const touch = async (on: "onTouchStart" | "onTouchEnd", x: number, y: number, fingers: number, at = 1000) =>
    act(async () => { (native.props![on] as (e: unknown) => void)({ nativeEvent: { locationX: x, locationY: y, timestamp: at, touches: Array(fingers).fill({}) } }); });
  await touch("onTouchStart", 300, 200, 1);
  await touch("onTouchEnd", 340, 200, 0);
  expect(start).not.toHaveBeenCalled();
  await touch("onTouchStart", 100, 200, 1);
  await touch("onTouchEnd", 101, 200, 0);
  await waitFor(() => expect(start.mock.calls).toEqual([["stream", 311274, 49.1, -122.3]]));
  expect(press).not.toHaveBeenCalled();                 // the page is the click's
  log.length = 0;
  PLATFORMS.native.tap(100, 200, -122.3, 49.1);
  await waitFor(() => expect(press.mock.calls).toEqual([["stream", 311274, 49.1, -122.3]]));
  expect(log.filter((l) => l.startsWith("query"))).toEqual([]);   // what the lift found, not asked again
  cleanup();
});

it("a quick two-finger touch opens nothing on the phone map, though the SDK says a click for it; a tap after it does, also with a finger resting beside the map", async () => {
  const press = vi.fn();
  answer = (layers) => (layers.includes("stream") ? [{ id: "311274" }] : []);
  render(<NativeMap {...base({ data: undefined, highlight: undefined, onPressFeature: press })} />);   // no `onPressStart`, as the map a place is picked on
  await waitFor(() => expect(native.props).toBeTruthy());
  await act(async () => {});
  const touch = async (on: "onTouchStart" | "onTouchEnd", fingers: number, here?: number) =>
    act(async () => { (native.props![on] as (e: unknown) => void)({ nativeEvent: { locationX: 100, locationY: 200, timestamp: 1000, touches: Array(fingers).fill({}),
      ...(here === undefined ? {} : { targetTouches: Array(here).fill({}) }) } }); });
  const click = async () => { PLATFORMS.native.tap(100, 200, -122.3, 49.1); await act(async () => { await new Promise((r) => setTimeout(r, 20)); }); };
  await touch("onTouchStart", 1);
  await touch("onTouchStart", 2);
  await touch("onTouchEnd", 1);
  await touch("onTouchEnd", 0);
  await click();
  expect(press).not.toHaveBeenCalled();
  await touch("onTouchStart", 1, 1);                   // an iPhone hears only the first finger; the click is under the other
  await touch("onTouchEnd", 0, 1);
  PLATFORMS.native.tap(221, 78, -122.3, 49.1);
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  expect(press).not.toHaveBeenCalled();
  await touch("onTouchStart", 2, 1);                   // one finger on the map, one on a card beside it
  await touch("onTouchEnd", 1, 1);
  await click();
  await waitFor(() => expect(press.mock.calls).toEqual([["stream", 311274, 49.1, -122.3]]));
});

it("an iPhone's tap is heard at its lift, where `targetTouches` still holds the finger that lifted", async () => {
  const start = vi.fn();
  answer = (layers) => (layers.includes("stream") ? [{ id: "311274" }] : []);
  render(<NativeMap {...base({ data: undefined, highlight: undefined, onPressStart: start, onPressFeature: vi.fn() })} />);
  await waitFor(() => expect(native.props).toBeTruthy());
  const touch = async (on: "onTouchStart" | "onTouchEnd", timestamp: number, touches: unknown[]) =>
    act(async () => { (native.props![on] as (e: unknown) => void)({ nativeEvent: { locationX: 100, locationY: 200, timestamp, touches, targetTouches: [{}] } }); });
  await touch("onTouchStart", 1000, [{}]);
  await touch("onTouchEnd", 1060, []);
  await waitFor(() => expect(start).toHaveBeenCalled());
});

it("(T621, G15) zoomControls puts + / − on a bare phone map, one level a press; without it, none", async () => {
  const { unmount } = render(<NativeMap {...base({ data: undefined, highlight: undefined, bare: true })} />);
  await waitFor(() => expect(native.props).toBeTruthy());
  expect(screen.queryByLabelText("Zoom in")).toBeNull();
  unmount();
  render(<NativeMap {...base({ data: undefined, highlight: undefined, bare: true, zoomControls: true })} />);
  log.length = 0;
  fireEvent.click(await screen.findByLabelText("Zoom in"));
  fireEvent.click(screen.getByLabelText("Zoom out"));
  // (T1214 review) the out press, inside the in press's ease, steps from the level asked for (10), not the camera (9)
  expect(log).toEqual(["ease [-122,49] z10 250ms", "ease [-122,49] z9 250ms"]);
});

it("(T621, G19) a tap on a titled pin shows its words, as the web's popup does; another tap puts them away", async () => {
  answer = (layers) => (layers.includes("t317-pins-dot") ? [{ properties: { title: "Upstream gauge", i: "0" } }] : []);
  render(<NativeMap {...base({ data: undefined, highlight: undefined, onPressFeature: vi.fn(),
                               pins: [{ lat: 49.1, lon: -122.3, title: "Upstream gauge" }] })} />);
  await waitFor(() => expect(native.props).toBeTruthy());
  await act(async () => { idle(); });
  PLATFORMS.native.tap(100, 200, -122.3, 49.1);
  expect(await screen.findByText("Upstream gauge")).toBeTruthy();
  answer = () => [];
  PLATFORMS.native.tap(300, 500, -122.0, 49.0);
  await waitFor(() => expect(screen.queryByText("Upstream gauge")).toBeNull());
});

it("no listener, no long press: the binding is handed no handler (its long press stays the SDK's no-op)", async () => {
  render(<NativeMap {...base({ data: undefined, highlight: undefined })} />);
  await waitFor(() => expect(native.props).toBeTruthy());
  expect(native.props!.onLongPress).toBeUndefined();
});

  it("(T145 review) a tap in a spot's 44 px target is the spot's alone: the map neither reports the point (it would " +
     "clear the selection the tap makes) nor opens the water under it — (T316) it opens the spot; just outside, both " +
     "as ever", async () => {
    const press = vi.fn();
    const open = vi.fn();
    const point = vi.fn();
    answer = (layers) => (layers.includes("stream") ? [{ id: "311274" }] : []);
    const z = 14, east = (px: number) => -122 + (px / (512 * 2 ** z)) * 360;
    render(<NativeMap {...base({ data: undefined, highlight: undefined, initial: { lon: -122, lat: 49, zoom: z },
                                 onPressFeature: press, onMapPoint: point,
                                 spots: { points: [{ id: "s1", lat: 49, lon: -122, title: "Tamihi run" }],
                                          selected: "s1", onOpen: open, onList: () => {},
                                          colours: { mark: colour("light", "color.ui.spot"), ground: colour("light", "color.ui.spot-ground") } } })} />);
    await waitFor(() => expect(native.props).toBeTruthy());
    log.length = 0;
    PLATFORMS.native.tap(200, 400, -122, 49);          // on the mark
    PLATFORMS.native.tap(220, 400, east(20), 49);      // in its target (half 22)
    await act(async () => {});
    // (T1427) the one thing a spot tap asks is the spot dot drawn under the finger (the spot layers), never the water under it
    const onSpot = { point: point.mock.calls.length, press: press.mock.calls.length,
                     queries: log.filter((l) => !l.endsWith(" t316-spots-face,t316-spots-text")).length };
    PLATFORMS.native.tap(230, 400, east(30), 49);      // off it
    await waitFor(() => expect(press.mock.calls.length).toBe(1));
    expect([onSpot, point.mock.calls, open.mock.calls]).toEqual([{ point: 0, press: 0, queries: 0 }, [[49, east(30)]],
                                                                 [["s1"], ["s1"]]]);
  });

  it("is handed the style with nothing promoted, and a camera held to the province's zooms and bounds", async () => {
    render(<NativeMap {...base()} />);
    await waitFor(() => expect(native.camera).toBeTruthy());
    const style = native.props!.mapStyle as { sources: { atlas: Record<string, unknown> } };
    expect({ promote: "promoteId" in style.sources.atlas, url: style.sources.atlas.url, camera: native.camera })
      .toEqual({
        // the atlas served by the app's tile server (Mapbox reads no PMTiles)
        promote: false, url: expect.stringMatching(/^http:\/\/127\.0\.0\.1:8123\/\d+\.json\?file:\/\/\/d\/atlas\.pmtiles$/),
        // OVERZOOM: the camera to z18, four past the tiles (`CAMERA_MAX_ZOOM`)
        // (T303) and never the SDK's own location tracking: following is ours (the camera to each fix)
        camera: { defaultSettings: { centerCoordinate: [-122, 49], zoomLevel: 9 }, minZoomLevel: 4, maxZoomLevel: 18,
                  maxBounds: [-147.1, 40.2, -106.1, 68] },
      });
  });
  it("(T303) draws your location itself from the fix, follows each new fix, and a hand pan stops following", async () => {
    const onRelease = vi.fn();
    const me = (p: Partial<NonNullable<MapProps["me"]>> = {}) =>
      ({ on: true, fix: { lat: 49.1, lon: -121.95, accuracy: 20 }, following: false, centre: 1, onRelease, ...p });
    const r = render(<NativeMap {...base({ me: me() })} />);
    await waitFor(() => expect(log.some((l) => l.startsWith("ease [-121.95,49.1]"))).toBe(true));
    const me_ = () => native.geojson.me as { features: { geometry: { coordinates: number[] } }[] };
    expect(me_().features.map((f) => f.geometry))
      .toEqual([{ type: "Point", coordinates: [-121.95, 49.1] }]);
    // the circle under the dot, both in the theme's location blue; the circle's radius grows with the zoom
    expect(Object.keys(native.layers!).filter((k) => k.startsWith("me-"))).toEqual(["me-accuracy", "me-dot"]);
    const acc = native.layers!["me-accuracy"]!.style as Record<string, unknown>;
    const dot = native.layers!["me-dot"]!.style as Record<string, unknown>;
    expect([acc.circleColor, dot.circleColor, (acc.circleRadius as unknown[]).slice(0, 3)])
      .toEqual([colour("light", "color.ui.me"), colour("light", "color.ui.me"), ["interpolate", ["exponential", 2], ["zoom"]]]);
    // not following: a new fix moves the dot, not the map
    log.length = 0;
    r.rerender(<NativeMap {...base({ me: me({ fix: { lat: 49.2, lon: -121.9 } }) })} />);
    await act(async () => {});
    expect(log.filter((l) => l.startsWith("ease"))).toEqual([]);
    expect(me_().features[0]!.geometry.coordinates).toEqual([-121.9, 49.2]);
    // following: each new fix brings the camera
    r.rerender(<NativeMap {...base({ me: me({ fix: { lat: 49.2, lon: -121.9 }, following: true, centre: 2 }) })} />);
    r.rerender(<NativeMap {...base({ me: me({ fix: { lat: 49.3, lon: -121.8 }, following: true, centre: 2 }) })} />);
    await waitFor(() => expect(log.some((l) => l.startsWith("ease [-121.8,49.3]"))).toBe(true));
    // our own ease is not the reader's: following holds; a hand pan (a move made under a gesture) releases it
    act(() => { settleAt({ center: [-121.8, 49.3], userInteraction: false }); });
    expect(onRelease).not.toHaveBeenCalled();
    act(() => { cameraFrame({ center: [-121.7, 49.3], userInteraction: true }); });
    expect(onRelease).toHaveBeenCalledTimes(1);
    // off: no dot
    r.rerender(<NativeMap {...base({ me: me({ on: false }) })} />);
    await act(async () => {});
    expect(me_().features).toEqual([]);
  });
  /**
   * (T1681) MY LOCATION, THE SAME RULES ON BOTH MAPS: a press goes in to street scale; while following, a new fix keeps the
   * zoom the reader has (the fakes' cameras stand at z9); a press already carried out is not carried out again by a map
   * made anew (back from Spots or More), and one made while no map was up is.
   */
  it.each(["web", "native"] as const)("(T1681) %s: following keeps the reader's zoom; a new map does not repeat an old press", async (which) => {
    const { Map } = PLATFORMS[which];
    vi.useFakeTimers({ toFake: ["Date"], now: 1_000_000 });
    try {
      const centred = { current: 0 };
      const me = (p: Partial<NonNullable<MapProps["me"]>> = {}) =>
        ({ on: true, fix: { lat: 49.1, lon: -121.95 }, following: true, centre: 1, centred, ...p });
      const eases = () => log.splice(0).filter((l) => l.startsWith("ease"));
      const r = render(<Map {...base({ me: me() })} />);
      await act(async () => {});
      const seen = [eases()];
      r.rerender(<Map {...base({ me: me({ fix: { lat: 49.2, lon: -121.9 } }) })} />);     // inside the press's glide
      await act(async () => {});
      seen.push(eases());
      vi.setSystemTime(1_002_000);
      r.rerender(<Map {...base({ me: me({ fix: { lat: 49.3, lon: -121.8 } }) })} />);
      await act(async () => {});
      seen.push(eases());
      r.unmount();
      const again = render(<Map {...base({ me: me({ following: false }) })} />);
      await act(async () => {});
      seen.push(eases());
      again.unmount();
      render(<Map {...base({ me: me({ following: false, centre: 2, zoom: 12 }) })} />);
      await act(async () => {});
      seen.push(eases());
      expect(seen).toEqual([["ease [-121.95,49.1] z15 500ms"], ["ease [-121.9,49.2] z15 300ms"], ["ease [-121.8,49.3] z9 300ms"], [],
                            ["ease [-121.95,49.1] z12 500ms"]]);
    } finally { vi.useRealTimers(); }
  });
  it("(T1681) web: MapLibre rebuilt its style (graphics lost, or its workers ended): what was lit is lit again, once the style is in", async () => {
    render(<WebMap {...base()} />);
    await act(async () => {});
    const lit = log.filter((l) => l.startsWith("set atlas")).sort();
    log.length = 0;
    act(() => web.map!.fire("webglcontextrestored"));
    expect(log).toEqual([]);                                    // the new style is not in yet: nothing could land
    act(() => web.map!.fire("style.load"));
    expect(log.filter((l) => l.startsWith("set atlas")).sort()).toEqual(lit);
    expect(lit.some((l) => l.includes('"selected":true'))).toBe(true);
  });
  it("(T1681) web: a look picked while the graphics are lost is drawn once the style is back, never on a map with no style", async () => {
    const r = render(<WebMap {...base()} />);
    await act(async () => {});
    const paint = vi.spyOn(web.map!, "setPaintProperty"), layout = vi.spyOn(web.map!, "setLayoutProperty");
    const calls = () => { const n = paint.mock.calls.length + layout.mock.calls.length; paint.mockClear(); layout.mockClear(); return n; };
    act(() => web.map!.fire("webglcontextlost"));
    calls();
    r.rerender(<WebMap {...base({ view: "conditions" })} />);
    await act(async () => {});
    expect(calls()).toBe(0);
    act(() => { web.map!.fire("webglcontextrestored"); web.map!.fire("style.load"); });
    expect(calls()).toBeGreaterThan(5);
  });
  it.each(["web", "native"] as const)("(T1681) %s: a new fix does not cut short the reader's own zoom; the next one centres again", async (which) => {
    const { Map } = PLATFORMS[which];
    vi.useFakeTimers({ toFake: ["Date"], now: 2_000_000 });
    try {
      const me = (lat: number) => ({ on: true, fix: { lat, lon: -121.95 }, following: true, centre: 0 });
      const map = (lat: number) => <Map {...base({ me: me(lat), zoomControls: true, bare: true, data: undefined, highlight: undefined })} />;
      const r = render(map(49.1));
      await act(async () => {});
      const plus = which === "native" ? screen.getByLabelText("Zoom in") : null;
      if (plus) fireEvent.click(plus); else web.map!.zooming = true;
      log.length = 0;
      r.rerender(map(49.2));
      await act(async () => {});
      const during = log.splice(0).filter((l) => l.startsWith("ease"));
      vi.setSystemTime(2_001_000);
      if (!plus) web.map!.zooming = false;
      r.rerender(map(49.3));
      await act(async () => {});
      expect([during, log.filter((l) => l.startsWith("ease")).map((l) => l.replace(/ z.*/, ""))]).toEqual([[], ["ease [-121.95,49.3]"]]);
    } finally { vi.useRealTimers(); }
  });
  it("(T1681) native: + steps from where the map is, though satellite pictures still hold its rest back", async () => {
    render(<NativeMap {...base({ data: undefined, highlight: undefined, bare: true, zoomControls: true })} />);
    const plus = await screen.findByLabelText("Zoom in");
    act(() => { cameraFrame({ center: [-123, 50], zoom: 8, userInteraction: true }); cameraFrame({ center: [-120, 50], zoom: 8, userInteraction: true }); });
    log.length = 0;
    fireEvent.click(plus);
    expect(log).toEqual(["ease [-120,50] z9 250ms"]);
  });
  it("a style swap (a theme change) drops feature-state on a phone: status and selection are put back", async () => {
    const r = render(<NativeMap {...base()} />);
    const status = ['set atlas/stream number:311274 {"other":12}',
                    'set atlas/lake number:1566515 {"other":"sheet"}'];
    // (the water copy's mirrored writes, T175, are not the atlas's: `atlasLog`)
    await waitFor(() => expect(atlasLog()).toEqual([...status, ...selected(311274, true)]));
    const style1 = native.props!.mapStyle;
    log.length = 0;
    r.rerender(<NativeMap {...base({ theme: "dark" })} />);
    // nothing to remove: the swap took every state with it (`forget`), so the selection is simply set again
    await waitFor(() => expect(atlasLog()).toEqual([...status, ...selected(311274, true)]));
    expect(native.props!.mapStyle).not.toBe(style1);
  });
  it("(T2149) a look that differs only in layer values is written to the layers: no style load, no feature-state sent again", async () => {
    const said = vi.fn();
    const r = render(<NativeMap {...base({ modes: { stream: "waiting" }, lookKey: "a", onLookDrawn: said })} />);
    await waitFor(() => expect(atlasLog().some((l) => l.includes('"selected"'))).toBe(true));
    act(() => { (native.props!.onDidFinishLoadingStyle as () => void)(); idle(); });   // a phone's load comes after the look was handed
    expect(said).toHaveBeenCalledWith("a");
    const loaded = native.props!.styleJSON;
    log.length = 0;
    r.rerender(<NativeMap {...base({ modes: { stream: "plain" }, lookKey: "b", onLookDrawn: said })} />);
    await waitFor(() => expect(said).toHaveBeenCalledWith("b"));
    expect(native.writes!.some(([l, k]) => l === "stream" && k === "line-color")).toBe(true);
    expect(native.props!.styleJSON).toBe(loaded);
    expect(log.filter((l) => l.startsWith("set ") || l.startsWith("remove "))).toEqual([]);
    // and back: the look it was loaded with, from writes again
    const n = native.writes!.length;
    r.rerender(<NativeMap {...base({ modes: { stream: "waiting" }, lookKey: "a2", onLookDrawn: said })} />);
    await waitFor(() => expect(said).toHaveBeenCalledWith("a2"));
    expect(native.writes!.length).toBe(2 * n);
    expect(native.props!.styleJSON).toBe(loaded);
  });
  it("(T2149) a write the SDK refuses is reported and the look loaded whole, also when it is the look first loaded", async () => {
    const onError = vi.fn();
    const r = render(<NativeMap {...base({ modes: { stream: "waiting" }, onError })} />);
    await waitFor(() => expect(atlasLog().some((l) => l.includes('"selected"'))).toBe(true));
    const loaded = native.props!.styleJSON as string;
    r.rerender(<NativeMap {...base({ modes: { stream: "plain" }, onError })} />);
    await waitFor(() => expect(native.writes!.length).toBeGreaterThan(0));
    native.refuse = true;
    log.length = 0;
    r.rerender(<NativeMap {...base({ modes: { stream: "waiting" }, onError })} />);
    await waitFor(() => expect(native.props!.styleJSON).not.toBe(loaded));
    expect(JSON.parse(native.props!.styleJSON as string)).toEqual(JSON.parse(loaded));
    expect(onError.mock.calls.map(([e]) => (e as Error).message)).toEqual([expect.stringContaining("is not in style")]);
    await waitFor(() => expect(atlasLog().some((l) => l.includes('"selected"'))).toBe(true));   // the load dropped the states: sent again
  });
  it("(T508) says it is drawn whole only after a full render that follows the lit sections written AND the fit's camera " +
     "at rest — never at its first draw (a held pane is shown on this word)", async () => {
    native.holdRender = true;
    const drawn = vi.fn();
    /** the map at rest with every tile in: Mapbox's one "drawn" word (`onMapIdle`) */
    const full = () => act(() => { idle(); });
    /** a frame of the fit's glide: the camera's, and the frame it draws (Android sends `…FrameFully` for every frame) */
    const glide = () => act(() => {
      cameraFrame({ center: [-122, 49], zoom: 12 });
      (native.props!.onDidFinishRenderingFrameFully as (() => void) | undefined)?.();
    });
    const fit = { key: "part", bbox: [-122.1, 48.9, -121.9, 49.1] as const };
    let t = 1_800_000_000_000;
    const clock = vi.spyOn(Date, "now").mockImplementation(() => t);
    const r = render(<NativeMap {...base({ fit, onDrawn: drawn })} />);
    await waitFor(() => expect(log.some((l) => l.startsWith("ease "))).toBe(true));
    full();                                            // the first draw: the gate opens, the selection is written after it
    await waitFor(() => expect(log.some((l) => l.includes('"selected"'))).toBe(true));
    expect(drawn).not.toHaveBeenCalled();             // the fit is still on its way
    glide();                                           // (emulator) the camera it STARTS from, reported as the fit is sent
    glide();                                           // mid-flight: Mapbox sends no idle while the camera moves
    expect(drawn).not.toHaveBeenCalled();
    t += 500;                                          // the glide's time is up
    glide();                                           // the camera arrives…
    expect(drawn).not.toHaveBeenCalled();
    full();                                            // …at rest, every tile in: whole
    expect(drawn).toHaveBeenCalledTimes(1);
    // a new part to light: not whole again until it is written and drawn
    drawn.mockClear();
    r.rerender(<NativeMap {...base({ fit, onDrawn: drawn, highlight: [5] })} />);
    await act(async () => {});
    expect(drawn).not.toHaveBeenCalled();
    full();
    expect(drawn).toHaveBeenCalledTimes(1);
    // a listener that arrives after the map was drawn whole hears it at once
    const late = vi.fn();
    r.rerender(<NativeMap {...base({ fit, onDrawn: late, highlight: [5] })} />);
    await act(async () => {});
    expect(late).toHaveBeenCalledTimes(1);
    clock.mockRestore();
  });
  it("(T508) the frames are heard only while someone waits for the map to be drawn whole", async () => {
    native.holdRender = true;
    const fit = { key: "part", bbox: [-122.1, 48.9, -121.9, 49.1] as const };
    const r = render(<NativeMap {...base({ fit, onDrawn: vi.fn() })} />);
    await waitFor(() => expect(native.props).toBeTruthy());
    const frames = () => [native.props!.onDidFinishRenderingFrame, native.props!.onDidFinishRenderingFrameFully].map((h) => typeof h);
    expect(frames()).toEqual(["function", "function"]);
    // nobody waiting: the frames are not sent across the bridge
    r.rerender(<NativeMap {...base({ fit })} />);
    await act(async () => {});
    expect(frames()).toEqual(["undefined", "undefined"]);
  });
  it("queries nothing until the map has drawn (Android SIGSEGVs in MapRenderer::actor() before that)", async () => {
    native.holdRender = true;
    const press = vi.fn();
    const seen = vi.fn();
    answer = () => [{ id: "311274" }];
    render(<NativeMap {...base({ data: undefined, highlight: undefined, onPressFeature: press, onVisible: seen })} />);
    await waitFor(() => expect(native.props).toBeTruthy());
    PLATFORMS.native.tap(100, 200, -122.3, 49.1);
    act(() => { cameraFrame({ center: [-122, 49], zoom: 9 }); });     // the camera moving before the first idle
    await act(async () => {});
    expect({ queries: log.filter((l) => l.startsWith("query")), press: press.mock.calls.length,
             seen: seen.mock.calls.length }).toEqual({ queries: [], press: 0, seen: 0 });
    // the first full render (the first idle) opens the gate, and reports what is on screen
    act(() => { idle(); });
    await waitFor(() => expect(seen.mock.calls).toEqual([[[311274]]]));
  });
  it("sends no feature-state until the map has drawn (Android SIGSEGVs in MapRenderer::actor() from setFeatureState)", async () => {
    native.holdRender = true;
    render(<NativeMap {...base()} />);
    await waitFor(() => expect(native.props).toBeTruthy());
    await act(async () => {});
    expect(log).toEqual([]);
    act(() => { idle(); });
    // (the water copy's mirrored writes, T175, are not the atlas's: `atlasLog`)
    await waitFor(() => expect(atlasLog().sort()).toEqual([
      'set atlas/stream number:311274 {"other":12}', 'set atlas/lake number:1566515 {"other":"sheet"}',
      ...selected(311274, true)].sort()));
  });
  it("asks what is on screen once per camera move: our own feature-state redraw asks nothing", async () => {
    const seen = vi.fn();
    answer = () => [{ id: "5" }, { id: "6" }];
    render(<NativeMap {...base({ data: undefined, highlight: undefined, onVisible: seen })} />);
    await waitFor(() => expect(seen.mock.calls).toEqual([[[5, 6]]]));
    const queries = () => log.filter((l) => l.startsWith("query viewport")).length;
    const before = queries();
    // the map redraws (status colours landed) and is idle again: no camera moved, so no query and no report
    act(() => { idle(); });
    await act(async () => {});
    expect(queries()).toBe(before);
    answer = () => [{ id: "7" }];
    PLATFORMS.native.settle();
    await waitFor(() => expect(seen.mock.calls).toEqual([[[5, 6]], [[7]]]));
    expect(queries()).toBe(before + 1);
  });
  it("(T826) a NEW listener is told what is on screen, though the set is the one the last listener heard (Map → Conditions)", async () => {
    // the Map tab zoomed in hands the map its read-ahead (`regsPrefetch.onVisible`); the Conditions tab its legend's
    // (`noteVisible`). Same camera, same sections: the legend was never told, and the bar under the Conditions map had no
    // marks and no count until a pan (iPhone, owner 2026-11-16: "the current conditions view doesnt show the bar")
    const prefetch = vi.fn(), legend = vi.fn();
    answer = () => [{ id: "5" }, { id: "6" }];
    const r = render(<NativeMap {...base({ data: undefined, highlight: undefined, onVisible: prefetch })} />);
    await waitFor(() => expect(prefetch.mock.calls).toEqual([[[5, 6]]]));
    r.rerender(<NativeMap {...base({ data: undefined, highlight: undefined, onVisible: legend })} />);
    await waitFor(() => expect(legend.mock.calls).toEqual([[[5, 6]]]));
    // and the same listener again (a re-render) asks nothing more
    const queries = () => log.filter((l) => l.startsWith("query viewport")).length;
    const before = queries();
    r.rerender(<NativeMap {...base({ data: undefined, highlight: undefined, onVisible: legend })} />);
    await act(async () => {});
    expect(queries()).toBe(before);
    expect(legend.mock.calls).toEqual([[[5, 6]]]);
  });
  it("(T348) a move's rest and its full render are one idle on Mapbox: the move is asked once, and not again when the settle's own wait runs out", async () => {
    const seen = vi.fn();
    answer = () => [{ id: "5" }];
    render(<NativeMap {...base({ data: undefined, highlight: undefined, onVisible: seen })} />);
    await waitFor(() => expect(seen.mock.calls).toEqual([[[5]]]));
    const queries = () => log.filter((l) => l.startsWith("query viewport")).length;
    const before = queries();
    answer = () => [{ id: "8" }];
    vi.useFakeTimers();
    try {
      act(() => { settleAt({ center: [-121, 50], zoom: 10, userInteraction: true }); });
      // the settle's own ask (T348's, for a rest that draws no full render) runs out
      await act(async () => { vi.advanceTimersByTime(800); });
    } finally { vi.useRealTimers(); }
    await waitFor(() => expect(seen.mock.calls).toEqual([[[5]], [[8]]]));
    await act(async () => {});
    expect(queries()).toBe(before + 1);
  });
  it("a status value already on a feature is not sent again (one bridge call per feature, per value)", async () => {
    const r = render(<NativeMap {...base({ highlight: undefined })} />);
    await waitFor(() => expect(log.filter((l) => l.startsWith("set")).length).toBe(2));
    log.length = 0;
    // the same statuses, as a new object (every settle re-sends the visible set), plus one new section
    r.rerender(<NativeMap {...base({ highlight: undefined,
                                     data: { ...DATA, stream: { ...DATA.stream, 42: { other: 1 } } } })} />);
    await waitFor(() => expect(log).toEqual(['set atlas/stream number:42 {"other":1}']));
  });
  it("the basin field (keyed by basin_id, no MVT id) goes into the style, never to feature-state", async () => {
    const basin = { "B-1": { standing: 30 } };
    const r = render(<NativeMap {...base({ view: "conditions", modes: { stream: "standing", basin: "standing" },
                                           highlight: undefined, data: { basin } })} />);
    await waitFor(() => expect(native.props).toBeTruthy());
    await act(async () => {});
    const fill = () => JSON.stringify((native.props!.mapStyle as { layers: { id: string; paint?: unknown }[] })
      .layers.find((l) => l.id === "basin")!.paint);
    expect(fill()).toContain('["literal",{"B-1":30}]');
    expect(log.filter((l) => l.includes("basin"))).toEqual([]);
    r.rerender(<NativeMap {...base({ view: "conditions", modes: { stream: "standing", basin: "standing" },
                                     highlight: undefined, data: { basin: { "B-1": { standing: 70 } } } })} />);
    await waitFor(() => expect(fill()).toContain('["literal",{"B-1":70}]'));
  });
  it("draws the web's scale bar — metric, at the TOP under the day chip, no box — not the binding's (T424, T1464)", async () => {
    const r = render(<NativeMap {...base()} />);
    await waitFor(() => expect(native.props).toBeTruthy());
    // (T1464) the scale stands under the day chip (`scaleAt`), the logo and the printed words in the row at the foot
    const scale = getComputedStyle(r.getByLabelText("scale"));
    expect([scale.left, scale.right, scale.top]).toEqual([`${scaleAt(0).left}px`, "auto", `${scaleAt(0).top}px`]);
    // the binding's own scale bar is off
    expect(native.props!.scaleBarEnabled).toBe(false);
    // z9 at 49°N: 92 px ≈ 9.2 km → "5 km" (`metricScale`), and it follows the camera
    expect(r.getByLabelText("scale").textContent).toBe("5 km");
    act(() => { settleAt({ center: [-122, 49], zoom: 14 }); });
    expect(r.getByLabelText("scale").textContent).toBe("200 m");
    r.rerender(<NativeMap {...base({ bare: true })} />);
    expect(r.queryByLabelText("scale")).toBeNull();
    expect(r.queryByTestId("map-credits")).toBeNull();
  });
  it("(T418) a style asset that would not load (the map's `onMapLoadingError`) is REPORTED once per asset; a tile is not one", async () => {
    const sent: unknown[] = [];
    const undo = setFailureSink((e) => sent.push(e));
    try {
      render(<NativeMap {...base({ data: undefined, highlight: undefined })} />);
      await waitFor(() => expect(native.props).toBeTruthy());
      const fail = native.props!.onMapLoadingError as (e: { error: string; type?: string; sourceId?: string; tileId?: string }) => void;
      // each asset kind, twice over: one report per asset
      const errors = [{ type: "source", sourceId: "outside", error: "not found" }, { type: "sprite", error: "HTTP 404" },
                      { type: "glyphs", error: "HTTP 404" }];
      act(() => { for (const e of [...errors, ...errors]) fail(e); });
      // an imagery tile that would not load (an offline phone's, by design): not a style asset
      act(() => { fail({ type: "tile", sourceId: "imagery", tileId: "9/81/172", error: "offline" }); });
      expect(sent.map((e) => (e as Error).message)).toEqual([
        "map: a style asset failed to load (source:outside): Failed to load source outside: not found",
        "map: a style asset failed to load (sprite): Failed to load sprite: HTTP 404",
        "map: a style asset failed to load (glyphs:?): Failed to load glyph range ? for font stack ?: HTTP 404",
      ]);
    } finally { undo(); }
  });
  it("reports where the camera settled, read off the event before anything else", async () => {
    const moved = vi.fn();
    render(<NativeMap {...base({ data: undefined, highlight: undefined, onMoved: moved })} />);
    await waitFor(() => expect(native.props).toBeTruthy());
    const at = { lon: -122, lat: 49, zoom: 9, bounds: [-123, 48, -121, 50] };
    // the first idle reports the camera the map starts at
    expect(moved.mock.calls).toEqual([[at]]);
    PLATFORMS.native.settle();
    expect(moved.mock.calls).toEqual([[at], [at]]);
  });
  it("frames a subject: a fit moves the camera to the box, once per key", async () => {
    const fit = { key: "a", bbox: [-123, 49, -122, 50] as const };
    const r = render(<NativeMap {...base({ data: undefined, highlight: undefined, fit })} />);
    const sent = () => (native.easeOpts ?? []) as { center: number[]; zoom: number }[];
    await waitFor(() => expect(sent().length).toBe(1));
    // (T929) the box's Mercator centre (north of the degrees' middle), at the zoom that frames 1° in 304 px (z7.74)
    expect([...sent()[0]!.center.map((v) => Math.round(v * 1e4) / 1e4), Math.round(sent()[0]!.zoom * 100) / 100])
      .toEqual([-122.5, 49.5026, 7.74]);
    r.rerender(<NativeMap {...base({ data: undefined, highlight: undefined, fit: { ...fit } })} />);
    await act(async () => {});
    expect(sent().length).toBe(1);
    expect(log.filter((l) => l.startsWith("fit"))).toEqual([]);
  });
  it("(T287) a new status index with the same day's profiles (an applied update) swaps no style", async () => {
    const index = (): StatusIndex => ({
      handles: "0".repeat(16), reachDigest: "0".repeat(16), sections: 2, waters: 0, profiles: 2,
      profileOf: (s) => ({ 10: 0, 11: 1 } as Record<number, number>)[Number(s)] ?? null,
      profileCodeOn: (p) => (p === 0 ? "closed" : "own"), codeOn: () => "base", waterCodeOn: () => "base",
    });
    const day = new Date(2026, 5, 1);
    const r = render(<NativeMap {...base({ status: { index: index(), day } })} />);
    await waitFor(() => expect(JSON.stringify(native.props?.mapStyle)).toContain("closed"));
    const style1 = native.props!.mapStyle;
    r.rerender(<NativeMap {...base({ status: { index: index(), day } })} />);
    await act(async () => {});
    expect(native.props!.mapStyle).toBe(style1);
  });
  it("new gauge readings go to the style's own gauges source, not a style swap", async () => {
    const g1 = '{"type":"FeatureCollection","features":[]}';
    const g2 = '{"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"Point","coordinates":[-122,49]},"properties":{"label":"1 m³/s"}}]}';
    const r = render(<NativeMap {...base({ gauges: g1 })} />);
    await waitFor(() => expect(native.props).toBeTruthy());
    const style1 = native.props!.mapStyle;
    r.rerender(<NativeMap {...base({ gauges: g2 })} />);
    await act(async () => {});
    expect({ same: native.props!.mapStyle === style1, data: native.geojson.gauges })
      .toEqual({ same: true, data: JSON.parse(g2) });
  });
});

/**
 * (T674) A SPOT OFF THE MAP IS NOT IN THE ACCESSIBILITY TREE. Each mark has a 1 px button for a screen reader (T316); it
 * was there for EVERY saved spot wherever the camera was, so with the map on Coquitlam a reader still reached "Open spot
 * <a spot at Hope>" at the map's corner (emulator, T603: `spot-mark:spot:…` bounds [0,136][3,139]). Only the marks the
 * camera holds have one, on both maps, and it follows the camera.
 */
describe("T674 a spot's button only while its mark is on the map (native; the web draws no spot, T1424)", () => {
  const HERE = { id: "s1", lat: 49, lon: -122, title: "Tamihi run" };
  /** 0.56 degrees east at zoom 9: about 408 px from the middle of a 400 px map. */
  const HOPE = { id: "s2", lat: 49, lon: -121.44, title: "Hope bar" };
  const spots = { points: [HERE, HOPE], selected: null, onOpen: () => {}, onList: () => {},
                  colours: { mark: colour("light", "color.ui.spot"), ground: colour("light", "color.ui.spot-ground") } };
  const said = () => screen.queryAllByRole("button").map((b) => b.getAttribute("aria-label")).filter((l) => l?.includes("spot"));
  const moveTo = (lon: number, lat: number) => {
    act(() => { settleAt({ center: [lon, lat], zoom: 9, userInteraction: true }); });
  };

  it("the mark the camera holds is said; the one off the map is not, until the camera goes there", async () => {
    const M = PLATFORMS.native.Map;
    render(<M {...base({ data: undefined, highlight: undefined, spots })} />);
    await waitFor(() => expect(native.props).toBeTruthy());
    // before the map knows its own size nothing is said to be on it
    expect(said()).toEqual([]);
    act(() => { (native.props!.onLayout as (e: unknown) => void)({ nativeEvent: { layout: { width: 400, height: 800 } } }); });
    await waitFor(() => expect(said()).toEqual(["Open spot Tamihi run"]));
    moveTo(HOPE.lon, HOPE.lat);
    await waitFor(() => expect(said()).toEqual(["Open spot Hope bar"]));
  });

  it("(T1424) further out than zoom 9 nothing is drawn or said, unless the map is a water's own (`ownMap`)", async () => {
    const M = PLATFORMS.native.Map;
    const at5 = { initial: { lon: -122, lat: 49, zoom: 5 } };
    const saidAt = async (own: boolean) => {
      render(<M {...base({ data: undefined, highlight: undefined, ...at5, spots: { ...spots, points: [HERE], ...(own ? { ownMap: true as const } : {}) } })} />);
      await waitFor(() => expect(native.props).toBeTruthy());
      act(() => { (native.props!.onLayout as (e: unknown) => void)({ nativeEvent: { layout: { width: 400, height: 800 } } }); });
      const out = said();
      cleanup();
      return out;
    };
    expect([await saidAt(false), await saidAt(true)]).toEqual([[], ["Open spot Tamihi run"]]);
  });
});

/** (T1424, owner 2026-12-05: spot features are phone-only) THE WEB MAP DRAWS NO SPOT: handed spots, it makes no button, no
 *  layer, no source, and a click on the place of one is the map's own click. */
describe("(T1424) the web map ignores spots", () => {
  it("handed a spot at zoom 14, it draws no spot button or source", async () => {
    const spots = { points: [{ id: "s1", lat: 49, lon: -122, title: "Tamihi run" }], selected: "s1", onOpen: () => {}, onList: () => {},
                    colours: { mark: colour("light", "color.ui.spot"), ground: colour("light", "color.ui.spot-ground") } };
    const M = PLATFORMS.web.Map;
    render(<M {...base({ data: undefined, highlight: undefined, initial: { lon: -122, lat: 49, zoom: 14 }, spots })} />);
    await act(async () => {});
    expect([screen.queryAllByRole("button").map((b) => b.getAttribute("aria-label")).filter((l) => l?.includes("spot")),
            document.querySelector("[data-spots]"), Object.keys(web.data).filter((k) => k === SPOT_SOURCE)])
      .toEqual([[], null, []]);
  });
});

/*
 * (T1154, T1155) THE PER-TILE IDS, pinned at the tile server's boundary so an engine change cannot drop them silently:
 * the server reports each atlas tile Mapbox requests with its ids (`onTileIds`, `native/mapbox/tileServer.ts`), driven
 * here as its native module sends the event.
 */
describe("(T1154) native: the tile server's per-tile ids", () => {
  /** Sections 10 and 11 read profiles 0 and 1; every other section is base (as in `one-engine.render.test.tsx`). */
  const STATUS = {
    index: {
      handles: "0".repeat(16), reachDigest: "0".repeat(16), sections: 2, waters: 0, profiles: 2,
      profileOf: (s) => ({ 10: 0, 11: 1 } as Record<number, number>)[Number(s)] ?? null,
      profileCodeOn: (p) => (p === 0 ? "closed" : "own"), codeOn: () => "base", waterCodeOn: () => "base",
    } satisfies StatusIndex,
    day: new Date(2026, 5, 1),
  };
  /** What the server sends per requested tile, as its native module emits it. */
  const tileIds = (e: { tag: number; z: number; x: number; y: number; layers?: Record<string, number[]> }) => {
    act(() => { for (const l of [...tileServerFake.listeners]) l(e); });
  };
  /** The tag the server gave the atlas archive: in the url of the style's atlas source. */
  const atlasTag = () => Number(/\/(\d+)\.json\?/.exec(
    (native.props!.mapStyle as { sources: { atlas: { url: string } } }).sources.atlas.url)![1]);
  const mounted = async (p: Partial<MapProps> = {}) => {
    render(<NativeMap {...base({ data: undefined, highlight: undefined, status: STATUS, ...p })} />);
    await waitFor(() => expect(native.watches!.length).toBeGreaterThan(0));
    await act(async () => { await new Promise((d) => setTimeout(d, 20)); });
    log.length = 0;
    return native.watches!.map((w) => [...w]);       // the watches the mount asked for
  };

  it("(T74) a tile's ids label its sections at once; another archive's tile labels nothing", async () => {
    const atMount = await mounted();
    const tag = atlasTag();
    // another archive's tile, with sections this map's tile does not carry: a lost tag filter labels them here
    tileIds({ tag: tag + 1000, z: 9, x: 90, y: 170, layers: { stream: [14], lake: [15] } });
    tileIds({ tag, z: 9, x: 81, y: 172, layers: { stream: [10, 11, 13], lake: [12] } });
    await waitFor(() => expect(atlasLog().length).toBeGreaterThanOrEqual(4));
    await act(async () => { await new Promise((d) => setTimeout(d, 20)); });
    // the attach asks for the tiles ONCE (a watch per render re-sent every tile's ids, T420)
    expect({ atMount, sent: atlasLog() }).toEqual({
      atMount: [["stream", "lake", "wetland"]],
      sent: ['set atlas/stream number:10 {"p":"p0"}', 'set atlas/stream number:11 {"p":"p1"}', 'set atlas/stream number:13 {"p":"b"}',
             'set atlas/lake number:12 {"p":"b"}'],
    });
  });
});
