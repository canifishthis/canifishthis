/**
 * (T1155) THE MAPBOX ENGINE'S MAP: `../maplibre/View.tsx`'s tree, element for element, in `@rnmapbox/maps` 10.3's
 * spelling. The shell decides every value and every handler (`EngineViewProps`, `../engine.ts`); this file names the
 * binding's elements and props and turns its events into the shell's shapes, nothing else.
 *
 * THE STYLE is handed whole as `styleJSON` (a change is a style swap, as on MapLibre). A source the style declares is
 * ADOPTED (`existing`): never handed the data it was mounted with, only later changes (`RNMBXShapeSource.addToMap`: the
 * same rule as MapLibre's binding, T831). A source the style does not declare is made by its element. The label layers
 * the hold adopts are `existing` symbol layers that set only their visibility (`HeldLabels.tsx`). Runtime layers come as
 * style-spec objects (`SpecLayer.tsx`).
 *
 * THE EVENTS, onto the shell's:
 *   press, long press   `onPress` / `onLongPress` (a GeoJSON point with `screenPointX/Y` in dp) -> `EnginePress`.
 *   still tap (lift)    NONE: Mapbox has no event at a tap's lift, so `onTapUp` is never sent. The shell then says what a
 *                       tap opens when the click lands (after the double-tap wait), not at the finger's lift (T716).
 *   camera              Mapbox v11's `onCameraChanged` (every camera frame) and `onMapIdle` (at rest, every tile in, no
 *                       animation): the first change after a rest is `onRegionWillChange`, each change
 *                       `onRegionIsChanging`, the next idle `onRegionDidChange` (and the very first idle, the initial
 *                       camera's, as MapLibre reports it). `userInteraction`: any change of the movement made under a
 *                       gesture (`gestures.isGestureActive`). The binding's own will/did events differ by platform
 *                       (Android sends "will" only for a gesture), so they are not used. `onCameraChanged` is listened to
 *                       always (a bridge event per camera frame): "will change" needs it.
 *   frames              a frame drawn: `onDidFinishRenderingFrame` (iOS, a partial frame) and
 *                       `onDidFinishRenderingFrameFully` (iOS: a full frame; Android sends this one for EVERY frame,
 *                       whatever was drawn: RNMBXMapView.kt), so both are `onFrame`. "Every tile in" is only known at
 *                       idle: `onFrameFull` and `onRenderedFully` (the shell's query gate) both come at `onMapIdle`. The
 *                       binding's `onDidFinishRenderingMapFully` is never sent by it on either platform (10.3.19).
 *   style, failure      `onDidFinishLoadingStyle`; `onMapLoadingError`: a style failure is `onFail`, a sprite, glyph or
 *                       source failure goes to the style-asset watch (`log.ts`), a tile failure to neither (as MapLibre's).
 * NOT CARRIED (MapLibre's patched props with no Mapbox counterpart): `maxPixelRatio` (T448: Mapbox draws at the device's
 * own density) and `prefetchZoomDelta` (T401: the SDK's own default). The binding's logo, attribution and scale bar are
 * off: the credits and the scale are the shell's, and today's style draws no Mapbox data. (Mapbox's terms want its logo
 * and attribution on any map that draws Mapbox tiles: the trial's satellite layer must turn them on.)
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { CAMERA_BOUNDS, CAMERA_MAX_ZOOM, MIN_ZOOM } from "@app/core";
import { Camera, CircleLayer, Images, MapView, ShapeSource, VectorSource, type MapState } from "@rnmapbox/maps";
import { mapboxMapGestures } from "../../gestures";
import { SALMON_CIRCLE_BEFORE, SALMON_CIRCLE_SOURCE } from "../../salmon-circles";
import { SPOT_SOURCE } from "../../spot-marks";
import { MARK_SOURCE, PIN_SOURCE } from "../../point-marks";
import { COPY_SOURCE } from "../../water-copy";
import { ME_SOURCE } from "../../me";
import { TRACE_PINS_SOURCE, TRACE_SOURCE } from "../../trace-overlay";
import { INFO_ACCESS_SOURCE, INFO_NUMBER_SOURCE, INFO_REACH_SOURCE } from "../../info-marks";
import { REGION_LABEL_DATA, REGION_LABEL_SOURCE, TOWN_DATA, TOWN_SOURCE } from "../../look-a";
import type { ClusterSource, EnginePress, EngineRegion, EngineViewProps } from "../engine";
import { atlasHandle, bindingRefs, cameraHandle, clusterHandle, copyHandle, mapHandle } from "./handle";
import { HeldLabels } from "./HeldLabels";
import { SpecLayer, specStyle, type Spec } from "./SpecLayer";
import { mapLoadingError, type MapLoadingError } from "./log";
import { tokenReady, tokenSet } from "./setup";

type Pos = [number, number];
/** `CAMERA_BOUNDS` (`[[w, s], [e, n]]`) as the binding's `{ ne, sw }`. */
const MAX_BOUNDS = { ne: [CAMERA_BOUNDS[1][0], CAMERA_BOUNDS[1][1]] as Pos, sw: [CAMERA_BOUNDS[0][0], CAMERA_BOUNDS[0][1]] as Pos };
const GESTURES = mapboxMapGestures();

