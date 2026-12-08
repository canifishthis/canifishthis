/**
 * (T1403 item 4) THE DEPTH LINES' LABELS IN THE DEPTH UNITS SETTING, on the web map: the style is built with metres, so a
 * change of the setting (and the first load, when it is feet) writes each depth label layer's `text-field` (`depth-unit.ts`).
 */
import { useEffect } from "react";
import { depthTextFields, useMapDepthUnit } from "../depth-unit";
import { MAP_STYLE } from "../style";
import { afterLoad } from "./ready";
import type { WebMapRefs } from "./refs";

export function useDepthLabels(refs: WebMapRefs) {
  const unit = useMapDepthUnit();
  const { map } = refs;
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    return afterLoad(m, () => {
      for (const [id, field] of depthTextFields(MAP_STYLE.layers as never, unit))
        if (m.getLayer(id)) m.setLayoutProperty(id, "text-field", field as never);
    });
  }, [map, unit, map.current]);   // eslint-disable-line react-hooks/exhaustive-deps
}
