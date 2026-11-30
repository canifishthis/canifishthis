import { describe, expect, it } from "vitest";
import { visitTable, type TableRecord } from "./visitTable";

// B.C. wall clock 2026-11-28 07:30 (UTC-7, `clock.ts`)
const AT = Date.UTC(2026, 10, 28, 14, 30);
const week = ["2026-11-21", "2026-11-22", "2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27"];
const full: TableRecord = {
  visitedAt: AT,
  weather: { tempC: 6.2, windKph: 8.4, pressureHpa: 1012,
             window: { before: { tempC: 4, cloudPct: 70, pressureHpa: 1009 }, at: { tempC: 6, cloudPct: 80, pressureHpa: 1012 },
                       after: { tempC: 7, cloudPct: 75, pressureHpa: 1013 } } },
  leadUp: { weather: week.map((date, i) => ({ date, maxC: 6 + i, minC: i, precipMm: i === 0 ? 8.25 : 0, windMaxKph: 15 - i })),
            gauge: week.map((date, i) => ({ date, discharge: 63 - i })) },
  flowAt: 42,
};
const row = (t: ReturnType<typeof visitTable>, k: string) => t.rows.find((r) => r.key === k)!;

describe("visitTable", () => {
  it("is seven days then the hour before, at and after, with the visit's own hour marked, and opens on the hours", () => {
    const t = visitTable(full);
    expect(t.cols.map((c) => c.head)).toEqual(["Sat 21", "Sun 22", "Mon 23", "Tue 24", "Wed 25", "Thu 26", "Fri 27", "6:30", "7:30", "8:30"]);
    expect(t.cols.filter((c) => c.at).map((c) => c.key)).toEqual(["at"]);
    expect(t.opensAt).toBe("end");
    expect(t.rows.map((r) => r.label)).toEqual(["Flow", "Air", "Rain", "Wind", "Cloud", "Pressure"]);
    for (const r of t.rows) expect(r.cells).toHaveLength(10);
  });

  it("fills a cell from the record: the week's daily figures and the three hours", () => {
    const t = visitTable(full);
    expect(row(t, "flow").cells).toEqual(["63", "62", "61", "60", "59", "58", "57", "", "42", ""]);
    expect(row(t, "air").cells.slice(0, 2)).toEqual(["6/0", "7/1"]);
    expect(row(t, "air").cells.slice(7)).toEqual(["4", "6", "7"]);
    expect(row(t, "rain").cells.slice(0, 2)).toEqual(["8.3", "0"]);
    expect(row(t, "wind").cells).toEqual(["15", "14", "13", "12", "11", "10", "9", "", "8", ""]);
    expect(row(t, "cloud").cells.slice(7)).toEqual(["70", "80", "75"]);
    expect(row(t, "pressure").cells.slice(7)).toEqual(["1009", "1012", "1013"]);
  });

  it("leaves a cell BLANK where the record holds nothing, never a neighbour's value or a guess", () => {
    const t = visitTable({ visitedAt: AT, weather: null, leadUp: null });
    for (const r of t.rows) expect(r.cells.every((c) => c === "")).toBe(true);
    expect(row(t, "flow").said[8]).toBe("Flow, 7:30, the visit: not recorded");
    // a day the service did not return is a day of nulls: blank, and its neighbours keep their own
    const gap = visitTable({ ...full, leadUp: { weather: full.leadUp!.weather!.map((d, i) => (i === 2 ? { ...d, maxC: null, minC: null, precipMm: null } : d)),
                                                gauge: full.leadUp!.gauge!.map((g, i) => (i === 2 ? { ...g, discharge: null } : g)) } });
    expect(row(gap, "air").cells.slice(1, 4)).toEqual(["7/1", "", "9/3"]);
    expect(row(gap, "rain").cells.slice(1, 4)).toEqual(["0", "", "0"]);
    expect(row(gap, "flow").cells.slice(1, 4)).toEqual(["62", "", "60"]);
    // a flow with no reading for the hour is blank, not the day's mean
    expect(row(visitTable({ ...full, flowAt: null }), "flow").cells[8]).toBe("");
  });

  it("says each cell aloud with its unit, or that it is not recorded", () => {
    const t = visitTable(full);
    expect(row(t, "rain").said[0]).toBe("Rain, Sat 21: 8.3 mm");
    expect(row(t, "cloud").said[0]).toBe("Cloud, Sat 21: not recorded");
    expect(row(t, "pressure").said[9]).toBe("Pressure, 8:30, the hour after: 1013 hPa");
  });
});
