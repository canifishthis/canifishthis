/**
 * (T1332) FROZEN RUN SHEETS for the Info card's tests: `runSheet`'s output for two real waters (the Fraser at Hope, many
 * seasons and species; the Englishman, a DFO run with counts), copied once into `fixtures/*.json` and never read from a
 * live path. `year` is held as 73 characters of 0/1 and handed back as the booleans `RunRowVM` has. The words of the day shown and
 * `entry` (T1861: dates at the sea) and `someYears` (T1868) came later: they are told from the copied dates, as `runSheet` tells them.
 */
import { inDates, runNowWords, type RunRowVM, type RunSheetVM } from "@app/core";
import fraser from "./fixtures/runs-fraser-hope.json";
import englishman from "./fixtures/runs-englishman.json";

interface Frozen { readonly pentad: number; readonly sheet: Omit<RunSheetVM, "rows" | "pentad"> & { readonly rows: readonly (Omit<RunRowVM, "year"> & { readonly year: string })[] } }

const vmOf = (f: Frozen, pentad = f.pentad): RunSheetVM => ({
  ...f.sheet, pentad,
  rows: f.sheet.rows.map((r) => {
    const now = r.year[pentad] === "1", entry = r.dates?.startsWith("Enters fresh water") ?? false;
    const most = /^Most years (\w+ \d+) – (\w+ \d+)/.exec(r.dates ?? "");
    const does = { entry, now, someYears: now && most !== null && !inDates([most[1]!, most[2]!], pentad) };
    return { ...r, year: Array.from(r.year, (c) => c === "1"), ...does, nowWords: runNowWords(does, pentad) };
  }) as RunRowVM[],
});

export const fraserHope = (pentad?: number): RunSheetVM => vmOf(fraser as unknown as Frozen, pentad);
export const englishmanRiver = (pentad?: number): RunSheetVM => vmOf(englishman as unknown as Frozen, pentad);
