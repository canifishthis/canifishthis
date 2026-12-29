/**
 * (T200) THE STOCKED LAKES' BADGES on the web map (`../stocked-marks.ts`), over the map's layers and under the reader's own marks and location, as on
 * the phone (`../native/mapbox/View.tsx`); added again when a style change dropped them.
 */
import { useEffect, useRef } from "react";
import type * as maplibregl from "maplibre-gl";
import type { MapProps } from "../map-props";
import { STOCKED_CLUSTER, STOCKED_GROUP_SOURCE, STOCKED_LAYER_IDS, STOCKED_SOURCE, stockedData, stockedGroupData, stockedGroupLayers, stockedGroupZoom, stockedHit,
         stockedImages, stockedLayers } from "../stocked-marks";
import { tapBox } from "../sections";
import { MARK_LABEL, MARK_RING, PIN_ICON } from "../point-marks";
import { ME_ACCURACY } from "./useMe";
import { afterLoad, styledOnce } from "./ready";
import type { WebMapRefs } from "./refs";

type Layer = Parameters<maplibregl.Map["addLayer"]>[0];
type Source = { setData?: (d: unknown) => void } | undefined;

/** the first of the reader's own layers drawn now (the web has no spots): the badges go under it (none: on top) */
const OVER = new Set<string>([ME_ACCURACY, PIN_ICON, MARK_RING, MARK_LABEL]);
export const under = (m: maplibregl.Map) => m.getLayersOrder().find((id) => OVER.has(id));

export function useStockedMarks({ map }: WebMapRefs, marks: MapProps["stocked"], theme: string) {
  const on = !!marks?.length;
  const now = useRef(marks);
  now.current = marks;
  useEffect(() => {
    const m = map.current;
    if (!m || !on) return;
    let alive = true;
    const images = stockedImages(theme);   // drawn once: `styledata` comes often
    const ensure = () => {
      if (!alive || !styledOnce.has(m)) return;
      for (const g of images) if (!m.hasImage(g.id)) m.addImage(g.id, g as unknown as ImageData, { pixelRatio: g.pixelRatio });
      if (!m.getSource(STOCKED_SOURCE)) m.addSource(STOCKED_SOURCE, { type: "geojson", data: stockedData(now.current, theme) as never });
      if (!m.getSource(STOCKED_GROUP_SOURCE)) m.addSource(STOCKED_GROUP_SOURCE, { type: "geojson", data: stockedGroupData(now.current) as never, ...STOCKED_CLUSTER });
      for (const l of [...stockedLayers(), ...stockedGroupLayers(theme)] as Layer[]) if (!m.getLayer(l.id)) m.addLayer(l, under(m));
    };
    const undo = afterLoad(m, ensure);
    m.on("styledata", ensure);
    return () => {
      alive = false;
      undo();
      m.off("styledata", ensure);
      for (const id of STOCKED_LAYER_IDS) if (m.getLayer(id)) m.removeLayer(id);
      for (const id of [STOCKED_SOURCE, STOCKED_GROUP_SOURCE]) if (m.getSource(id)) m.removeSource(id);
    };
  }, [on, theme, map.current]);  // eslint-disable-line react-hooks/exhaustive-deps
  // a new day or a new feed: the marks alone
  useEffect(() => {
    (map.current?.getSource(STOCKED_SOURCE) as Source)?.setData?.(stockedData(marks, theme));
    (map.current?.getSource(STOCKED_GROUP_SOURCE) as Source)?.setData?.(stockedGroupData(marks));
  }, [marks, theme]);  // eslint-disable-line react-hooks/exhaustive-deps
}

/** The stocked lake or the group whose mark is under a click, or null. */
export function hitStocked(m: maplibregl.Map, x: number, y: number) {
  const layers = STOCKED_LAYER_IDS.filter((id) => m.getLayer(id));
  if (!layers.length) return null;
  const { lat, lng } = m.unproject([x, y]);
  return stockedHit(m.queryRenderedFeatures(tapBox(x, y) as never, { layers }), { lat, lon: lng });
}

/** A click on a group zooms in to where it parts (the source's own expansion zoom, as an Info cluster). */
export async function openStockedGroup(m: maplibregl.Map, g: { readonly clusterId: number; readonly lat: number; readonly lon: number }) {
  const src = m.getSource(STOCKED_GROUP_SOURCE) as maplibregl.GeoJSONSource | undefined;
  // (W46) a group drawn from a source the map no longer has: said, never a tap that quietly does nothing
  if (!src) throw new Error(`stocked lakes: a tapped group's source ${STOCKED_GROUP_SOURCE} is gone`);
  m.easeTo({ center: [g.lon, g.lat], zoom: stockedGroupZoom(await src.getClusterExpansionZoom(g.clusterId)) });
}
