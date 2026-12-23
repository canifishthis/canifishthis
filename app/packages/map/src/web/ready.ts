declare const __DEV__: boolean | undefined;
/**
 * WHEN A CALL CAN LAND on the web map (`WebMap.tsx` and its hooks in this folder): the protocol registered once, and
 * the waits for a style, a source or the first load — each a different event, for the reasons each says.
 */
import * as maplibregl from "maplibre-gl";
import { Protocol } from "pmtiles";
import { COPY_SOURCE } from "../water-copy";
import { glWorkerUrl } from "./glWorker";
import { ArchiveTable, archiveDecompress } from "./zstd";
import { setArchiveDecompress } from "../trace-geometry";

/** An empty source, so the gauge layers exist before the first feed tick arrives. */
export const EMPTY_FC = '{"type":"FeatureCollection","features":[]}';

/**
 * `pmtiles://` has to be registered on maplibre ONCE per page, not per map. Registering it
 * again on every mount leaks a protocol handler and, worse, the second one wins while the
 * first map is still using it.
 */
let registered = false;
/** …and GL's worker named before the first map starts it (`glWorker.ts`). */
export function registerPMTiles() {
  if (registered) return;
  maplibregl.setWorkerUrl(glWorkerUrl(maplibregl.getVersion()));
  // (T1445) every archive opens with `archiveDecompress`, so zstd tiles (compression 4) are read with the archive's own dictionary
  const protocol = new Protocol();
  protocol.tiles = new ArchiveTable();
  maplibregl.addProtocol("pmtiles", protocol.tile);
  // …and the overlays' own reads of the atlas (route lines, info marks: `trace-geometry.ts`) take the same decoder
  setArchiveDecompress(archiveDecompress);
  registered = true;
}

/**
 * The maps whose style has loaded once. `isStyleLoaded()` is ALSO false while tiles load (GL JS counts the sources),
 * but paint, layout and feature-state calls need only the style itself, which never unloads here (the style is set once
 * per map). Without this a zoom out to the basin field — a long tile burst, exactly when the basin standings arrive —
 * waited on a `styledata` that never came, and the field stayed blank (N2 review web walk).
 */
export const styledOnce = new WeakSet<maplibregl.Map>();
/** (T1681) The maps between a lost graphics context and the style put back: they have no style to call, and no second `load`. */
export const rebuilding = new WeakSet<maplibregl.Map>();

/**
 * Run `fn` once the route overlay's sources exist — now, almost always.
 *
 * NOT `whenStyled`: a GeoJSON source takes `setData` whenever it exists, and
 * `isStyleLoaded()` is false for as long as ANY tile is loading — a route map whose lines
 * arrived mid-burst waited for a `styledata` that a settled map never sends again, and the
 * route was never drawn (measured: the pins landed, the lines did not).
 */
export function whenTraced(m: maplibregl.Map, fn: () => void): () => void {
  if (m.getSource("trace")) { fn(); return () => {}; }
  const h = () => {
    if (!m.getSource("trace")) return;
    m.off("styledata", h);
    fn();
  };
  m.on("styledata", h);
  return () => { m.off("styledata", h); };
}

/**
 * Run `fn` now if this map's style has loaded ONCE, else on its `load` — for the look and the data. Not `whenStyled`:
 * its `isStyleLoaded()` also waits out every tile burst, and a `styledata` may never come; and not before `load`,
 * where the pill and hatches are added (adding them earlier raced the load handler: "gauge-pill already exists").
 */
export function afterLoad(m: maplibregl.Map, fn: () => void): () => void {
  if (styledOnce.has(m)) { fn(); return () => {}; }
  if (rebuilding.has(m)) {
    void m.once("style.load", fn);
    return () => { m.off("style.load", fn); };
  }
  void m.once("load", fn);   // MapLibre types once() as `this | Promise`: given a listener it returns the map
  return () => { m.off("load", fn); };
}

/** Run `fn` once the atlas source exists — the moment feature-state and paint calls can land on it. */
export function whenAtlas(m: maplibregl.Map, fn: () => void): () => void {
  if (m.getSource("atlas")) { fn(); return () => {}; }
  const h = () => {
    if (!m.getSource("atlas")) return;
    m.off("styledata", h);
    fn();
  };
  m.on("styledata", h);
  return () => { m.off("styledata", h); };
}
/** (T175) Run `fn` once the water copy's source exists — as `whenTraced`, for the same reason. */
export function whenCopy(m: maplibregl.Map, fn: () => void): () => void {
  if (m.getSource(COPY_SOURCE)) { fn(); return () => {}; }
  const h = () => {
    if (!m.getSource(COPY_SOURCE)) return;
    m.off("styledata", h);
    fn();
  };
  m.on("styledata", h);
  return () => { m.off("styledata", h); };
}

/** Development only: where the colouring's cost is recorded, for the colour-latency measurements. */
type ColourCost = { t: number; ms: number; calls: number; kind: string };
export const devCost = (c: ColourCost) => {
  if (typeof __DEV__ !== "undefined" && __DEV__)
    ((globalThis as { __colourCost?: ColourCost[] }).__colourCost ??= []).push(c);
};
/** Development only: take the public route even where GL's internals are there — to measure what it costs. */
export const forcePublic = () => typeof __DEV__ !== "undefined" && __DEV__
  && (globalThis as { __colourPublic?: boolean }).__colourPublic === true;
