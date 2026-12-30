/**
 * (T1155) THE MAPBOX BINDING'S ELEMENTS AS THE SHELL'S HANDLES (`MapRefs`, `AtlasHandle`, `ClusterSource`,
 * `./types.ts`). MapLibre's binding hands the shell refs that already have the handles' shapes; `@rnmapbox/maps` puts
 * every map call on the MAP VIEW (`setFeatureState(id, state, sourceId, sourceLayerId)`, `queryRenderedFeaturesInRect`,
 * `querySourceFeatures(sourceId, …)`), so each handle here is a small adapter over the map view's ref (and the camera's,
 * and a clustered source's). What differs, all of it here:
 *
 *   a box          the shell's `[[x1, y1], [x2, y2]]` (dp) is Mapbox's `[top, left, bottom, right]`. Android reads it in
 *                  that order and iOS as `[top, right, bottom, left]`, both through min/max of the two x and the two y,
 *                  so `[y1, x1, y2, x2]` is the same rectangle on both (RNMBXMapView.kt / .swift, 10.3.19).
 *   bounds         `getVisibleBounds()` is `[[east, north], [west, south]]`; the shell's `[w, s, e, n]`.
 *   a feature id   a string on the bridge (`featureId: string`); the shell's number is sent as its decimal text, the id
 *                  Mapbox gives a vector tile feature. Ids come back from a query as strings on Android (`sectionIdOf`).
 *   no batch       Mapbox has no `setFeatureStates`: a burst is one `setFeatureState` per section, all sent at once and
 *                  awaited together, and with the colour probe on (`EXPO_PUBLIC_COLOUR_PROBE`) each burst's count and
 *                  time are logged (`../probe.ts` `burstProbe`), so a whole-province pass can be timed on a phone.
 *   clear a layer  Mapbox removes feature-state only per feature (`removeFeatureState(id, key, …)`). The handle keeps
 *                  the ids it has set per source-layer (and on the water copy) and removes each: what it set, it can
 *                  clear. (A style swap drops every state on the map; an id kept from before one is removed again
 *                  harmlessly.)
 *   a new look     (T2151) while Temp's colours, written to the layers, are taken in, the atlas's feature-state waits (`lookWait.ts`).
 *   the tag        the atlas handle's `nativeTag()` is the atlas ARCHIVE's tag on the tile server (the tile events'
 *                  `tag`, `tiles.ts`), read from the url of the style's atlas source, not a view's.
 *   a gone map     a call after the map view is gone is dropped, as `../goneView.ts` drops a call to a view known
 *                  gone; a call before it exists is the binding's (it queues it until the view is there).
 */
import { useRef, type RefObject } from "react";
import type { Camera, MapView, ShapeSource } from "@rnmapbox/maps";
import type { ClusterSource, AtlasHandle, CameraHandle, CopySourceHandle, QueriedFeature, MapViewHandle, MapRefs } from "./types";
import { burstProbe } from "../probe";
import { panProbe } from "../panProbe";
import { COPY_SOURCE } from "../../water-copy";
import type { LookWait } from "./lookWait";
import { tileServer } from "./tileServer";

type Box = [[number, number], [number, number]];
type State = Record<string, string | number | boolean>;
const ATLAS = "atlas";

/** The binding's own refs, beside the shell's handles: `View.tsx` fills both. */
export interface MapboxRefs extends MapRefs {
  view: RefObject<MapView | null>;
  cam: RefObject<Camera | null>;
}

export function useMapRefs(): MapRefs {
  const view = useRef<MapView | null>(null);
  const cam = useRef<Camera | null>(null);
  const map = useRef<MapViewHandle | null>(null);
  const camera = useRef<CameraHandle | null>(null);
  const copy = useRef<CopySourceHandle | null>(null);
  const refs: MapboxRefs = { view, cam, map, camera, copy };
  return refs;
}

/** The same refs, handed back to `View.tsx`: they are the ones `useMapRefs` made. */
export const bindingRefs = (refs: MapRefs): MapboxRefs => refs as MapboxRefs;

const features = (fc: GeoJSON.FeatureCollection | undefined): QueriedFeature[] =>
  (fc?.features ?? []) as QueriedFeature[];

/** The shell's map handle over the map view. */
export function mapHandle(v: MapView): MapViewHandle {
  const query = (box: Box | null, layers: string[] | undefined) => v.queryRenderedFeaturesInRect(
    box ? [box[0][1], box[0][0], box[1][1], box[1][0]] : [], [], layers ?? null).then(features);
  return {
    queryRenderedFeatures: ((a?: Box | { layers?: string[] }, b?: { layers?: string[] }) =>
      Array.isArray(a) ? query(a, b?.layers) : query(null, a?.layers)) as MapViewHandle["queryRenderedFeatures"],
    getBounds: async () => {
      const [ne, sw] = await v.getVisibleBounds();
      return [sw[0]!, sw[1]!, ne[0]!, ne[1]!];
    },
    project: (lngLat) => v.getPointInView(lngLat),
    unproject: (point) => v.getCoordinateFromView(point),
  };
}

/** The camera handle (`../renderer.ts` moves it) over the binding's camera: every move eased. */
export function cameraHandle(c: Camera): CameraHandle {
  return {
    fitBounds: ([w, s, e, n], o) => {
      const p = o.padding as number | { top: number; right: number; bottom: number; left: number } | undefined;
      const pad = typeof p === "number" ? { top: p, right: p, bottom: p, left: p } : p;
      c.setCamera({
        bounds: { ne: [e, n], sw: [w, s], ...(pad ? { paddingTop: pad.top, paddingRight: pad.right,
                                                       paddingBottom: pad.bottom, paddingLeft: pad.left } : {}) },
        animationDuration: o.duration as number | undefined, animationMode: "easeTo",
      });
    },
    easeTo: ({ center, zoom, duration }) =>
      c.setCamera({ centerCoordinate: center, zoomLevel: zoom, animationDuration: duration, animationMode: "easeTo" }),
  };
}

