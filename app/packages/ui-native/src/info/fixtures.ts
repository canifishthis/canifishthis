/**
 * (T1332) FROZEN RUN SHEETS for the Info card's tests: `runSheet`'s output for two real waters (the Fraser at Hope, many
 * seasons and species; the Englishman, a DFO run with counts), copied once into `fixtures/*.json` and never read from a
 * live path. `year` is held as 73 characters of 0/1 and handed back as the booleans `RunRowVM` has.
 */
import type { RunRowVM, RunSheetVM } from "@app/core";
import fraser from "./fixtures/runs-fraser-hope.json";
import englishman from "./fixtures/runs-englishman.json";

interface Frozen { readonly pentad: number; readonly sheet: Omit<RunSheetVM, "rows" | "pentad"> & { readonly rows: readonly (Omit<RunRowVM, "year"> & { readonly year: string })[] } }

const vmOf = (f: Frozen, pentad = f.pentad): RunSheetVM => ({
  ...f.sheet, pentad,
  rows: f.sheet.rows.map((r) => ({ ...r, year: Array.from(r.year, (c) => c === "1"), now: r.year[pentad] === "1" })) as RunRowVM[],
});

export const fraserHope = (pentad?: number): RunSheetVM => vmOf(fraser as unknown as Frozen, pentad);
export const englishmanRiver = (pentad?: number): RunSheetVM => vmOf(englishman as unknown as Frozen, pentad);
