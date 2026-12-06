/**
 * One map policy, two bindings (G1): the web map's options and the native map's switches, whole, from MAP_GESTURES —
 * and from a policy with every switch flipped, so a binding that ignored the policy and hard-coded today's answer
 * would fail the second table.
 */
import { describe, expect, it } from "vitest";
import { MAP_GESTURES, type MapGestures } from "@app/core";
import { compassShown } from "./gestures";
import { keyboardRotation, maplibreGestures, touchRotation } from "./web/gestures";
import { mapboxMapGestures } from "./native/gestures";

const FLIPPED: MapGestures = { pan: false, pinch: false, doubleTapZoom: false, wheel: false, rotate: true,
                               tilt: true, tapSlop: 3 };

describe("the map's gestures", () => {
  it("web: pan, pinch, double-tap and wheel zoom on; rotate and tilt off; a tap moves under 8 px", () => {
    expect({ options: maplibreGestures(), touchRotation: touchRotation() }).toEqual({
      options: { dragPan: true, scrollZoom: true, doubleClickZoom: true, touchZoomRotate: true, dragRotate: false,
                 pitchWithRotate: false, touchPitch: false, keyboard: true, clickTolerance: 8 },
      touchRotation: false,
    });
  });
  it("web: follows the policy, not today's answer", () => {
    expect({ options: maplibreGestures(FLIPPED), touchRotation: touchRotation(FLIPPED) }).toEqual({
      options: { dragPan: false, scrollZoom: false, doubleClickZoom: false, touchZoomRotate: false, dragRotate: true,
                 pitchWithRotate: true, touchPitch: true, keyboard: false, clickTolerance: 3 },
      touchRotation: false,
    });
    expect(touchRotation({ ...MAP_GESTURES, rotate: true })).toBe(true);
  });
  it("web: no rotate and no tilt reaches the map by the keyboard or the compass either", () => {
    // maplibre's keyboard handler turns with Shift+Left/Right and tilts with Shift+Up/Down unless disableRotation() is
    // called; NavigationControl's compass turns the map by drag whatever dragRotate says (MouseRotateWrapper)
    const at = (g: MapGestures) => ({ keyboardRotation: keyboardRotation(g), compass: compassShown(g) });
    expect([at(MAP_GESTURES), at({ ...MAP_GESTURES, rotate: true }), at({ ...MAP_GESTURES, tilt: true }), at(FLIPPED)])
      .toEqual([{ keyboardRotation: false, compass: false }, { keyboardRotation: true, compass: true },
                { keyboardRotation: true, compass: false }, { keyboardRotation: true, compass: true }]);
  });
  it("native: the same policy as the Mapbox binding's switches (@rnmapbox/maps `MapView` props)", () => {
    // no tap slop here: the binding exposes none, the Maps SDK's own detector decides a tap
    const all = (v: boolean) => ({ panEnabled: v, pinchZoomEnabled: v, pinchPanEnabled: v, doubleTapToZoomInEnabled: v,
      doubleTouchToZoomOutEnabled: v, quickZoomEnabled: v, rotateEnabled: !v, simultaneousRotateAndPinchZoomEnabled: false,
      pitchEnabled: !v });
    expect([mapboxMapGestures(), mapboxMapGestures(FLIPPED)]).toEqual([
      { gestureSettings: all(true), compassEnabled: false },
      { gestureSettings: all(false), compassEnabled: true },
    ]);
  });
  it("native: double-tap-hold zoom follows double-tap zoom, the compass and a turn inside a pinch follow rotation", () => {
    const off = mapboxMapGestures({ ...MAP_GESTURES, doubleTapZoom: false });
    const turn = mapboxMapGestures({ ...MAP_GESTURES, rotate: true });
    expect([off.gestureSettings.doubleTapToZoomInEnabled, off.gestureSettings.quickZoomEnabled, off.compassEnabled,
            turn.gestureSettings.rotateEnabled, turn.gestureSettings.simultaneousRotateAndPinchZoomEnabled, turn.compassEnabled])
      .toEqual([false, false, false, true, true, true]);
  });
});
