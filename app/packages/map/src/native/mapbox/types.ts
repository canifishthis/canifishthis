/**
 * (T1154, T1433) WHAT THE PHONE MAP SEES OF THE MAPBOX BINDING: the handles over its elements (the map view, the camera,
 * the atlas source, the water copy's source, a clustered source), its events in the map's shapes, and the props of its
 * map element (`MapboxViewProps`). `../PhoneMap.tsx` and its hooks DECIDE; this folder (`View.tsx`, `handle.ts`, ...)
 * names the SDK and draws. The handles are slices, typed apart from the SDK, so `../renderer.ts` is driven by a recorder in
 * `parity.test.ts`.
 *
 * Only this folder names the SDK (`@rnmapbox/maps`) or React Native's device event bus (`app/layers.json`, the
 * `packages/map/src/native/mapbox` layer; `app/tools/check-boundaries.mjs`, the SDK rule). Before T1433 two engines
 * (MapLibre Native and Mapbox) sat behind one gateway, `native/engine.ts`; with one, the phone map imports this folder's
 * files directly.
 */
import type { RefObject } from "react";
import type { LayoutChangeEvent } from "react-native";
import type { NativeRefs } from "../renderer";
import type { HeldLayer, HoldSource } from "../../label-hold";
import type { MapProps } from "../../map-props";
import type { meData, mePaint } from "../../me";
import type { HoldStore } from "../labelHold";
import type { TileIdsEvent } from "../tile-hold";
import type { AtlasSource } from "../useColouring";

/** A feature as the map's queries hand it back. */
export interface QueriedFeature { id?: string | number; geometry?: unknown; properties?: Record<string, unknown> | null }
type Box = [[number, number], [number, number]];
/** The map view's handle: what is drawn under a box or on screen, the bounds, a place's point on screen. */
export interface MapViewHandle {
  queryRenderedFeatures(box: Box, options?: { layers?: string[] }): Promise<QueriedFeature[]>;
  queryRenderedFeatures(options?: { layers?: string[] }): Promise<QueriedFeature[]>;
  getBounds(): Promise<readonly number[]>;
  project(lngLat: [number, number]): Promise<readonly number[]>;
  /** (T1411) the [lon, lat] at a point of the map view (dp): where a dragged ring's finger is */
  unproject(point: [number, number]): Promise<readonly number[]>;
}
/** The camera's handle (`../renderer.ts` moves it). */
export type CameraHandle = NonNullable<ReturnType<NativeRefs["camera"]>>;
/**
 * The atlas vector source's handle: feature-state one by one (`../renderer.ts`) and per tile in batches
 * (`useColouring.ts`), and read back for the water copy.
 */
export type AtlasHandle = NonNullable<ReturnType<NativeRefs["atlas"]>> & AtlasSource & {
  getFeatureState(f: { id: string | number; sourceLayer: string }): Promise<Record<string, unknown> | null>;
};
/** The water copy's GeoJSON source handle (T175). */
export interface CopySourceHandle {
  setFeatureState(f: { id: string | number }, s: Record<string, unknown>): Promise<void>;
  removeFeatureState(f: { id: string | number }, key?: string): Promise<void>;
  removeFeatureState(): Promise<void>;
}
/** The element handles the phone map reads (`useMapRefs`), each null until the binding has mounted it. */
export interface MapRefs {
  map: RefObject<MapViewHandle | null>;
  camera: RefObject<CameraHandle | null>;
  copy: RefObject<CopySourceHandle | null>;
}

/** The per-tile ids (the colouring's tile source, `useColouring.ts`): the tile server's (`tiles.ts`). */
export interface TileFeed {
  /** How many tiles the server remembers sending (a repeat of one of them comes without its ids): `TileHold` keeps more. */
  sentMax: number;
  /** The tile event's own name, as a report about it says it (`TileServer.onTileIds`). */
  event: string;
  /** Listen for each atlas tile Mapbox requests, with its ids (or a repeat without them); returns the unsubscribe. */
  onTileIds(listener: (e: TileIdsEvent) => void): () => void;
}

/**
 * A press or a long press, as the binding reports it: its `nativeEvent` is read FIRST, before any
 * await — React Native recycles the event, and it is null afterwards (N1 §3).
 */
export type PressEvent = { nativeEvent: { point: [number, number] | { x: number; y: number };
                                           lngLat: [number, number] } | null };
/** The camera about to move, moving, or come to rest (its `nativeEvent` read first, as a press's). */
export type RegionEvent = { nativeEvent: { center?: [number, number]; zoom?: number; userInteraction?: boolean;
                                            bounds?: [number, number, number, number] } | null };
type Layers = readonly { id: string }[];
/** (T1332) a clustered GeoJSON source's options, fixed when the source is made */
type ClusterOptions = { cluster: boolean; clusterRadius: number; clusterMaxZoom: number; clusterProperties: Readonly<Record<string, unknown>> };

/**
 * THE MAP ELEMENT (`MapboxView`): every value and every handler is the phone map's; the binding draws them. A handler
 * left undefined is not listened for (a frame event costs a bridge call per frame).
 */
