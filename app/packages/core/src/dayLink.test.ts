import { describe, expect, it } from "vitest";
import { pentadLabel, pentadOf } from "./runTiming";
import { bcMidnight } from "./day";
import { DAY_LABELS, FORECAST_WINDOW, regsDayLink } from "./dayLink";

// Tue 10 Nov 2026
const NOW = new Date(2026, 10, 10, 9);
const plus = (n: number) => new Date(2026, 10, 10 + n, 12);

describe("T582: the regulations day against the Conditions window", () => {
  it("today and no day link nothing", () => {
    expect(regsDayLink(null, NOW).kind).toBe("today");
    expect(regsDayLink(plus(0), NOW).kind).toBe("today");
  });
  it("a day inside the window is marked on the chart", () => {
    const l = regsDayLink(plus(4), NOW);
    expect(l.kind).toBe("inside");
    if (l.kind !== "inside") return;
    expect(l.name).toBe("Sat 14 Nov");
    expect(l.mark).toBe("Sat 14 Nov");
    // (T2126) noon in B.C., whatever the phone's zone (MUTATION: the phone's own noon -> red with TZ=America/Toronto)
    expect(l.at).toBe(bcMidnight("2026-11-14") + 12 * 3_600_000);
  });
  it("the last forecast day is inside, the next is past, with the one line", () => {
    expect(regsDayLink(plus(FORECAST_WINDOW), NOW).kind).toBe("inside");
    const l = regsDayLink(plus(FORECAST_WINDOW + 1), NOW);
    expect(l.kind).toBe("past");
    if (l.kind === "past") expect(l.line).toBe("Sat 21 Nov is past the forecast.");
  });
  it("each tab names its own day", () => {
    expect(DAY_LABELS.regulations(plus(20), NOW)).toBe("Regulations: Mon 30 Nov");
    expect(DAY_LABELS.map(null, NOW)).toBeNull();
    expect(DAY_LABELS.map(plus(0), NOW)).toBeNull();
    expect(DAY_LABELS.map(plus(20), NOW)).toBe("Rules for Mon 30 Nov");
    expect(DAY_LABELS.map(plus(-1), NOW)).toBe("Rules for Mon 9 Nov");   // (T1688) a past day is named too
    // Runs names its own pentad, and "(today)" only when it holds B.C.'s today (T624)
    expect(DAY_LABELS.runs(pentadOf(NOW), pentadOf(NOW))).toBe(`Runs: ${pentadLabel(pentadOf(NOW))} (today)`);
    expect(DAY_LABELS.runs(pentadOf(NOW) + 3, pentadOf(NOW))).toBe(`Runs: ${pentadLabel(pentadOf(NOW) + 3)}`);
  });
});
