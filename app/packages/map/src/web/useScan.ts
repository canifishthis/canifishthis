/**
 * (T1910) THE WEB MAP'S SCANNED CHART (`MapProps.scan`, `../scan.ts`): its picture, its paper or the pale land under it, and what of the
 * map's own look steps back while it is on. Called right after `useLook` on purpose: a new look sets every layer's visibility again, so
 * the chart is taken off before it (this effect's cleanup) and laid on after it. A phone writes the same into its style (`native/style.ts`).
 */
import { useEffect } from "react";
import { infoLayers } from "../info-marks";
import type { MapProps } from "../map-props";
import { scanLook } from "../scan";
import { afterLoad } from "./ready";
import type { WebMapRefs } from "./refs";

/** the marks a map adds over its style: they stay, over the chart */
const isMark = (theme: string) => { const L = infoLayers(theme), ids = new Set([...L.reach, ...L.numbers, ...L.access].map((l) => l.id)); return (l: { id: string }) => ids.has(l.id); };

export function useScan({ map }: WebMapRefs, { scan, theme, look }: Pick<MapProps, "scan" | "theme"> & { /** the look's content: laid on again after a new one */ look: string }) {
  const key = scan ? JSON.stringify([scan.key, scan.image, scan.paper, scan.corners]) : "";
  useEffect(() => {
    const m = map.current;
    if (!m || !scan) return;
    let undo = () => {};
    const stop = afterLoad(m, () => {
      const mark = isMark(theme), all = m.getStyle().layers, L = scanLook(all.filter((l) => !mark(l)), scan, theme), top = all.find(mark)?.id;
      const was = L.hide.map((id) => [id, m.getLayoutProperty(id, "visibility") as "visible" | "none" | undefined] as const);
      for (const [id] of was) m.setLayoutProperty(id, "visibility", "none");
      for (const [id, s] of Object.entries(L.sources)) m.addSource(id, s as never);
      for (const { layer, under } of L.layers) m.addLayer(layer as never, under ?? top);
      undo = () => {
        if (!m.style) return;                           // the map is gone, and its layers with it
        for (const { layer } of L.layers) if (m.getLayer(layer.id)) m.removeLayer(layer.id);
        for (const id of Object.keys(L.sources)) if (m.getSource(id)) m.removeSource(id);
        for (const [id, v] of was) if (m.getLayer(id)) m.setLayoutProperty(id, "visibility", v ?? "visible");
      };
    });
    return () => { stop(); undo(); };
    // keyed by the chart's content: a caller hands a new object each render
  }, [key, theme, look, map.current]);  // eslint-disable-line react-hooks/exhaustive-deps
}
