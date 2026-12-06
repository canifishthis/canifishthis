/** (G1) THE GESTURE POLICY IN MAPLIBRE-GL'S SPELLING, for the web map: `../gestures.ts` says why. */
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
