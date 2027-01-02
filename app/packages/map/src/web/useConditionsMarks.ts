/** (T2198) THE CONDITIONS MAP'S ARROWS, TEMPERATURE LABELS AND DROPS on the web map (`../conditions-marks.ts`); the phone's: `../native/mapbox/View.tsx`. */
import type * as maplibregl from "maplibre-gl";
import { DROP, DROP_BEFORE, DROP_SOURCE, SIGN_FAR, SIGN_NAME, SIGN_NEAR, SIGN_SOURCE, WARMTH, WARMTH_SOURCE, dropData, dropImages, dropLayers, signData, signImages, signLayers, signTap,
         warmthData, warmthImages, warmthLayers } from "../conditions-marks";
import type { MapDrops, MapProps, MapSigns, MapTemperature } from "../map-props";
import { tapBox } from "../sections";
import type { WebMapRefs } from "./refs";
import { useMarks, type Kind } from "./useStockedMarks";

const SIGNS: Kind<MapSigns> = { images: signImages, sources: [{ id: SIGN_SOURCE, data: signData }], layers: signLayers, ids: [SIGN_NAME, SIGN_NEAR, SIGN_FAR] };
const WARMTHS: Kind<readonly MapTemperature[]> = { images: warmthImages, sources: [{ id: WARMTH_SOURCE, data: warmthData }], layers: warmthLayers, ids: [WARMTH], before: SIGN_NAME };   // under the arrows, whichever came first: the top one takes the room
const DROPS: Kind<MapDrops> = { images: dropImages, sources: [{ id: DROP_SOURCE, data: dropData }], layers: dropLayers, ids: [DROP], before: DROP_BEFORE };

export function useConditionsMarks(refs: WebMapRefs, c: MapProps["conditions"], theme: string) {
  useMarks(refs, DROPS, c?.drops, theme, !!c?.drops);
  useMarks(refs, WARMTHS, c?.temps, theme, !!c?.temps?.length);
  useMarks(refs, SIGNS, c?.signs, theme, !!c?.signs?.at.length);
}

/** The far arrow under a click, as where it takes the map, or null. */
export const hitSign = (m: maplibregl.Map, x: number, y: number) =>
  (m.getLayer(SIGN_FAR) ? signTap(m.queryRenderedFeatures(tapBox(x, y) as never, { layers: [SIGN_FAR] })) : null);
