import { describe, expect, it } from "vitest";
import { visitTable, type TableReadings, type TableRecord } from "./visitTable";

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

  describe("the readings (T1317 step 4)", () => {
    const rowOf = (week: (number | null)[], before: number | null, at: number | null, after: number | null) => ({ week, before, at, after });
    const none = rowOf(week.map(() => null), null, null, null);
    const readings: TableReadings = {
      days: week, hours: [AT - 3_600_000, AT, AT + 3_600_000],
      flow: rowOf(week.map(() => null), 40, 41, 43), rain: rowOf(week.map(() => null), 0, 1.25, null),
      wind: rowOf(week.map(() => null), 5, 0, 9), cloud: rowOf(week.map((_, i) => (i === 1 ? 0 : 50 + i)), null, null, null),
      pressure: rowOf(week.map((_, i) => 1000 + i), null, null, null),
    };

    it("a NEW visit fills every row: the week's cloud and pressure, the hours' rain, wind and flow", () => {
      const t = visitTable({ ...full, readings });
      expect(row(t, "cloud").cells.slice(0, 7)).toEqual(["50", "0", "52", "53", "54", "55", "56"]);
      expect(row(t, "pressure").cells.slice(0, 3)).toEqual(["1000", "1001", "1002"]);
      expect(row(t, "rain").cells.slice(7)).toEqual(["0", "1.3", ""]);
      expect(row(t, "wind").cells.slice(7)).toEqual(["5", "0", "9"]);
      expect(row(t, "flow").cells.slice(7)).toEqual(["40", "41", "43"]);
    });

    it("an OLD visit (no readings) is blank there; its observed flow shows only in the hour it was read", () => {
      const t = visitTable(full);
      expect(row(t, "cloud").cells.slice(0, 7).every((c) => c === "")).toBe(true);
      expect(row(t, "pressure").cells.slice(0, 7).every((c) => c === "")).toBe(true);
      expect(row(t, "rain").cells.slice(7)).toEqual(["", "", ""]);
      expect(row(t, "flow").cells.slice(7)).toEqual(["", "42", ""]);
      const bare = visitTable({ ...full, flowAt: null, readings: { ...readings, flow: none, rain: none, wind: none } });
      expect(row(bare, "flow").cells.slice(7)).toEqual(["", "", ""]);
    });

    it("0 is a reading and null is a blank: a dry or calm hour says 0, an unheld one says nothing", () => {
      const t = visitTable({ ...full, readings: { ...readings, wind: rowOf(week.map(() => null), 0, 0, null), rain: rowOf(week.map(() => null), 0, 0, null) } });
      expect(row(t, "wind").cells.slice(7)).toEqual(["0", "0", ""]);
      expect(row(t, "rain").cells.slice(7)).toEqual(["0", "0", ""]);
      expect(row(t, "rain").said[7]).toBe("Rain, 6:30, the hour before: 0 mm");
      expect(row(t, "rain").said[9]).toBe("Rain, 8:30, the hour after: not recorded");
      expect(row(visitTable({ ...full, readings }), "cloud").cells[1]).toBe("0");
    });

    it("the hour heads come from readings.hours; flow before/after are never guessed from the 'at' reading", () => {
      const t = visitTable({ ...full, readings: { ...readings, hours: [AT - 7_200_000, AT, AT + 7_200_000] } });
      expect(t.cols.slice(7).map((c) => c.head)).toEqual(["5:30", "7:30", "9:30"]);
      expect(row(visitTable({ ...full, readings: { ...readings, flow: none } }), "flow").cells.slice(7)).toEqual(["", "42", ""]);
    });

    it("MUTATION PIN: an hour cell reads the hour it names, not a neighbour", () => {
      const swapped = visitTable({ ...full, readings: { ...readings, rain: rowOf(week.map(() => null), 9, 0, 0) } });
      expect(row(swapped, "rain").cells.slice(7)).toEqual(["9", "0", "0"]);
    });
  });
});

describe("(T1458) the table in the reader's units", () => {
  it("Imperial: air in °F, rain in inches, wind in mph, in the cells, the row's mark and what is said; flow, cloud and pressure as they are", () => {
    const t = visitTable(full, { units: "imperial" });
    expect([row(t, "air").unit, row(t, "rain").unit, row(t, "wind").unit, row(t, "flow").unit, row(t, "pressure").unit])
      .toEqual(["°F", "in", "mph", "m³/s", "hPa"]);
    expect(row(t, "air").cells.slice(0, 2)).toEqual(["43/32", "45/34"]);
    expect(row(t, "air").cells.slice(7)).toEqual(["39", "43", "45"]);
    expect(row(t, "rain").cells.slice(0, 2)).toEqual(["0.32", "0"]);
    expect(row(t, "wind").cells.slice(7)).toEqual(["", "5", ""]);
    expect(row(t, "rain").said[0]).toBe("Rain, Sat 21: 0.32 in");
    expect(row(t, "flow").cells).toEqual(row(visitTable(full), "flow").cells);
  });
});
