/**
 * (T1386) THE PHONE MAP'S USAGE GUARD, as the map and the screens around it read it. The app (`apps/mobile`) holds the
 * answer the feeds worker gave (`@app/data` `createMapGuard`) and provides it here; `@app/core` `mapGuardView` turns the
 * owner's step into what is allowed. Nothing provided (the web, a test of one part) = everything on: the web's map is
 * MapLibre, not Mapbox, and is never held.
 */
import { createContext, useContext } from "react";
import { GUARD_OPEN, type MapGuardView } from "@app/core";

export interface MapGuardState {
  readonly view: MapGuardView;
  /** the first answer is in (or none will come soon): a phone with no answer yet and none kept waits a moment before it draws */
  readonly settled: boolean;
  /** a phone map was drawn: remembered for good, so a step-2 switch never takes a map this phone has drawn */
  readonly drew: () => void;
}

export const MAP_GUARD_OPEN: MapGuardState = { view: GUARD_OPEN, settled: true, drew: () => {} };
export const MapGuardContext = createContext<MapGuardState>(MAP_GUARD_OPEN);
export const useMapGuard = (): MapGuardState => useContext(MapGuardContext);
