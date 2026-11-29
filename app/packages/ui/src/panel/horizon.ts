/**
 * THE HORIZON: how far ahead the Conditions map is painted and the panel answers — the chips every control draws, what
 * a chip's tap does, and the one state the Shell holds.
 */
import { useMemo, useState } from "react";
import type { Horizon } from "@app/data";
import { ROW_HORIZONS, horizonChipLabel, horizonDateChip, bcNow, mapHorizon } from "@app/core";
import type { FlowParam } from "../mapModes";

export interface HorizonChipVM {
  day: Horizon; chip: string; label: string; on: boolean;
}

/**
 * THE HORIZON CHIPS, for every control that offers them — the panel's header (the map's day is picked on the foot's tiles, T1189).
 * One function over core's days and words, so a control cannot list a different day or name one differently. T1189 (owner
 * 2026-11-28): the days are the foot row's: Now .. +7 (`ROW_HORIZONS`); Change is the foot row's own last cell, not a chip here
 * (T1284), so the one horizon state never holds a day with no control. The day lit is the one answered (`flowHorizon`): under Level a held day answers as Now.
 */
export function horizonChips(on: Horizon, quantity?: FlowParam, now: Date = bcNow()): HorizonChipVM[] {
  const lit = quantity === undefined ? on : flowHorizon(on, quantity);
  return ROW_HORIZONS.map((d) =>
    // (T367) a day's chip is its date ("Wed 5"), the device's today the count's start
    ({ day: d, chip: horizonDateChip(d, now), label: horizonChipLabel(d, d === lit), on: d === lit }));
}

/**
 * THE HORIZON THE MAP AND PANEL ACT ON for this quantity: the chosen one under Flow; Level and Temperature have no forecast,
 * so they answer as Now. The choice itself is kept, so switching back to Flow returns to the held day — no effect, no reset.
 */
export function flowHorizon(h: Horizon, quantity: FlowParam): Horizon {
  return quantity === "discharge" ? h : 0;
}

/** The one horizon state the Shell holds and both controls set — see `useHorizon`. */
export interface HorizonState {
  horizon: Horizon;
  chips: readonly HorizonChipVM[];
  pick: (d: Horizon) => void;
}

/**
 * ONE HORIZON, TWO CONTROLS (owner 2026-10-20). The map's corner control and the panel's
 * header both draw `chips` and call `pick`, so choosing +10 on the map is what the panel
 * opens on, and stepping back to Now in the panel is what the map then paints. 0 is where
 * it opens: a forecast is what you ask for, never what you are shown without asking.
 */
export function useHorizon(initial: Horizon = 0): HorizonState {
  // (T1189, T1284) a day past the row (+8..+10) opens on Now: a link that carries one still works, it just starts at Now (deliberate); Change is the foot's last cell and is kept
  const [horizon, pick] = useState<Horizon>(mapHorizon(initial));
  const chips = useMemo(() => horizonChips(horizon), [horizon]);
  return { horizon, chips, pick };
}
