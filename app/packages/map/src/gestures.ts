/**
 * THE MAP'S GESTURES, ONE POLICY, TWO BINDINGS (G1). `@app/core` `MAP_GESTURES` says what a finger may do to the map;
 * these turn it into each renderer's own switches, so the browse map and the water map, on the web and on the phone,
 * pan, pinch and tap alike.
 *
 *   maplibreGestures    maplibre-gl's constructor options (`web/useMapInstance.ts`). `clickTolerance` is the tap slop: a press
 *                       that moved further is a pan and never fires a click, so a small pan never selects a section.
 *   mapboxMapGestures   the phone's Mapbox `MapView` props (`@rnmapbox/maps`), spread onto the map by
 *                       `native/mapbox/View.tsx` (T1155, T1433). Nothing here names the native SDK.
 */
import { MAP_GESTURES, type MapGestures } from "@app/core";

/** The maplibre-gl `MapOptions` the policy decides. Plain values, so this file needs no maplibre import. */
export interface MaplibreGestureOptions {
  dragPan: boolean;
  scrollZoom: boolean;
  doubleClickZoom: boolean;
  touchZoomRotate: boolean;
  dragRotate: boolean;
  pitchWithRotate: boolean;
  touchPitch: boolean;
  keyboard: boolean;
  clickTolerance: number;
}

export function maplibreGestures(g: MapGestures = MAP_GESTURES): MaplibreGestureOptions {
  return {
    dragPan: g.pan,
    scrollZoom: g.wheel,
    doubleClickZoom: g.doubleTapZoom,
    // two fingers: pinch to zoom; whether they may also turn the map is `touchRotation` below
    touchZoomRotate: g.pinch,
    dragRotate: g.rotate,
    pitchWithRotate: g.tilt,
    touchPitch: g.tilt,
    // the arrow keys pan and +/- zoom; Shift+arrows turn and tilt unless `keyboardRotation` below turns that off
    keyboard: g.pan,
    clickTolerance: g.tapSlop,
  };
}

/** After construction: maplibre-gl turns two-finger ROTATION off on its pinch handler, not in the options. */
export function touchRotation(g: MapGestures = MAP_GESTURES): boolean {
  return g.pinch && g.rotate;
}

/**
 * After construction: maplibre-gl's keyboard handler turns the map with Shift+Left/Right and tilts it with
 * Shift+Up/Down until `keyboard.disableRotation()` is called (one switch for both), whatever `dragRotate` says.
 */
export function keyboardRotation(g: MapGestures = MAP_GESTURES): boolean {
  return g.rotate || g.tilt;
}

/**
 * NavigationControl's compass turns the map when dragged (maplibre's MouseRotateWrapper calls `setBearing` itself,
 * ignoring `dragRotate`), and with no rotation north is always up, so there is nothing for it to show: it is shown
 * only where the map may turn.
 */
export function compassShown(g: MapGestures = MAP_GESTURES): boolean {
  return g.rotate;
}

/**
 * (T1155) THE PHONE'S SWITCHES, IN THE MAPBOX BINDING'S SPELLING: `@rnmapbox/maps` 10.3's `MapView` props (`gestureSettings`,
 * `compassEnabled`), spread onto the map by `native/mapbox/View.tsx`. Plain values, so this file still names no SDK.
 *
 * NO TAP SLOP HERE, and that is not an omission: the binding exposes none. The Maps SDK's gesture detector decides what
 * a tap is (on Android the system touch slop, ~8 dp on a typical phone), so the "< 8 px" rule can only be checked on a
 * phone, not set. `quickZoomEnabled` is Mapbox's one-finger double-tap-and-drag zoom, which goes with double-tap zoom;
 * `doubleTouchToZoomOutEnabled` (a two-finger tap zooms out) goes with the pinch, the policy's two-finger zoom.
 * `pinchPanEnabled` keeps the map moving under a pinch as the web's does; a rotation inside a pinch only where the map
 * may turn at all. The compass is shown only where the map may turn, as on the web (`compassShown`).
 */
export interface MapboxGestureProps {
  gestureSettings: {
    panEnabled: boolean;
    pinchZoomEnabled: boolean;
    pinchPanEnabled: boolean;
    doubleTapToZoomInEnabled: boolean;
    doubleTouchToZoomOutEnabled: boolean;
    quickZoomEnabled: boolean;
    rotateEnabled: boolean;
    simultaneousRotateAndPinchZoomEnabled: boolean;
    pitchEnabled: boolean;
  };
  compassEnabled: boolean;
}

export function mapboxMapGestures(g: MapGestures = MAP_GESTURES): MapboxGestureProps {
  return {
    gestureSettings: {
      panEnabled: g.pan, pinchZoomEnabled: g.pinch, pinchPanEnabled: g.pinch, doubleTapToZoomInEnabled: g.doubleTapZoom,
      doubleTouchToZoomOutEnabled: g.pinch, quickZoomEnabled: g.doubleTapZoom, rotateEnabled: g.rotate,
      simultaneousRotateAndPinchZoomEnabled: g.pinch && g.rotate, pitchEnabled: g.tilt,
    },
    compassEnabled: compassShown(g),
  };
}