/** Every call of a burst has been answered: the first refusal is the burst's, as `Promise.all` has it, but told after the last answer. */
function refused(all: PromiseSettledResult<unknown>[]): void {
  const no = all.find((r) => r.status === "rejected");
  if (no) throw (no as PromiseRejectedResult).reason;
}

/** The ids a handle has set feature-state on, per source-layer ("" for a source with none), to clear them later. */
class Worn {
  private by = new Map<string, Set<string>>();
  add(layer: string, id: string): void {
    let s = this.by.get(layer);
    if (!s) this.by.set(layer, s = new Set());
    s.add(id);
  }
  /** Every id kept for `layer`, forgotten as it is handed back. */
  take(layer: string): string[] {
    const s = this.by.get(layer);
    this.by.delete(layer);
    return s ? [...s] : [];
  }
}

/** The water copy's GeoJSON source (T175) by its id, through the map view. */
export function copyHandle(view: () => MapView | null): CopySourceHandle {
  const worn = new Worn();
  const removeAll = async () => {
    const v = view();
    const ids = worn.take("");
    if (v) await Promise.all(ids.map((id) => v.removeFeatureState(id, null, COPY_SOURCE)));
  };
  return {
    setFeatureState: async (f, s) => {
      const v = view();
      if (!v) return;
      worn.add("", String(f.id));
      await v.setFeatureState(String(f.id), s as State, COPY_SOURCE);
    },
    removeFeatureState: ((f?: { id: string | number }, key?: string) => {
      if (!f) return removeAll();
      const v = view();
      return v ? v.removeFeatureState(String(f.id), key ?? null, COPY_SOURCE) : Promise.resolve();
    }) as CopySourceHandle["removeFeatureState"],
  };
}

/**
 * The atlas source's handle (the shell's `atlasAttached`): feature-state one by one and per burst, the source's
 * features, the tile server's watch and tag. `atlasUrl()` is the style's atlas source url now (`View.tsx`).
 */
export function atlasHandle(view: () => MapView | null, atlasUrl: () => string | undefined, look: LookWait): AtlasHandle {
  const worn = new Worn();
  const set = (v: MapView, layer: string, id: string, s: Record<string, unknown>) => {
    worn.add(layer, id);
    return v.setFeatureState(id, s as State, ATLAS, layer);
  };
  /** the map view to write feature-state to, once no written look is being taken in; null: not to be sent (the map is gone, or a load dropped it) */
  const ready = async (): Promise<MapView | null> => {
    while (look.waits) if (!await look.turn()) return null;
    return view();
  };
  const tag = () => {
    const url = atlasUrl();
    try {
      if (url === undefined) throw new Error("map: the style has no atlas source (Mapbox engine)");
      return tileServer.tagOf(url);
    } catch (e) {
      // (T1155 trial) the colouring skips its tile watch quietly when the tag cannot be had: say why on a probe build
      if (panProbe.on()) console.log(`[tiles] no atlas tag: ${(e as Error).message}`);
      throw e;
    }
  };
  return {
    setFeatureState: async (f, s) => {
      const v = look.waits ? await ready() : view();
      if (!v) return;
      // a tapped river's one label too; `finally`: one refused does not leave the others in the last look's colours
      try { await set(v, f.sourceLayer, String(f.id), s); } finally { look.labelled(); }
    },
    removeFeatureState: async (f, key) => {
      const v = look.waits ? await ready() : view();
      if (!v) return;
      const ids = f.id === undefined ? worn.take(f.sourceLayer) : [String(f.id)];
      if (!ids.length) return;
      try { await Promise.allSettled(ids.map((id) => v.removeFeatureState(id, key ?? null, ATLAS, f.sourceLayer))).then(refused); } finally { look.labelled(); }
    },
    getFeatureState: async (f) => {
      const v = view();
      return v ? v.getFeatureState(String(f.id), ATLAS, f.sourceLayer) : null;
    },
    querySourceFeatures: async ({ sourceLayer, filter }) => {
      const v = view();
      return v ? features(await v.querySourceFeatures(ATLAS, (filter ?? []) as never, [sourceLayer])) : [];
    },
    // NO BATCH IN MAPBOX: one call per section, sent together, timed per burst for the probe
    setFeatureStates: async (layer, ids, states) => {
      const v = look.waits ? await ready() : view();
      if (!v) return;
      const t0 = performance.now();          // a duration, not a time of day: the frame timer
      try { await Promise.allSettled(ids.map((id, i) => set(v, layer, id, states[i]!))).then(refused); } finally { if (ids.length) look.labelled(); }
      burstProbe("mapbox", layer, ids.length, performance.now() - t0);
    },
    watchTiles: (layers) => tileServer.watch(tag(), layers),
    nativeTag: tag,
  };
}

/** A clustered source's handle: Mapbox asks for the cluster as a feature (its `cluster_id`), not by its id alone. */
export function clusterHandle(s: ShapeSource): ClusterSource {
  return {
    getClusterExpansionZoom: (clusterId) => s.getClusterExpansionZoom({
      type: "Feature", geometry: { type: "Point", coordinates: [0, 0] }, properties: { cluster: true, cluster_id: clusterId },
    }),
  };
}
