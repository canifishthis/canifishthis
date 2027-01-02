/** (T2196) The list of forecasts at one gauge says what its table says: one value, one day's limits. */
import { describe, expect, it } from "vitest";
import type { Band } from "@app/core";
import type { Forecast } from "@app/data";
import { indexOfDay, runDays } from "./outlook";
import { outlookOf } from "./standingChart";

const NOW = Date.parse("2027-01-01T20:00:00Z");
// the low end of normal climbs through the first days, so a level flow that is normal today is low from the 3rd on
const year: (Band | null)[] = Array.from({ length: 365 }, (_, k) => [10, 30 + k, 45, 70, 100] as unknown as Band);
const near = { at: ["2027-01-01T19:30:00Z"], values: [31.9], band: [year[0]!] };
const run = (mid: (number | null)[]) => ({ model: "RIFFLE", series: { step: "1d", at: mid.map((_, i) => `2027-01-0${i + 2}T12:00:00-08:00`), mid, lo: [], hi: [] } }) as unknown as Forecast;

describe("a forecast's seven days at a gauge", () => {
  it("each has the table's own word, by that day's normal range", () => {
    const r = run([32, 31.9, 31.9, 72, 120, 50, 20]), days = runDays(near, r, year, NOW);
    expect(days.map((d) => d.band)).toEqual(["normal", "below", "below", "above", "much-above", "normal", "below"]);
    const table = outlookOf({ ...near, forecast: r.series, bandOn: (d) => year[indexOfDay(d)] ?? null }).rows.filter((x) => x.forecast);
    expect(table.map((x) => x.standing)).toEqual(days.slice(0, table.length).map((d) => d.band));
    expect(table.length).toBeGreaterThan(4);
  });
  it("no run or no reading: no word, never a guess", () => {
    expect(runDays(near, null, year, NOW).every((d) => d.band === null)).toBe(true);
    expect(runDays(null, run([32]), year, NOW).every((d) => d.band === null)).toBe(true);
  });
});
