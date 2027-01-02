/**
 * (T1155) THE MAPBOX ENGINE'S MAP: the phone map's tree (once MapLibre's, element for element, until T1433), in
 * `@rnmapbox/maps` 10.3's spelling. The phone map (`../PhoneMap.tsx`) decides every value and every handler (`MapboxViewProps`, `./types.ts`); this file
 * names the binding's elements and props and turns its events into the map's shapes, nothing else.
 *
 * THE STYLE is loaded whole as `styleJSON` once; (T2149) a later look that differs only in layer values (a tab, the salmon
 * toggle, a day) is written to the layers, and any other is loaded whole (`useStyleJson.ts`). A source the style declares is
 * ADOPTED (`existing`): never handed the data it was mounted with, only later changes (`RNMBXShapeSource.addToMap`: the
 * same rule as MapLibre's binding, T831). A source the style does not declare is made by its element. The label layers
 * the hold adopts are `existing` symbol layers that set only their visibility (`HeldLabels.tsx`). Runtime layers come as
 * style-spec objects (`SpecLayer.tsx`).
 *
 * THE EVENTS, onto the shell's:
 *   press, long press   `onPress` / `onLongPress` (a GeoJSON point with `screenPointX/Y` in dp) -> `PressEvent`.
 *   still tap (lift)    Mapbox has no event at a tap's lift: `onTapUp` comes from React Native's own touches on the view
 *                       (`../stillTap.ts`), so a tap is answered before the click's double-tap wait (T716).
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
 * own density) and `prefetchZoomDelta` (T401: the SDK's own default). THE MAPBOX LOGO IS ON: the SDK says its wordmark
 * "must remain enabled in accordance with our Terms of Service" on every Mapbox map (its log, 2026-12-03 run); (T1431, owner's
 * pick A, 2026-12-05) it sits bottom LEFT in the one row over the foot line (`footRow`, `chrome.ts`, handed in by the shell),
 * at the SDK's own size (Mapbox: "You may not style the Mapbox logo"), with the SDK's own (i) right after it: the credits
 * are the SDK's, listing each style source's `attribution` (ours carry theirs, `credits.ts`) and the satellite tileset's
 * own. The scale stays the shell's, drawn after the (i).
 */
import { useCallback, useEffect, useMemo, useRef } from "react";
import { CAMERA_BOUNDS, CAMERA_MAX_ZOOM, MIN_ZOOM, now } from "@app/core";
import { Camera, CircleLayer, Images, MapView, ShapeSource, VectorSource, type MapState } from "@rnmapbox/maps";
import { mapboxMapGestures } from "../gestures";
import { useStillTap } from "../stillTap";
import { CHART_SOURCE } from "../../chart-marks";
import { STOCKED_GROUP_SOURCE, STOCKED_SOURCE } from "../../stocked-marks";
import { SALMON_CIRCLE_BEFORE, SALMON_CIRCLE_SOURCE } from "../../salmon-circles";
import { SPOT_SOURCE } from "../spot-marks";
import { MARK_SOURCE, PIN_SOURCE } from "../../point-marks";
import { COPY_SOURCE } from "../../water-copy";
import { ME_SOURCE } from "../../me";
import { TRACE_PINS_SOURCE, TRACE_SOURCE } from "../../trace-overlay";
import { INFO_ACCESS_SOURCE, INFO_NUMBER_SOURCE, INFO_REACH_SOURCE } from "../../info-marks";
import { STRETCH_SOURCE } from "../corridorStretch";
import { LIT_LINE_SOURCE } from "../litLine";
import { REGION_LABEL_DATA, REGION_LABEL_SOURCE, TOWN_DATA, TOWN_SOURCE } from "../../look-a";
import { RIVER_PLACE_DATA, RIVER_PLACE_SOURCE } from "../../river-places";
import type { ClusterSource, PressEvent, RegionEvent, MapboxViewProps } from "./types";
import type { EngineCredits } from "../../chrome";
import { atlasHandle, bindingRefs, cameraHandle, clusterHandle, copyHandle, mapHandle } from "./handle";
import { DROP_BEFORE, DROP_SOURCE, SIGN_SOURCE, WARMTH_SOURCE } from "../../conditions-marks";
import { HeldLabels } from "./HeldLabels";
import { SpecLayer, specStyle, type Spec } from "./SpecLayer";
import { mapLoadingError, type MapLoadingError } from "./log";
import { useStyleJson } from "./useStyleJson";
import { LookWait } from "./lookWait";
import { useLab } from "../../lab";

