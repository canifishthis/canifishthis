/**
 * (T377 item 1) One watershed group's standing per day: the horizon chips' days, the app's standing words, the group's
 * name as sourced with core's word around it, and a day no gauge reads said — never blank.
 */
import { describe, expect, it } from "vitest";
import { basinDaysSummary, basinDaysVM, unsureDays, MOVE_KEY_WORDS, ROW_HORIZONS } from "./basinDays";
import { type DayHorizon } from "./conditions";

const TUE = new Date(2026, 10, 3, 12);   // Tue 3 Nov 2026

describe("basinDaysVM", () => {
  const st = new Map<DayHorizon, number | null>([[0, 0.05], [1, 0.2], [2, 0.5], [3, 0.8], [4, 0.95], [5, null]]);
  const vm = basinDaysVM("Chilliwack River", st, 3, "discharge", TUE);

  it("the group's name as sourced, core's word around it; the scale by quantity", () => {
    expect(vm.title).toBe("Chilliwack River watershed");
    expect(vm.scale).toBe("Flow compared with past years, by day");
    expect(vm.verdict).toBe("Fri 6 · higher than normal");
    expect(basinDaysVM("Chilliwack River", st, "change", "discharge", TUE).verdict).toBeNull();
    expect(basinDaysVM("Chilliwack River", st, 0, "level", TUE).scale).toBe("Water level compared with past years, by day");
    expect(vm.list).toBe("Chilliwack River watershed, compared with past years, by day");
  });

  it("one row per day the map can be asked for (Now .. +7, T1189: the foot row's days), dated as the chips are; Level lists Now alone", () => {
    expect(vm.days.map((d) => d.day)).toEqual(ROW_HORIZONS);
    expect(basinDaysVM("Chilliwack River", st, 3, "level", TUE).days.map((d) => [d.day, d.on])).toEqual([[0, false]]);
    expect(vm.days.map((d) => d.chip).slice(0, 4)).toEqual(["Now", "Wed 4", "Thu 5", "Fri 6"]);
  });

  it("each day in the standing words the map's bands use; the whole name aloud", () => {
    expect(vm.days.slice(0, 5).map((d) => d.word))
      .toEqual(["Far lower than normal", "Lower than normal", "Normal", "Higher than normal", "Far higher than normal"]);
    expect(vm.days[0]!.label).toBe("Conditions now: far lower than normal");
    expect(vm.days[3]!.label).toBe("Forecast 3 days ahead: higher than normal, showing");
    expect(vm.days.filter((d) => d.on).map((d) => d.day)).toEqual([3]);
  });

  it("a day no gauge reads (null, or not in the map at all) says so, and the key says what the dash means", () => {
    for (const d of [vm.days[5]!, vm.days[7]!]) {
      expect(d.standing).toBeNull();
      expect(d.percentile).toBeNull();
      expect(d.word).toBe("No forecast");
    }
    expect(vm.days[5]!.label).toBe("Forecast 5 days ahead: no forecast");
    expect(vm.noneKey).toBe("— no reading or forecast for that day");
    const all = new Map(ROW_HORIZONS.map((d) => [d, 0.5] as const));
    expect(basinDaysVM("X", all, 0, "discharge", TUE).noneKey).toBeNull();
  });

  it("(T2125) a pale forecast day says so, as the map's tiles do; Now and a day with no forecast never do", () => {
    const g = (day: number, cover: number, doubt = false, percentile: number | null = 0.5) => ({ day, cover, doubt, percentile }) as unknown as Parameters<typeof unsureDays>[0][number];
    const pale = unsureDays([g(0, 0.1), g(1, 1), g(2, 0.1), g(3, 1, true), g(4, 0.1, false, null)]);
    expect([...pale]).toEqual([2, 3]);
    const { days } = basinDaysVM("X", st, 3, "discharge", TUE, false, pale);
    expect(days.filter((d) => d.unsure).map((d) => [d.day, d.word])).toEqual([[2, "Normal, forecast unsure"], [3, "Higher than normal, forecast unsure"]]);
    expect(days[3]!.label).toBe("Forecast 3 days ahead: higher than normal, forecast unsure, showing");
  });

  it("Change lights no day", () => {
    expect(basinDaysVM("X", st, "change", "discharge", TUE).days.some((d) => d.on)).toBe(false);
  });

  describe("(T872) the folded line: the first day, then only the days the standing changes", () => {
    const WED18 = new Date(2026, 10, 18, 20);   // Wed 18 Nov 2026: Now, Thu 19 … Sat 28
    const run = (ps: readonly (number | null)[]) =>
      basinDaysVM("Squamish River", new Map(ps.map((p, i) => [ROW_HORIZONS[i]!, p] as const)), 0, "discharge", WED18);

    it("the owner's Mamquam card: seven days Normal, three Far higher than normal, one with no reading", () => {
      // (T1189) the list is Now .. +7: the owner's card read ten days; its tail (+8 .. +10) is no longer offered
      const vm = run([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.95, 0.95]);
      expect(vm.days.map((d) => d.chip)).toEqual(["Now", "Thu 19", "Fri 20", "Sat 21", "Sun 22", "Mon 23", "Tue 24", "Wed 25"]);
      expect(vm.summary).toBe("Now: Normal · Far higher than normal from Tue 24");
      expect(vm.toggle).toBe("Squamish River watershed, by day: Now: Normal · Far higher than normal from Tue 24");
    });

    it("one standing all the way says so, to the last day", () => {
      expect(run(Array(8).fill(0.5)).summary).toBe("Now: Normal · the same through Wed 25");
      expect(run(Array(8).fill(null)).summary).toBe("Now: No gauge reading · No forecast from Thu 19");
      // (T2022) the phone could not ask: nothing is said of the gauges, and the days with a saved forecast stay
      const off = basinDaysVM("Squamish River", new Map([[1, 0.95]]), 0, "discharge", WED18, true);
      expect([off.summary, off.verdict]).toEqual(["Now: No signal · Far higher than normal from Thu 19 · No forecast from Fri 20", "Now · no signal"]);
      // (T1935, Dawson 2026-12-25) the San Juan: its forecast ends, no gauge does
      expect(run([0.95, 0.95, 0.5, 0.5, 0.5, null, null, null]).summary).toBe("Now: Far higher than normal · Normal from Fri 20 · No forecast from Mon 23");
    });

    it("no reading now is said first; a return to an earlier band is a change of its own", () => {
      expect(run([null, 0.2, 0.2, 0.5, 0.5, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2]).summary)
        .toBe("Now: No gauge reading · Lower than normal from Thu 19 · Normal from Sat 21 · Lower than normal from Mon 23");
    });

    it("past three changes the rest are counted, never listed", () => {
      expect(run([0.5, 0.95, 0.5, 0.95, 0.5, 0.95, 0.5, 0.95]).summary)
        .toBe("Now: Normal · Far higher than normal from Thu 19 · Normal from Fri 20 · Far higher than normal from Sat 21 · 4 more changes");
      expect(run([0.5, 0.95, 0.5, 0.95, 0.5, 0.5, 0.5, 0.5]).summary)
        .toBe("Now: Normal · Far higher than normal from Thu 19 · Normal from Fri 20 · Far higher than normal from Sat 21 · 1 more change");
    });

    it("the folded line does not move with the day shown", () => {
      const st = new Map(ROW_HORIZONS.map((d, i) => [d, i < 5 ? 0.5 : 0.95] as const));
      const a = basinDaysVM("X", st, 0, "discharge", WED18).summary;
      expect(basinDaysVM("X", st, 7, "discharge", WED18).summary).toBe(a);
      expect(basinDaysVM("X", st, "change", "discharge", WED18).summary).toBe(a);
      expect(basinDaysSummary([])).toBe("");
    });
  });
});

describe("(T1401) the Conditions key card's flow-change line, whole strings", () => {
  it("says the lead and each move in the owner's words, arrow first", () => {
    expect([MOVE_KEY_WORDS.lead, ...MOVE_KEY_WORDS.moves.map((m) => m.word)]).toEqual([
      "Compared with yesterday:", "↑ more water", "↑↑ much more", "↓ less water", "↓↓ much less", "– same",
    ]);
  });
  it("names every move a tile can wear, once", () => {
    expect(MOVE_KEY_WORDS.moves.map((m) => m.move).sort()).toEqual(["down", "downLot", "same", "up", "upLot"]);
  });
});
