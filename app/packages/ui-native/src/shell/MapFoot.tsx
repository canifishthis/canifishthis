/**
 * (T1189) THE FOOT OF EVERY MAP TAB, drawn by the Shell's `map-foot` block: which tab's foot is in front, held until the map has
 * drawn that tab's colours (`HeldKey`, T566). It only chooses; each tab's foot is its own file (so a lane that changes one opens only
 * it): `RulesFoot.tsx` and `MapLegend.tsx` (the Rules map), `ConditionsFoot.tsx`, `InfoFoot.tsx`. Every foot but a plain water colouring's
 * opens with the floating line (`FootLine.tsx`): the picker and the credit as one line over the map.
 */
import type { HeldLookStore } from "@app/ui";
import type { FishImages } from "../regs/types";
import type { Palette } from "../theme";
import { ChangeKey, changeKeyOn } from "./ChangeKey";
import { InfoFoot } from "./InfoFoot";
import { MapLegend } from "./MapLegend";
import type { MapColouring } from "./useMapColouring";

export function MapFoot({ col, tab, legend, info, palette, theme, mapDay, look, fishImages, bottom, onLine }: {
  col: MapColouring;
  /** the tab the held key is for (`map`, `conditions`, `runs`) */
  tab: string;
  /** the Shell's call: a Rules or Conditions foot is drawn (browsing, search closed, something coloured by a value) */
  legend: boolean;
  /** the Shell's call: the Info foot is drawn */
  info: boolean;
  palette: Palette; theme: string; mapDay: Date | null;
  look?: HeldLookStore<unknown>;
  fishImages?: FishImages;
  /** the foot's height: the keys that float on the map stand over it */
  bottom: number;
  /** the floating line's own height, for the © */
  onLine?: (h: number) => void;
}) {
  return (
    <>
      {legend && <MapLegend col={col} conditions={tab === "conditions"} palette={palette} theme={theme} mapDay={mapDay} look={look} onLine={onLine} />}
      {/* (T1284) Change on: its colour key is on the map, as the Runs key is; never under Level (it answers as Now) or Temperature */}
      {legend && changeKeyOn(tab, col.horizon, col.flowParam) && <ChangeKey theme={theme} palette={palette} bottom={bottom} />}
      {/* (T261) the Info (Runs) map's foot: the picker, the run-size key, the date slider and the species */}
      {info && <InfoFoot col={col} palette={palette} theme={theme} fishImages={fishImages} bottom={bottom} onLine={onLine} />}
    </>
  );
}
