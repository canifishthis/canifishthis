/**
 * (T1378, owner 2026-12-03 pick A: "the layer switch on every map") THE GROUND OF A MAP THAT HAS NO LAYERS BUTTON OF ITS OWN.
 * Satellite is ONE app-wide choice (the Layers sheet's Map / Satellite): a map drawn from `mm.basemap` shows it, so it needs
 * the same switch. The Shell holds the choice and offers it here, so a water's map and the spot location picker draw the
 * ground and open the SAME Layers sheet through the SAME rail button (`MapRail`): nothing new is designed.
 *
 * The Shell mounts ONE Layers sheet for every screen it returns; the picker's holds the ground rows alone (Map, Satellite):
 * no switches (it draws no overlays) and no Corridors row (it opens a menu page the picker has no room for).
 */
import { createContext, useContext, useEffect, useMemo } from "react";
import type { CorridorDraw } from "@app/core/corridors";
import type { Camera, MapProps } from "@app/map";

/** which entries the one Layers sheet holds: a browse map's own, a water's small maps and map (ground alone, T1825), the picker's (ground alone, no Corridors row) */
export type MapGroundKind = "browse" | "water" | "picker";

export interface MapGround {
  /** the ground the maps draw (`mm.basemap`): satellite while it is chosen and can be reached (or a saved corridor holds it) */
  readonly basemap: MapProps["basemap"];
  readonly onImageryError: MapProps["onImageryError"];
  /** a phone's saved satellite corridors (null on the web and where none are drawn) */
  readonly corridors: CorridorDraw | null;
  /** the picker's camera at rest, so the scene (saved satellite on screen, offline) follows the picker's own view */
  readonly noteCamera: (at: Camera) => void;
  /** (T1378) open the Shell's Layers sheet (the ground rows): the small maps' button */
  readonly open: (kind: MapGroundKind) => void;
  /** (Facts map bar) the drawn map or the satellite picture, chosen on the map itself */
  readonly satellite: boolean; readonly choose: (satellite: boolean) => void;
  /** the picker is the map in front (true) or has closed (false) */
  readonly pick: (on: boolean) => void;
}

const Ground = createContext<MapGround | null>(null);
export const MapGroundProvider = Ground.Provider;
/** null where no Shell holds the choice (a test of the picker alone): the map keeps its drawn ground and shows no button */
export const useMapGround = (): MapGround | null => useContext(Ground);

/** What the spot location picker is handed to draw the app's ground and offer the switch (spread onto its `MapScreen`). */
export type GroundMap = { basemap?: MapProps["basemap"]; onImageryError?: MapProps["onImageryError"]; corridors?: CorridorDraw | null;
                          onLayers?: () => void; onMoved?: (at: Camera) => void };

/** The spot location picker's ground: the app's choice and the rail's Layers button (the Shell's one sheet, the ground rows alone); it is the map in front while mounted. */
export function useGroundMap(): GroundMap {
  const g = useMapGround();
  const pick = g?.pick;
  useEffect(() => { pick?.(true); return () => pick?.(false); }, [pick]);
  return useMemo(() => g ? { basemap: g.basemap, onImageryError: g.onImageryError, corridors: g.corridors, onLayers: () => g.open("picker"), onMoved: g.noteCamera } : {}, [g]);
}
