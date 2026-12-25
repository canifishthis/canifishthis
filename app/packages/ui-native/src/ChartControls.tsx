/**
 * The questions a reader can change about a hydrograph.
 *
 * They are NOT view options. Each one changes what the chart claims:
 *
 *   discharge / level   the whole river, or one cross-section. A stage percentile moves
 *                       when the channel does; a discharge percentile does not. Offered
 *                       only where the bundle actually holds an envelope in that quantity,
 *                       so the control can never ask for a comparison that does not exist.
 *   72 hours / year     what the water is doing, or where today sits in its season.
 *
 * (T1938, owner 2026-12-25 "A: tabs, and the whole week in one row") Drawn as the card's own picker is: WHAT the chart shows as
 * `tabs`, its span of time as `cells`. A single option is not drawn: one choice is not a choice.
 */
import { CellRow, TabRow } from "./PickRows";
import type { Palette } from "./theme";

export function ChartControls<T extends string>({ palette, value, options, onPick, label, testID, coach, look }: {
  palette: Palette; value: T; look: "tabs" | "cells";
  /** each option: its id, its word on the control, and (optionally) its spoken name */
  options: readonly (readonly [T, string] | readonly [T, string, string])[];
  onPick: (v: T) => void; label: string; testID: string;
  /** (T456) the walkthrough's key for it */
  coach?: string;
}) {
  if (options.length < 2) return null;
  const Row = look === "tabs" ? TabRow : CellRow;
  return (
    <Row palette={palette} testID={testID} label={label} coach={coach}
         options={options.map(([id, text, said]) => ({ key: id, chip: text, label: said ?? text, on: id === value, onPress: () => onPick(id) }))} />
  );
}