/** A press as the binding reports it, as the shell reads one. */
const pressOf = (f: GeoJSON.Feature<GeoJSON.Point, { screenPointX: number; screenPointY: number }>): EnginePress =>
  ({ nativeEvent: { point: [f.properties.screenPointX, f.properties.screenPointY],
                    lngLat: [f.geometry.coordinates[0]!, f.geometry.coordinates[1]!] } });

/** The camera as the binding reports it, as the shell reads a region. */
const regionOf = (s: MapState, userInteraction: boolean): EngineRegion => {
  const { center, zoom, bounds: { ne, sw } } = s.properties;
  return { nativeEvent: { center: [center[0]!, center[1]!], zoom, userInteraction, bounds: [sw[0]!, sw[1]!, ne[0]!, ne[1]!] } };
};

/** The shell's generated images (`nativeImages`: `{ source: { uri, scale }, stretchX?, stretchY?, content? }`) as the binding's entries. */
function imageEntries(images: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(images).map(([name, v]) => {
    const { source, ...rest } = v as { source: { uri: string; scale?: number } } & Record<string, unknown>;
    return [name, { image: { uri: source.uri, scale: source.scale }, scale: source.scale, ...rest }];
  }));
}

/**
 * THE TOKEN GATE: an empty view of the map's size until the SDK holds the token (`./setup` `tokenSet`), then the map.
 * Mounting `MapView` before that throws on Android (rnmapbox sets the token on a later UI-thread turn).
 */