export interface MapboxViewProps {
  refs: MapRefs;
  /** The atlas source's handle, each time the binding attaches (or re-creates) it: the map's callback ref. */
  atlasAttached(r: AtlasHandle | null): void;
  style: MapProps["style"];
  onLayout(e: LayoutChangeEvent): void;
  /** The style, handed whole: a change is written to the layers where it can be, else a style swap (`useStyleJson.ts`). */
  mapStyle: unknown;
  /** The most device pixels per dp drawn; 0 is the device's own. */
  pixelRatio: number;
  /** How many zooms below the shown one are also loaded, as placeholders; -1 is the SDK's own. */
  prefetchDelta: number;
  initial: { center: [number, number]; zoom: number };
  /** (T1332) the camera held around an Info card's water (`MapProps.lockTo`); null: the province's bounds, the app's least zoom */
  lockTo: { readonly box: readonly [number, number, number, number]; readonly minZoom: number } | null;
  onPress(e: PressEvent): void;
  /** (T716) a still tap's lift, dp in the map view (`useStillTap`) */
  onTapUp?: (x: number, y: number) => void;
  /** ... and a finger down */
  onTouchDown?: () => void;
  onLongPress?: (e: PressEvent) => void;
  onRegionWillChange(e: RegionEvent): void;
  onRegionIsChanging?: (e: RegionEvent) => void;
  onRegionDidChange(e: RegionEvent): void;
  /** A frame drawn (tiles may be missing). */
  onFrame?: () => void;
  /** A frame drawn with every tile in. */
  onFrameFull?: () => void;
  onStyleLoaded(): void;
  /** (T2149) Another number when the sections are labelled anew (`NativeColouring.labelling`): the next look is loaded whole. */
  labelling: number;
  /** (T2149) A new look was written to the layers on the map: no style was loaded, so no feature-state was dropped. */
  onStylePatched(): void;
  /** (T2149) The SDK refused one of those writes: the look is being loaded whole instead. */
  onStyleRefused(e: unknown): void;
  /** The map drawn whole (Mapbox's idle): the first opens the query gate. */
  onRenderedFully(): void;
  onFail(): void;
  /** (T1431) where Mapbox's own logo sits ( `chrome.ts` `footRow`): its left and bottom margins */
  logoAt: { left: number; bottom: number };
  /**
   * (T1431) where Mapbox's own credit button (its (i)) sits: the 44 px press box's left and bottom margins; null:
   * none (a bare map with no credits).
   */
  attributionAt: { left: number; bottom: number } | null;
  /** (T876) the style's label layers adopted by id under their sources, and whether the hold hides them */
  held: { store: HoldStore; ids: Record<HoldSource, readonly string[]>; now: Record<HoldSource, readonly HeldLayer[]> };
  /** The generated images by name (`nativeImages`, the spots', the mark box). */
  images: Record<string, unknown>;
  gauges: GeoJSON.FeatureCollection;
  trace: unknown;
  tracePins: unknown;
  copy: unknown;
  circles: { data: unknown; layers: Layers };
  /** (T200) the stocked lakes' badges, and their groups far out in a clustered source with its handle */
  stocked: { data: unknown; layers: Layers; groups: { data: unknown; layers: Layers; cluster: { cluster: boolean; clusterRadius: number; clusterMaxZoom: number }; source: RefObject<ClusterSource | null> } };
  /** (T2198) the Conditions map's arrows, temperature labels and drops (`../../conditions-marks.ts`) */
  conditions: Record<"signs" | "temps" | "drops", { data: unknown; layers: Layers }>;
  /** (T2125) the lakes with a depth chart, one clustered source */
  charts: { data: unknown; layers: Layers; cluster: ClusterOptions; source: RefObject<ClusterSource | null> };
  me: { data: ReturnType<typeof meData>; look: ReturnType<typeof mePaint> };
  pins: { data: unknown; layer: unknown };
  spots: { data: unknown; layers: Layers };
  marks: { data: unknown; layers: Layers };
  /** (T1332) the Info card's marks: the reach line, the numbers, and the access marks in a clustered source; each clustered
   *  source's handle (`source`), asked how far to zoom in for a tapped cluster to split (owner 2026-11-30, C) */
  info: { reach: { data: unknown; layers: Layers }; numbers: { data: unknown; layers: Layers; cluster: ClusterOptions; source: RefObject<ClusterSource | null> };
          access: { data: unknown; layers: Layers; cluster: ClusterOptions; source: RefObject<ClusterSource | null> } };
  /** (T1411) the stretch of a river being chosen to save (`../corridorStretch.ts`): its own source, on top; null: none */
  stretch?: { data: unknown; layers: Layers } | null;
  /** (T1545) an unnamed reach's own line (`../litLine.ts`): its own source, under the stretch; null: none */
  lit?: { data: unknown; layers: Layers } | null;
}

/** A clustered source's handle: the zoom at which a cluster splits (the binding's `GeoJSONSourceRef`). */
export interface ClusterSource { getClusterExpansionZoom(clusterId: number): Promise<number> }

