/**
 * THE MAP'S GESTURES, ONE POLICY, TWO BINDINGS (G1). `@app/core` `MAP_GESTURES` says what a finger may do to the map;
 * these turn it into each renderer's own switches, so the browse map and the water map, on the web and on the phone,
 * pan, pinch and tap alike. Each map's spelling is in its own folder (T1433); what both read stays here (`compassShown`).
 *
 *   maplibreGestures    maplibre-gl's constructor options (`web/gestures.ts`, read by `web/useMapInstance.ts`). `clickTolerance` is the tap slop: a press
 *                       that moved further is a pan and never fires a click, so a small pan never selects a section.
 *   mapboxMapGestures   the phone's Mapbox `MapView` props (`native/gestures.ts`, `@rnmapbox/maps`), spread onto the map by
 *                       `native/mapbox/View.tsx` (T1155, T1433). Nothing here names the native SDK.
 */
import { MAP_GESTURES, type MapGestures } from "@app/core";

/**
 * NavigationControl's compass turns the map when dragged (maplibre's MouseRotateWrapper calls `setBearing` itself,
 * ignoring `dragRotate`), and with no rotation north is always up, so there is nothing for it to show: it is shown
 * only where the map may turn.
 */
export function compassShown(g: MapGestures = MAP_GESTURES): boolean {
  return g.rotate;
}