type Pos = [number, number];
/** `CAMERA_BOUNDS` (`[[w, s], [e, n]]`) as the binding's `{ ne, sw }`. */
const MAX_BOUNDS = { ne: [CAMERA_BOUNDS[1][0], CAMERA_BOUNDS[1][1]] as Pos, sw: [CAMERA_BOUNDS[0][0], CAMERA_BOUNDS[0][1]] as Pos };
const GESTURES = mapboxMapGestures();

/** A press as the binding reports it, as the shell reads one. */
const pressOf = (f: GeoJSON.Feature<GeoJSON.Point, { screenPointX: number; screenPointY: number }>): PressEvent =>
  ({ nativeEvent: { point: [f.properties.screenPointX, f.properties.screenPointY],
                    lngLat: [f.geometry.coordinates[0]!, f.geometry.coordinates[1]!] } });

/** The camera as the binding reports it, as the shell reads a region. */
const regionOf = (s: MapState, userInteraction: boolean): RegionEvent => {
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

/** (T1431) Mapbox draws its logo (required) and its own (i) credit button (the only one that may fold the credits away). */
export const MAPBOX_CREDITS: EngineCredits = { logo: true };

/**
 * (T1506) TEST BED ONLY: one `[info]` line (the Facts open's probe, `openProbe.stamp`) the first time a map view mounts, loads
 * its style, draws a frame and comes to rest, so a cold first draw can be split into its steps. Off unless `__openProbe`.
 */
function useFirstSteps(): (ev: string) => void {
  const seen = useRef(new Set<string>()).current;
  return useCallback((ev: string) => {
    if (!(globalThis as { __openProbe?: boolean }).__openProbe || seen.has(ev)) return;
    seen.add(ev);
    console.log(`[info] ${JSON.stringify({ at: now(), ev })}`);
  }, [seen]);
}

export function MapboxView({ refs, atlasAttached, style, onLayout, mapStyle, initial,
                             onPress, onTapUp, onTouchDown, onLongPress, onRegionWillChange, onRegionIsChanging, onRegionDidChange,
                             onFrame, onFrameFull, onStyleLoaded, labelling, onStylePatched, onStyleRefused, onRenderedFully, onFail, logoAt, attributionAt,
                             held: { store: hold, ids: adopted, now: heldNow }, images, gauges: gaugeData, trace, tracePins,
                             copy: copyData, circles: { data: circleJson, layers: circleLook }, stocked, charts, conditions,
                             me: { data: meJson, look: meLook }, pins: { data: pinJson, layer: pinLook },
                             spots: { data: spotJson, layers: spotLook }, marks: { data: markJson, layers: markLook },
                             info, lockTo, stretch, lit }: MapboxViewProps) {
  const binding = bindingRefs(refs);
  const step = useFirstSteps();
  const { touches, isClick } = useStillTap(onTapUp, onTouchDown);
  useEffect(() => { step("map mounted"); }, [step]);
  const heldIds = useMemo(() => Object.values(adopted).flat(), [adopted]);
  // (T2151) section labels wait while Temp's colours are taken in
  const lab = useLab(), labNow = useRef(lab);
  labNow.current = lab;
  const look = useRef<LookWait | null>(null);
  look.current ??= new LookWait(() => labNow.current.lookWait, () => labNow.current.lookAgain);
  const wait = look.current;
  useEffect(() => () => { wait.again = null; wait.drop(); }, [wait]);
  const { json: styleJSON, loaded } = useStyleJson({ view: binding.view, wait, style: mapStyle as object, held: heldIds, labelling,
                                                     onPatched: onStylePatched, report: onStyleRefused });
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
    attach.current(v ? atlasHandle(() => binding.view.current, () => atlasUrl.current, wait) : null);
  }, [binding, wait]);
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
    step("map idle");
    // (T1506) the Facts window's fit was sent to this map: its next rest is the lake drawn in the card's slot
    const g = globalThis as { __t1506Fit?: boolean; __openProbe?: boolean };
    if (g.__t1506Fit && g.__openProbe) { g.__t1506Fit = false; console.log(`[info] ${JSON.stringify({ at: now(), ev: "window idle" })}`); }
    onFrameFull?.();
    onRenderedFully();
    wait.idle();                  // last: the labels it lets go keep their place before any sent from the next event on
  };
  // T508: frames cross the bridge only while someone waits for them, so the probe hears them only then too
  const frame = onFrame && (() => { step("map frame"); onFrame(); });
  const styled = () => { step("map style"); loaded(); onStyleLoaded?.(); };
  const onLoadingError = (e?: MapLoadingError) => {
    if (!e?.type || e.type === "style") onFail();
    else mapLoadingError(e);
  };
  const has = (id: string) => declared.has(id);
  // GEOJSON AS OBJECTS: the shell hands some sources' data as JSON text (MapLibre takes either), but rnmapbox sends a
  // string shape as a JSON string and the SDK refuses it ("GeoJSON must be an object"): parsed here, once per new text
  const parsed = useRef(new Map<string, { text: string; shape: unknown }>()).current;
  const shape = (id: string, data: unknown): never => {
    if (typeof data !== "string") return data as never;
    const kept = parsed.get(id);
    if (kept?.text === data) return kept.shape as never;
    const next = JSON.parse(data) as unknown;
    parsed.set(id, { text: data, shape: next });
    return next as never;
  };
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
      // (T1431) THE LOGO AND THE SDK'S OWN (i) in the shell's row over the foot (`footRow`, chrome.ts), the scale (the shell's,
      // drawn after the (i)) following: the credit button is Mapbox's own, never ours (a custom one needs their approval)
      logoEnabled
      logoPosition={logoAt}
      attributionEnabled={attributionAt !== null}
      attributionPosition={attributionAt ?? undefined}
      scaleBarEnabled={false}
      {...touches}
      onPress={(f) => { if (isClick(f.properties.screenPointX, f.properties.screenPointY)) onPress(pressOf(f)); }}
      onLongPress={onLongPress ? (f) => onLongPress(pressOf(f)) : undefined}
      onCameraChanged={onCameraChanged}
      onMapIdle={onMapIdle}
      onDidFinishRenderingFrame={frame}
      onDidFinishRenderingFrameFully={frame}
      onDidFinishLoadingStyle={styled}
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
      <ShapeSource id="gauges" existing={has("gauges")} shape={shape("gauges", gaugeData)}>
        <HeldLabels store={hold} ids={adopted.gauges} now={heldNow.gauges} />
      </ShapeSource>
      {/* (T1208, T1209) the towns' and the region names' sources, the style's own by id */}
      <ShapeSource id={TOWN_SOURCE} existing={has(TOWN_SOURCE)} shape={shape(TOWN_SOURCE, TOWN_DATA)}>
        <HeldLabels store={hold} ids={adopted[TOWN_SOURCE]} now={heldNow[TOWN_SOURCE]} />
      </ShapeSource>
      <ShapeSource id={REGION_LABEL_SOURCE} existing={has(REGION_LABEL_SOURCE)} shape={shape(REGION_LABEL_SOURCE, REGION_LABEL_DATA)}>
        <HeldLabels store={hold} ids={adopted[REGION_LABEL_SOURCE]} now={heldNow[REGION_LABEL_SOURCE]} />
      </ShapeSource>
      {/* (T1796) the named river places, likewise */}
      <ShapeSource id={RIVER_PLACE_SOURCE} existing={has(RIVER_PLACE_SOURCE)} shape={shape(RIVER_PLACE_SOURCE, RIVER_PLACE_DATA)}>
        <HeldLabels store={hold} ids={adopted[RIVER_PLACE_SOURCE]} now={heldNow[RIVER_PLACE_SOURCE]} />
      </ShapeSource>
      {/* (T831) the route map's lines and pins; (T175) the water copy: the style's own sources by id */}
      <ShapeSource id={TRACE_SOURCE} existing={has(TRACE_SOURCE)} shape={shape(TRACE_SOURCE, trace)} />
      <ShapeSource id={TRACE_PINS_SOURCE} existing={has(TRACE_PINS_SOURCE)} shape={shape(TRACE_PINS_SOURCE, tracePins)} />
      <ShapeSource id={COPY_SOURCE} existing={has(COPY_SOURCE)} shape={shape(COPY_SOURCE, copyData)} />
      {/* (T812) THE CLOSED-AREA CIRCLES, under the streams */}
      <ShapeSource id={SALMON_CIRCLE_SOURCE} existing={has(SALMON_CIRCLE_SOURCE)} shape={shape(SALMON_CIRCLE_SOURCE, circleJson)}>
        {circleLook.map((l) => <SpecLayer key={l.id} spec={spec(l)} below={SALMON_CIRCLE_BEFORE} />)}
      </ShapeSource>
      {/* (T2192) THE CONDITIONS MAP'S DROPS, under the rivers' names; its temperature labels and arrows, over the map's layers */}
      <ShapeSource id={DROP_SOURCE} existing={has(DROP_SOURCE)} shape={shape(DROP_SOURCE, conditions.drops.data)}>
        {conditions.drops.layers.map((l) => <SpecLayer key={l.id} spec={spec(l)} below={DROP_BEFORE} />)}
      </ShapeSource>
      <ShapeSource id={WARMTH_SOURCE} existing={has(WARMTH_SOURCE)} shape={shape(WARMTH_SOURCE, conditions.temps.data)}>
        {conditions.temps.layers.map((l) => <SpecLayer key={l.id} spec={spec(l)} />)}
      </ShapeSource>
      <ShapeSource id={SIGN_SOURCE} existing={has(SIGN_SOURCE)} shape={shape(SIGN_SOURCE, conditions.signs.data)}>
        {conditions.signs.layers.map((l) => <SpecLayer key={l.id} spec={spec(l)} />)}
      </ShapeSource>
      {/* (T200) THE STOCKED LAKES' BADGES, over the map's layers and under the reader's own marks */}
      <ShapeSource id={STOCKED_SOURCE} existing={has(STOCKED_SOURCE)} shape={shape(STOCKED_SOURCE, stocked.data)}>
        {stocked.layers.map((l) => <SpecLayer key={l.id} spec={spec(l)} />)}
      </ShapeSource>
      <ShapeSource ref={clustered(stocked.groups.source)} id={STOCKED_GROUP_SOURCE} existing={has(STOCKED_GROUP_SOURCE)}
                   shape={shape(STOCKED_GROUP_SOURCE, stocked.groups.data)} cluster={stocked.groups.cluster.cluster}
                   clusterRadius={stocked.groups.cluster.clusterRadius} clusterMaxZoomLevel={stocked.groups.cluster.clusterMaxZoom}>
        {stocked.groups.layers.map((l) => <SpecLayer key={l.id} spec={spec(l)} />)}
      </ShapeSource>
      {/* (T2125) and the lakes with a depth chart, on the Depth segment */}
      <ShapeSource ref={clustered(charts.source)} id={CHART_SOURCE} existing={has(CHART_SOURCE)} shape={shape(CHART_SOURCE, charts.data)}
                   cluster={charts.cluster.cluster} clusterRadius={charts.cluster.clusterRadius} clusterMaxZoomLevel={charts.cluster.clusterMaxZoom}
                   clusterProperties={charts.cluster.clusterProperties as never}>
        {charts.layers.map((l) => <SpecLayer key={l.id} spec={spec(l)} />)}
      </ShapeSource>
      {/* (T303) your location: the accuracy circle, then the dot over it, above every map layer */}
      <ShapeSource id={ME_SOURCE} existing={has(ME_SOURCE)} shape={shape(ME_SOURCE, meJson)}>
        <CircleLayer id="me-accuracy" style={specStyle(meLook.accuracy as never, undefined) as never} />
        <CircleLayer id="me-dot" style={specStyle(meLook.dot as never, undefined) as never} />
      </ShapeSource>
      {/* (T317) the "where I tapped" marker and a panel's named points */}
      <ShapeSource id={PIN_SOURCE} existing={has(PIN_SOURCE)} shape={shape(PIN_SOURCE, pinJson)}>
        <SpecLayer spec={spec(pinLook)} />
      </ShapeSource>
      {/* (T131, T316) YOUR SPOTS: map layers; a tap is the map's (`onPress`) */}
      <ShapeSource id={SPOT_SOURCE} existing={has(SPOT_SOURCE)} shape={shape(SPOT_SOURCE, spotJson)}>
        {spotLook.map((l) => <SpecLayer key={l.id} spec={spec(l)} />)}
      </ShapeSource>
      {/* THE BOUNDARY MARKS (P15, T317) */}
      <ShapeSource id={MARK_SOURCE} existing={has(MARK_SOURCE)} shape={shape(MARK_SOURCE, markJson)}>
        {markLook.map((l) => <SpecLayer key={l.id} spec={spec(l)} />)}
      </ShapeSource>
      {/* (T1332) THE INFO CARD'S MARKS: the reach line, the numbers and the access marks, the last two clustered */}
      <ShapeSource id={INFO_REACH_SOURCE} existing={has(INFO_REACH_SOURCE)} shape={shape(INFO_REACH_SOURCE, info.reach.data)}>
        {info.reach.layers.map((l) => <SpecLayer key={l.id} spec={spec(l)} />)}
      </ShapeSource>
      <ShapeSource ref={clustered(info.numbers.source)} id={INFO_NUMBER_SOURCE} existing={has(INFO_NUMBER_SOURCE)}
                   shape={shape(INFO_NUMBER_SOURCE, info.numbers.data)} cluster={info.numbers.cluster.cluster}
                   clusterRadius={info.numbers.cluster.clusterRadius} clusterMaxZoomLevel={info.numbers.cluster.clusterMaxZoom}
                   clusterProperties={info.numbers.cluster.clusterProperties as never}>
        {info.numbers.layers.map((l) => <SpecLayer key={l.id} spec={spec(l)} />)}
      </ShapeSource>
      <ShapeSource ref={clustered(info.access.source)} id={INFO_ACCESS_SOURCE} existing={has(INFO_ACCESS_SOURCE)}
                   shape={shape(INFO_ACCESS_SOURCE, info.access.data)} cluster={info.access.cluster.cluster}
                   clusterRadius={info.access.cluster.clusterRadius} clusterMaxZoomLevel={info.access.cluster.clusterMaxZoom}
                   clusterProperties={info.access.cluster.clusterProperties as never}>
        {info.access.layers.map((l) => <SpecLayer key={l.id} spec={spec(l)} />)}
      </ShapeSource>
      {/* (T1545) AN UNNAMED REACH'S OWN LINE, the highlight's colour and width */}
      {lit && (
        <ShapeSource id={LIT_LINE_SOURCE} shape={lit.data as never}>
          {lit.layers.map((l) => <SpecLayer key={l.id} spec={spec(l)} />)}
        </ShapeSource>
      )}
      {/* (T1411) THE STRETCH OF A RIVER BEING CHOSEN TO SAVE, over everything: the river, the stretch and the two rings */}
      {stretch && (
        <ShapeSource id={STRETCH_SOURCE} shape={stretch.data as never}>
          {stretch.layers.map((l) => <SpecLayer key={l.id} spec={spec(l)} />)}
        </ShapeSource>
      )}
    </MapView>
  );
}
