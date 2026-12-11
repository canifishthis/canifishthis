/**
 * (T1332) THE WEB MAP'S INFO MARKS (`MapProps.info`, `../info-marks.ts`): the reach line and the numbers, read out of the
 * atlas tiles when the marks change (`info.key`) and at no other time, the numbers and the access marks each in a CLUSTERED
 * GeoJSON source (marks that would touch are one badge).
 * Sources added at run time over the map with their layers (re-added in a new theme), as the boundary marks are
 * (`markers.ts`); the phone mounts the same sources and layers (`../native/mapbox/View.tsx`).
 */
import { useEffect, useRef } from "react";
import type * as maplibregl from "maplibre-gl";
import type { MapProps } from "../map-props";
import { ACCESS_CLUSTER, CLUSTER_TAP, EMPTY_INFO, NUMBER_CLUSTER, INFO_ACCESS_SOURCE, INFO_CLUSTER_LAYERS, INFO_NUMBER_SOURCE, INFO_REACH_SOURCE, accessData,
         clusterTap, infoLayers, infoOverlay, type InfoCollection } from "../info-marks";
import { afterLoad } from "./ready";
import type { WebMapRefs } from "./refs";

type Layer = Parameters<maplibregl.Map["addLayer"]>[0];
type Data = { setData?: (d: unknown) => void } | undefined;

/** The source with `data` (made with `options` the first time: a cluster setting is fixed when a source is made), then its
 *  layers re-added on top (a theme change re-colours them). */
function put(m: maplibregl.Map, source: string, data: unknown, layers: readonly unknown[], options: object = {}) {
  (globalThis as { __infoMap?: unknown }).__infoMap = m;   // (proposal branch) a probe reads the small map
  const src = m.getSource(source) as Data;
  if (src?.setData) src.setData(data);
  else m.addSource(source, { type: "geojson", data: data as never, ...options });
  for (const l of layers as Layer[]) {
    if (m.getLayer(l.id)) m.removeLayer(l.id);
    m.addLayer(l);
  }
}

export function useInfo({ map }: WebMapRefs, { info, at, theme, onError }: Pick<MapProps, "info" | "at" | "theme" | "onError">) {
  const lines = useRef<{ reach: InfoCollection; numbers: InfoCollection }>({ reach: EMPTY_INFO, numbers: EMPTY_INFO });
  const infoNow = useRef(info);
  infoNow.current = info;
  const accessKey = JSON.stringify(info?.access ?? null);
  // THE LINES: read when the marks change, and the previous water's gone the moment they do
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    let alive = true;
    const draw = () => afterLoad(m, () => {
      if (!lines.current.reach.features.length && !lines.current.numbers.features.length && !m.getSource(INFO_REACH_SOURCE)) return;
      const L = infoLayers(theme, "", info?.look);
      put(m, INFO_REACH_SOURCE, lines.current.reach, L.reach);
      put(m, INFO_NUMBER_SOURCE, lines.current.numbers, L.numbers, NUMBER_CLUSTER);
    });
    lines.current = { reach: EMPTY_INFO, numbers: EMPTY_INFO };
    let undo = draw();
    if (info && (info.reach || info.marks.length)) {
      infoOverlay(at.atlas, info).then((got) => {
        if (!alive) return;
        lines.current = got;
        undo();
        undo = draw();
      }).catch((e) => onError?.(e instanceof Error ? e : new Error(String(e))));
    }
    return () => { alive = false; undo(); };
    // keyed by the marks' own key (a caller hands a new object each render); a theme re-colours below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info?.key, at.atlas, map.current]);
  // A NEW THEME re-colours the lines' layers (their data stays)
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    return afterLoad(m, () => {
      if (!m.getSource(INFO_REACH_SOURCE)) return;
      const L = infoLayers(theme, "", info?.look);
      put(m, INFO_REACH_SOURCE, lines.current.reach, L.reach);
      put(m, INFO_NUMBER_SOURCE, lines.current.numbers, L.numbers, NUMBER_CLUSTER);
    });
  }, [theme, map.current]);  // eslint-disable-line react-hooks/exhaustive-deps
  // (owner 2026-11-30, C) A TAP ON A CLUSTER zooms in to where it splits: the source's own expansion zoom, on the cluster
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const onClick = (e: maplibregl.MapMouseEvent) => {
      // only a map with Info marks asks (the browse map's taps are never slowed or touched)
      const i = infoNow.current;
      if (!i || (!i.marks.length && !i.access?.length)) return;
      const layers = Object.keys(INFO_CLUSTER_LAYERS).filter((id) => m.getLayer(id));
      if (!layers.length) return;
      const hit = clusterTap(m.queryRenderedFeatures([[e.point.x - CLUSTER_TAP / 2, e.point.y - CLUSTER_TAP / 2], [e.point.x + CLUSTER_TAP / 2, e.point.y + CLUSTER_TAP / 2]], { layers }) as never);
      if (!hit) return;
      const src = m.getSource(hit.source) as maplibregl.GeoJSONSource | undefined;
      // (W46) a cluster drawn from a source the map no longer has: said, never a tap that quietly does nothing
      if (!src) { onError?.(new Error(`info marks: a tapped cluster's source ${hit.source} is gone`)); return; }
      src.getClusterExpansionZoom(hit.clusterId)
        .then((zoom) => m.easeTo({ center: [hit.lon, hit.lat], zoom }))
        .catch((err: unknown) => onError?.(err instanceof Error ? err : new Error(String(err))));
    };
    m.on("click", onClick);
    return () => { m.off("click", onClick); };
  }, [map.current]);  // eslint-disable-line react-hooks/exhaustive-deps
  // THE ACCESS MARKS: their own clustered source, now
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    return afterLoad(m, () => {
      const data = accessData(infoNow.current?.access);
      if (!data.features.length && !m.getSource(INFO_ACCESS_SOURCE)) return;
      put(m, INFO_ACCESS_SOURCE, data, infoLayers(theme, "", info?.look).access, ACCESS_CLUSTER);
    });
  }, [accessKey, theme, map.current]);  // eslint-disable-line react-hooks/exhaustive-deps
}
