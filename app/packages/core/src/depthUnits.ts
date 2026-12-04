/**
 * (T1397, owner 2026-12-04 "A: a More setting") DEPTH IN METRES OR FEET, NEVER BOTH. One choice, kept on the device
 * (More > Settings > Display), and every depth the reader sees is written in it: the Facts tiles, the depth chart's
 * figures, the depth colours' key. Metres until the reader picks feet; a saved value that is absent or unknown reads as
 * metres. The conversion and the strings are here and nowhere else (rules 24-25).
 */
import { grouped } from "./grouped";

export type DepthUnit = "metres" | "feet";
export const DEFAULT_DEPTH_UNIT: DepthUnit = "metres";

/** Feet in one metre (1 ft = 0.3048 m exactly). */
const FT_PER_M = 1 / 0.3048;

/** The saved text of the choice: "metres" or "feet". An absent or unknown value is metres. */
export function parseDepthUnit(saved: string | null | undefined): DepthUnit {
  return (saved ?? "").trim() === "feet" ? "feet" : DEFAULT_DEPTH_UNIT;
}

/** More > Settings > Display, "Depth units": plain words for a reader with English as a second language. */
export const DEPTH_UNIT_WORDS = {
  label: "Depth units",
  hint: "Show every depth in metres or in feet.",
  choices: { metres: "Metres", feet: "Feet" },
} as const satisfies { readonly label: string; readonly hint: string; readonly choices: Readonly<Record<DepthUnit, string>> };

/** A number of metres as whole feet (the key's steps; a depth's own text is `depthText`). */
export const feetOf = (m: number): number => Math.round(m * FT_PER_M);

/** The unit's short mark, as a key's column heading says it. */
export const depthUnitMark = (unit: DepthUnit): string => (unit === "feet" ? "ft" : "m");

/** A depth in the one unit: metres whole from 10 m and one decimal under it ("101 m", "4.5 m"); feet whole, grouped ("331 ft"). */
export function depthText(m: number, unit: DepthUnit): string {
  if (unit === "feet") return `${grouped(feetOf(m))} ft`;
  return `${m >= 10 ? String(Math.round(m)) : String(Math.round(m * 10) / 10)} m`;
}
