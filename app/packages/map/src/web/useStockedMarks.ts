/**
 * (T200) THE STOCKED LAKES' BADGES on the web map (`../stocked-marks.ts`), over the map's layers and under the reader's own marks and location, as on
 * the phone (`../native/mapbox/View.tsx`); added again when a style change dropped them. (T2125) And the lakes with a depth chart (`../chart-marks.ts`), in the
 * same way: the one or the other is on the map, never both.
 */
import { useEffect, useRef } from "react";
import type * as maplibregl from "maplibre-gl";
import type { MapProps } from "../map-props";
import { CHART_CLUSTER, CHART_LAYER_IDS, CHART_SOURCE, chartData, chartImages, chartLayers } from "../chart-marks";
import { STOCKED_CLUSTER, STOCKED_GROUP_SOURCE, STOCKED_LAYER_IDS, STOCKED_SOURCE, stockedData, stockedGroupData, stockedGroupLayers, stockedGroupZoom, markTaps, stockedHit,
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
const under = (m: maplibregl.Map) => m.getLayersOrder().find((id) => OVER.has(id));

/** what one kind of marks puts on the map: its pictures, its sources (`data`: made anew when the marks change) and its layers */
export interface Kind<M> {
  readonly images: (theme: string) => readonly { readonly id: string; readonly pixelRatio: number }[];
  readonly sources: readonly { readonly id: string; readonly data: (marks: M | null | undefined, theme: string) => unknown; readonly options?: object }[];
  readonly layers: (theme: string) => readonly unknown[];
  readonly ids: readonly string[];
  /** a layer of the map's own that they go under; absent, or not drawn now: under the reader's own marks alone */
  readonly before?: string;
}
const STOCKED: Kind<NonNullable<MapProps["stocked"]>> = {
  images: (theme) => stockedImages(theme), ids: STOCKED_LAYER_IDS, layers: (theme) => [...stockedLayers(), ...stockedGroupLayers(theme)],
  sources: [{ id: STOCKED_SOURCE, data: stockedData }, { id: STOCKED_GROUP_SOURCE, data: stockedGroupData, options: STOCKED_CLUSTER }],
};
const CHARTS: Kind<NonNullable<MapProps["charts"]>> = {
  images: chartImages, ids: CHART_LAYER_IDS, layers: chartLayers, sources: [{ id: CHART_SOURCE, data: chartData, options: CHART_CLUSTER }],
};

export function useStockedMarks(refs: WebMapRefs, marks: MapProps["stocked"], charts: MapProps["charts"], theme: string) {
  useMarks(refs, STOCKED, marks, theme, !!marks?.length);
  useMarks(refs, CHARTS, charts, theme, !!charts?.length);
}

/** `on`: there is something to draw; off, its sources and layers are not on the map */
export function useMarks<M>({ map }: WebMapRefs, kind: Kind<M>, marks: M | null | undefined, theme: string, on: boolean) {
  const now = useRef(marks);
  now.current = marks;
  useEffect(() => {
    const m = map.current;
    if (!m || !on) return;
    let alive = true;
    const images = kind.images(theme);   // drawn once: `styledata` comes often
    const ensure = () => {
      if (!alive || !styledOnce.has(m)) return;
      for (const g of images) if (!m.hasImage(g.id)) m.addImage(g.id, g as unknown as ImageData, { pixelRatio: g.pixelRatio });
      for (const s of kind.sources) if (!m.getSource(s.id)) m.addSource(s.id, { type: "geojson", data: s.data(now.current, theme) as never, ...s.options } as never);
      for (const l of kind.layers(theme) as Layer[]) if (!m.getLayer(l.id)) m.addLayer(l, kind.before && m.getLayer(kind.before) ? kind.before : under(m));
    };
    const undo = afterLoad(m, ensure);
    m.on("styledata", ensure);
    return () => {
      alive = false;
      undo();
      m.off("styledata", ensure);
      for (const id of kind.ids) if (m.getLayer(id)) m.removeLayer(id);
      for (const { id } of kind.sources) if (m.getSource(id)) m.removeSource(id);
    };
  }, [on, theme, map.current]);  // eslint-disable-line react-hooks/exhaustive-deps
  // a new day or a new feed: the marks alone
  useEffect(() => {
    for (const s of kind.sources) (map.current?.getSource(s.id) as Source)?.setData?.(s.data(marks, theme));
  }, [marks, theme]);  // eslint-disable-line react-hooks/exhaustive-deps
}

/** The lake or the group whose mark is under a click, or null. */
export function hitStocked(m: maplibregl.Map, x: number, y: number) {
  const layers = [...STOCKED_LAYER_IDS, ...CHART_LAYER_IDS].filter((id) => m.getLayer(id));
  if (!layers.length) return null;
  const { lat, lng } = m.unproject([x, y]);
  for (const ask of markTaps(layers)) {
    const hit = ask.length ? stockedHit(m.queryRenderedFeatures(tapBox(x, y) as never, { layers: ask }), { lat, lon: lng }) : null;
    if (hit) return hit;
  }
  return null;
}

/** A click on a group zooms in to where it parts (the source's own expansion zoom, as an Info cluster). */
export async function openStockedGroup(m: maplibregl.Map, g: { readonly clusterId: number; readonly lat: number; readonly lon: number }) {
  const src = (m.getSource(STOCKED_GROUP_SOURCE) ?? m.getSource(CHART_SOURCE)) as maplibregl.GeoJSONSource | undefined;
  // (W46) a group drawn from a source the map no longer has: said, never a tap that quietly does nothing
  if (!src) throw new Error(`stocked lakes: a tapped group's source ${STOCKED_GROUP_SOURCE} or ${CHART_SOURCE} is gone`);
  m.easeTo({ center: [g.lon, g.lat], zoom: stockedGroupZoom(await src.getClusterExpansionZoom(g.clusterId)) });
}
