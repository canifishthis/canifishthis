/**
 * (T1119) THE BOAT LAUNCHES, MARINAS AND PIERS on the web map (`../launch-marks.ts`), under the stocked lakes' badges and the reader's own marks,
 * as on the phone (`../native/mapbox/View.tsx`); added again when a style change dropped them. Their icons are the map's own (`./images.ts`).
 */
import { useEffect, useRef } from "react";
import type * as maplibregl from "maplibre-gl";
import { LAUNCH_LAYER, LAUNCH_SOURCE, launchData, launchLayers } from "../launch-marks";
import type { MapProps } from "../map-props";
import { STOCKED_LAYER_IDS } from "../stocked-marks";
import { afterLoad, styledOnce } from "./ready";
import type { WebMapRefs } from "./refs";
import { under } from "./useStockedMarks";

type Layer = Parameters<maplibregl.Map["addLayer"]>[0];
type Source = { setData?: (d: unknown) => void } | undefined;

const below = (m: maplibregl.Map) => m.getLayersOrder().find((id) => STOCKED_LAYER_IDS.includes(id)) ?? under(m);

export function useLaunchMarks({ map }: WebMapRefs, points: MapProps["launches"], theme: string) {
  const on = !!points?.length;
  const now = useRef(points);
  now.current = points;
  useEffect(() => {
    const m = map.current;
    if (!m || !on) return;
    let alive = true;
    const ensure = () => {
      if (!alive || !styledOnce.has(m)) return;
      if (!m.getSource(LAUNCH_SOURCE)) m.addSource(LAUNCH_SOURCE, { type: "geojson", data: launchData(now.current) as never });
      for (const l of launchLayers(theme) as unknown as Layer[]) if (!m.getLayer(l.id)) m.addLayer(l, below(m));
    };
    const undo = afterLoad(m, ensure);
    m.on("styledata", ensure);
    return () => {
      alive = false;
      undo();
      m.off("styledata", ensure);
      if (m.getLayer(LAUNCH_LAYER)) m.removeLayer(LAUNCH_LAYER);
      if (m.getSource(LAUNCH_SOURCE)) m.removeSource(LAUNCH_SOURCE);
    };
  }, [on, theme, map.current]);  // eslint-disable-line react-hooks/exhaustive-deps
  // a new release: the marks alone
  useEffect(() => { (map.current?.getSource(LAUNCH_SOURCE) as Source)?.setData?.(launchData(points)); }, [points]);  // eslint-disable-line react-hooks/exhaustive-deps
}
