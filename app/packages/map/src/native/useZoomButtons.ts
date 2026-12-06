/**
 * (T1214) THE RAIL'S + / − ON THE PHONE MAP (`PhoneMap.tsx`), and the camera the credits card's place-naming link reads.
 * The sheet map's own + / − (`MapProps.zoomControls`) is `MapOverlays.tsx`.
 */
import { useCallback, useEffect } from "react";
import { now as clockNow } from "@app/core";
import type { MapRenderer } from "../contract";
import { useMapLayer } from "../map-layer";
import { onMapZoomRequest } from "../zoom-request";
import { ZOOM_EASE_MS } from "../zoom-step";
import type { Live } from "./live";

export function useZoomButtons(live: Live, bare: boolean | undefined, renderer: MapRenderer) {
  // (T1411) the credits card's place-naming link (Mapbox's "Improve this map") reads the camera when it is opened
  const mapAt = useCallback(() => live.camNow.current, []);
  const layer = useMapLayer();
  // (T1214) the rail's + / − (the "Zoom buttons" switch): one level, like the sheet map's own `zoomControls`; a bare map is a sheet's
  useEffect(() => bare ? undefined : onMapZoomRequest({
    rect: () => new Promise((res) => { const v = live.box.current as { measureInWindow?: (f: (x: number, y: number, w: number, h: number) => void) => void } | null;
                                      if (!v?.measureInWindow) res(null); else v.measureInWindow((x, y, w, h) => res({ x, y, w, h })); }),
    layer,
    zoom: (dir) => renderer.easeTo({ ...live.camNow.current, zoom: live.asked.current.next(live.camNow.current.zoom, dir, clockNow()) }, { duration: ZOOM_EASE_MS }),
  }), [bare, renderer, layer]);
  return mapAt;
}
