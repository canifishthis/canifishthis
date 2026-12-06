/** (G1) THE GESTURE POLICY IN THE MAPBOX BINDING'S SPELLING, for the phone map: `../gestures.ts` says why. */
import { MAP_GESTURES, type MapGestures } from "@app/core";
import { compassShown } from "../gestures";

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
