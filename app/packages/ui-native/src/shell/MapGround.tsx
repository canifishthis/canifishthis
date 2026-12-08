/**
 * (T1378, owner 2026-12-03 pick A: "the layer switch on every map") THE GROUND OF A MAP THAT HAS NO LAYERS BUTTON OF ITS OWN.
 * Satellite is ONE app-wide choice (the Layers sheet's Map / Satellite): a map drawn from `mm.basemap` shows it, so it needs
 * the same switch. The Shell holds the choice and offers it here, so a water's map and the spot location picker draw the
 * ground and open the SAME Layers sheet through the SAME rail button (`MapRail`): nothing new is designed.
 *
 * The picker is a full screen with no Shell sheets around it, so it opens its own sheet (`useGroundSheet`): the ground rows
 * alone (Map, Satellite), no switches and no Corridors row (it opens a menu page the picker has no room for).
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { LayersVM } from "@app/core";
import type { CorridorDraw } from "@app/core/corridors";
import type { Camera, MapProps } from "@app/map";
import { LayersSheet } from "../LayersSheet";
import type { Palette } from "../theme";

export interface MapGround {
  /** the ground the maps draw (`mm.basemap`): satellite while it is chosen and can be reached (or a saved corridor holds it) */
  readonly basemap: MapProps["basemap"];
  readonly onImageryError: MapProps["onImageryError"];
  /** a phone's saved satellite corridors (null on the web and where none are drawn) */
  readonly corridors: CorridorDraw | null;
  /** the ground rows alone: no Corridors row, no switches (the picker draws no overlays) */
  readonly vm: LayersVM;
  /** a ground row was pressed (`chooseLayer`) */
  readonly choose: (id: string) => void;
  /** the picker's camera at rest, so the scene (saved satellite on screen, offline) follows the picker's own view */
  readonly noteCamera: (at: Camera) => void;
  /** (T1378) open the Shell's Layers sheet (the ground rows): the small maps' button */
  readonly open: () => void;
  /** the picker is the map in front (true) or has closed (false) */
  readonly pick: (on: boolean) => void;
}

const Ground = createContext<MapGround | null>(null);
export const MapGroundProvider = Ground.Provider;
/** null where no Shell holds the choice (a test of the picker alone): the map keeps its drawn ground and shows no button */
export const useMapGround = (): MapGround | null => useContext(Ground);

/** What a map screen is handed to draw the app's ground and offer the switch. */
export interface GroundSheet {
  /** spread onto the `MapScreen` */
  readonly map: { basemap?: MapProps["basemap"]; onImageryError?: MapProps["onImageryError"]; corridors?: CorridorDraw | null;
                  onLayers?: () => void; onMoved?: (at: Camera) => void };
  /** render beside the map: the sheet the rail button opens */
  readonly sheet: ReactNode;
}

/** The spot location picker's ground: the app's choice, the rail's Layers button, its own sheet; it is the map in front while mounted. */
export function useGroundSheet(palette: Palette): GroundSheet {
  const g = useMapGround();
  const [open, setOpen] = useState(false);
  const pick = g?.pick;
  useEffect(() => { pick?.(true); return () => pick?.(false); }, [pick]);
  return useMemo(() => {
    if (!g) return { map: {}, sheet: null };
    return {
      map: { basemap: g.basemap, onImageryError: g.onImageryError, corridors: g.corridors, onLayers: () => setOpen(true), onMoved: g.noteCamera },
      sheet: <LayersSheet open={open} onClose={() => setOpen(false)} palette={palette} vm={g.vm} onChoose={g.choose} />,
    };
  }, [g, open, palette]);
}
