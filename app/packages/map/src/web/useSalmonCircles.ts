/**
 * (T812) THE CLOSED-AREA CIRCLES on the web map (`../salmon-circles.ts`): one GeoJSON source and its three layers, under
 * the streams; (T1801) on the Standard map the same layers hold the closed parts of lakes. The data follows the salmon facts, the day, the legend's "only" and the stream's mode; the layers follow
 * the theme. Re-added on `styledata` if a style change dropped them (a theme switch rebuilds the style).
 */
import { useEffect, useRef } from "react";
import { reportFailure } from "@app/core";
import type * as maplibregl from "maplibre-gl";
import type { MapProps } from "../map-props";
import { SALMON_CIRCLE_BEFORE, SALMON_CIRCLE_SOURCE, closedAreasData, salmonCircleLayers } from "../salmon-circles";
import { afterLoad, styledOnce } from "./ready";
import type { WebMapRefs } from "./refs";

type Layer = Parameters<maplibregl.Map["addLayer"]>[0];

/**
 * (#50 review) The layer the circles go under: the streams (`SALMON_CIRCLE_BEFORE`), so a closed creek mouth never covers
 * the water's own line. A style without it is a defect: REPORTED, and the circles are not drawn (null) — never silently
 * put on top of everything (no silent fallbacks).
 */
export function circlesBefore(m: Pick<maplibregl.Map, "getLayer">): string | null {
  if (m.getLayer(SALMON_CIRCLE_BEFORE)) return SALMON_CIRCLE_BEFORE;
  reportFailure(new Error(`salmon circles: the map style has no "${SALMON_CIRCLE_BEFORE}" layer to draw them under`));
  return null;
}

export function useSalmonCircles({ map }: WebMapRefs, areas: Parameters<typeof closedAreasData>[0],
                                modes: MapProps["modes"], theme: string) {
  const data = closedAreasData(areas, modes?.stream);
  const dataNow = useRef(data);
  dataNow.current = data;
  const key = JSON.stringify(data.features);      // the rings too: a new release may redraw a shape under the same id (T1801)
  // the layers, in this theme: added once the style has loaded, and again whenever a style change has dropped them
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    let alive = true;
    const ensure = () => {
      // the style having loaded ONCE, not `isStyleLoaded()` (false for as long as any tile or the sprite loads: a theme
      // switch re-adds the layers while the new sprite is in flight, and no later `styledata` was to come, T1400)
      if (!alive || !styledOnce.has(m)) return;
      const before = circlesBefore(m);
      if (before === null) return;
      if (!m.getSource(SALMON_CIRCLE_SOURCE)) m.addSource(SALMON_CIRCLE_SOURCE, { type: "geojson", data: dataNow.current as never });
      for (const l of salmonCircleLayers(theme) as Layer[]) {
        if (m.getLayer(l.id)) continue;
        m.addLayer(l, before);
      }
    };
    const undo = afterLoad(m, ensure);
    m.on("styledata", ensure);
    return () => {
      alive = false;
      undo();
      m.off("styledata", ensure);
      for (const l of salmonCircleLayers(theme)) if (m.getLayer(l.id)) m.removeLayer(l.id);
    };
  }, [theme, map.current]);  // eslint-disable-line react-hooks/exhaustive-deps
  // the data: the day's circles (Salmon) or closed lake parts (Standard, T1801), or none
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const apply = () => {
      const src = m.getSource(SALMON_CIRCLE_SOURCE) as { setData?: (d: unknown) => void } | undefined;
      if (!src?.setData) return false;
      src.setData(dataNow.current);
      return true;
    };
    if (apply()) return;
    const h = () => { if (apply()) m.off("styledata", h); };
    m.on("styledata", h);
    return () => { m.off("styledata", h); };
  }, [key, map.current]);  // eslint-disable-line react-hooks/exhaustive-deps
}