export function EngineView(props: EngineViewProps) {
  const [ready, setReady] = useState(tokenReady);
  useEffect(() => {
    if (ready) return;
    let live = true;
    void tokenSet.then(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, [ready]);
  return ready ? <MapboxView {...props} /> : <View style={[{ flex: 1 }, props.style]} onLayout={props.onLayout} />;
}

function MapboxView({ refs, atlasAttached, style, onLayout, mapStyle, initial,
                             onPress, onLongPress, onRegionWillChange, onRegionIsChanging, onRegionDidChange,
                             onFrame, onFrameFull, onStyleLoaded, onRenderedFully, onFail,
                             held: { store: hold, ids: adopted, now: heldNow }, images, gauges: gaugeData, trace, tracePins,
                             copy: copyData, circles: { data: circleJson, layers: circleLook },
                             me: { data: meJson, look: meLook }, pins: { data: pinJson, layer: pinLook },
                             spots: { data: spotJson, layers: spotLook }, marks: { data: markJson, layers: markLook },
                             info, lockTo }: EngineViewProps) {
  const binding = bindingRefs(refs);
  const styleJSON = useMemo(() => JSON.stringify(mapStyle), [mapStyle]);
  const declared = useMemo(() => new Set(Object.keys((mapStyle as { sources?: object } | null)?.sources ?? {})), [mapStyle]);
  /** the style's atlas source url now: the archive whose tag the atlas handle answers (`handle.ts`) */
  const atlasUrl = useRef<string | undefined>(undefined);
  atlasUrl.current = (mapStyle as { sources?: { atlas?: { url?: string } } } | null)?.sources?.atlas?.url;
  const attach = useRef(atlasAttached);
  attach.current = atlasAttached;
  // THE MAP VIEW'S REF: the binding's, then the shell's handles over it (stable, so React never re-attaches it)
  const onView = useCallback((v: MapView | null) => {
    binding.view.current = v;
    binding.map.current = v ? mapHandle(v) : null;
    binding.copy.current = v ? copyHandle(() => binding.view.current) : null;
    attach.current(v ? atlasHandle(() => binding.view.current, () => atlasUrl.current) : null);
  }, [binding]);
  const onCamera = useCallback((c: Camera | null) => {
    binding.cam.current = c;
    binding.camera.current = c ? cameraHandle(c) : null;
  }, [binding]);
  const clustered = (into: { current: ClusterSource | null }) => (s: ShapeSource | null) => { into.current = s ? clusterHandle(s) : null; };

  // THE CAMERA'S MOVEMENT, from Mapbox's camera frames and rest
  const moving = useRef(false);
  const user = useRef(false);
  const settledOnce = useRef(false);
  const onCameraChanged = (s: MapState) => {
    const g = !!s.gestures?.isGestureActive;
    if (!moving.current) {
      moving.current = true;
      user.current = g;
      onRegionWillChange(regionOf(s, g));
    } else if (g) user.current = true;
    onRegionIsChanging?.(regionOf(s, user.current));
  };
  const onMapIdle = (s: MapState) => {
    if (moving.current || !settledOnce.current) {
      const u = user.current;
      moving.current = false;
      user.current = false;
      settledOnce.current = true;
      onRegionDidChange(regionOf(s, u));
    }
    onFrameFull?.();
    onRenderedFully();
  };
  const onLoadingError = (e?: MapLoadingError) => {
    if (!e?.type || e.type === "style") onFail();
    else mapLoadingError(e);
  };
  const has = (id: string) => declared.has(id);
  const spec = (l: unknown) => l as Spec;

  return (
    <MapView
      ref={onView}
      style={[{ flex: 1 }, style]}
      onLayout={onLayout}
      styleJSON={styleJSON}
      // G1: one gesture policy for both maps — pan, pinch, double-tap zoom; no rotate, no tilt, no compass
      gestureSettings={GESTURES.gestureSettings}
      compassEnabled={GESTURES.compassEnabled}
      rotateEnabled={GESTURES.gestureSettings.rotateEnabled}
      pitchEnabled={GESTURES.gestureSettings.pitchEnabled}
      // the credits and the scale bar are the shell's (T424); today's style draws no Mapbox data
      logoEnabled={false}
      attributionEnabled={false}
      scaleBarEnabled={false}
      onPress={(f) => onPress(pressOf(f))}
      onLongPress={onLongPress ? (f) => onLongPress(pressOf(f)) : undefined}
      onCameraChanged={onCameraChanged}
      onMapIdle={onMapIdle}
      onDidFinishRenderingFrame={onFrame}
      onDidFinishRenderingFrameFully={onFrame}
      onDidFinishLoadingStyle={onStyleLoaded}
      onMapLoadingError={onLoadingError}
    >
      <Camera ref={onCamera} defaultSettings={{ centerCoordinate: initial.center, zoomLevel: initial.zoom }}
              minZoomLevel={lockTo ? lockTo.minZoom : MIN_ZOOM} maxZoomLevel={CAMERA_MAX_ZOOM}
              maxBounds={lockTo ? { ne: [lockTo.box[2], lockTo.box[3]], sw: [lockTo.box[0], lockTo.box[1]] } : MAX_BOUNDS} />
      <VectorSource id="atlas" existing>
        <HeldLabels store={hold} ids={adopted.atlas} now={heldNow.atlas} />
      </VectorSource>
      {/* (T876) the basemap's and the units' names, adopted by id for the hold (the style's own sources) */}
      <VectorSource id="basemap" existing><HeldLabels store={hold} ids={adopted.basemap} now={heldNow.basemap} /></VectorSource>
      <VectorSource id="mus" existing><HeldLabels store={hold} ids={adopted.mus} now={heldNow.mus} /></VectorSource>
      {/* (T74) the hatches, the gauge pill and the route's pin, in this theme */}
      <Images images={imageEntries(images) as never} />
      <ShapeSource id="gauges" existing={has("gauges")} shape={gaugeData}>
        <HeldLabels store={hold} ids={adopted.gauges} now={heldNow.gauges} />
      </ShapeSource>
      {/* (T1208, T1209) the towns' and the region names' sources, the style's own by id */}
      <ShapeSource id={TOWN_SOURCE} existing={has(TOWN_SOURCE)} shape={TOWN_DATA as never}>
        <HeldLabels store={hold} ids={adopted[TOWN_SOURCE]} now={heldNow[TOWN_SOURCE]} />
      </ShapeSource>
      <ShapeSource id={REGION_LABEL_SOURCE} existing={has(REGION_LABEL_SOURCE)} shape={REGION_LABEL_DATA as never}>
        <HeldLabels store={hold} ids={adopted[REGION_LABEL_SOURCE]} now={heldNow[REGION_LABEL_SOURCE]} />
      </ShapeSource>
      {/* (T831) the route map's lines and pins; (T175) the water copy: the style's own sources by id */}
      <ShapeSource id={TRACE_SOURCE} existing={has(TRACE_SOURCE)} shape={trace as never} />
      <ShapeSource id={TRACE_PINS_SOURCE} existing={has(TRACE_PINS_SOURCE)} shape={tracePins as never} />
      <ShapeSource id={COPY_SOURCE} existing={has(COPY_SOURCE)} shape={copyData as never} />
      {/* (T812) THE CLOSED-AREA CIRCLES, under the streams */}
      <ShapeSource id={SALMON_CIRCLE_SOURCE} existing={has(SALMON_CIRCLE_SOURCE)} shape={circleJson as never}>
        {circleLook.map((l) => <SpecLayer key={l.id} spec={spec(l)} below={SALMON_CIRCLE_BEFORE} />)}
      </ShapeSource>
      {/* (T303) your location: the accuracy circle, then the dot over it, above every map layer */}
      <ShapeSource id={ME_SOURCE} existing={has(ME_SOURCE)} shape={meJson as never}>
        <CircleLayer id="me-accuracy" style={specStyle(meLook.accuracy as never, undefined) as never} />
        <CircleLayer id="me-dot" style={specStyle(meLook.dot as never, undefined) as never} />
      </ShapeSource>
      {/* (T317) the "where I tapped" marker and a panel's named points */}
      <ShapeSource id={PIN_SOURCE} existing={has(PIN_SOURCE)} shape={pinJson as never}>
        <SpecLayer spec={spec(pinLook)} />
      </ShapeSource>
      {/* (T131, T316) YOUR SPOTS: map layers; a tap is the map's (`onPress`) */}
      <ShapeSource id={SPOT_SOURCE} existing={has(SPOT_SOURCE)} shape={spotJson as never}>
        {spotLook.map((l) => <SpecLayer key={l.id} spec={spec(l)} />)}
      </ShapeSource>
      {/* THE BOUNDARY MARKS (P15, T317) */}
      <ShapeSource id={MARK_SOURCE} existing={has(MARK_SOURCE)} shape={markJson as never}>
        {markLook.map((l) => <SpecLayer key={l.id} spec={spec(l)} />)}
      </ShapeSource>
      {/* (T1332) THE INFO CARD'S MARKS: the reach line, the numbers and the access marks, the last two clustered */}
      <ShapeSource id={INFO_REACH_SOURCE} existing={has(INFO_REACH_SOURCE)} shape={info.reach.data as never}>
        {info.reach.layers.map((l) => <SpecLayer key={l.id} spec={spec(l)} />)}
      </ShapeSource>
      <ShapeSource ref={clustered(info.numbers.source)} id={INFO_NUMBER_SOURCE} existing={has(INFO_NUMBER_SOURCE)}
                   shape={info.numbers.data as never} cluster={info.numbers.cluster.cluster}
                   clusterRadius={info.numbers.cluster.clusterRadius} clusterMaxZoomLevel={info.numbers.cluster.clusterMaxZoom}
                   clusterProperties={info.numbers.cluster.clusterProperties as never}>
        {info.numbers.layers.map((l) => <SpecLayer key={l.id} spec={spec(l)} />)}
      </ShapeSource>
      <ShapeSource ref={clustered(info.access.source)} id={INFO_ACCESS_SOURCE} existing={has(INFO_ACCESS_SOURCE)}
                   shape={info.access.data as never} cluster={info.access.cluster.cluster}
                   clusterRadius={info.access.cluster.clusterRadius} clusterMaxZoomLevel={info.access.cluster.clusterMaxZoom}
                   clusterProperties={info.access.cluster.clusterProperties as never}>
        {info.access.layers.map((l) => <SpecLayer key={l.id} spec={spec(l)} />)}
      </ShapeSource>
    </MapView>
  );
}
