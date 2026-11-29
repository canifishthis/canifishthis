/**
 * (T1214 review) WHICH MAP IS IN FRONT. A page laid over the browse map (a water's own page) wraps itself in this with a
 * higher number; the maps under it keep the default 0. The rail's + / − zoom the highest layer under the press — not the
 * newest-mounted map, because a landing's browse map is warmed behind the water AFTER the water's map mounts.
 */
import { createContext, useContext } from "react";

export const MapLayerContext = createContext(0);
export const useMapLayer = (): number => useContext(MapLayerContext);
