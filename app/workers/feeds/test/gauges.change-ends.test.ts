// T1903 (r46-cond-6): the index says how far the forecasts behind a change reach, so the page never says "In the next 10 days" of four.
import { expect, it } from "vitest";
import { stationChange } from "../src/gauges/change";

const NOW = Date.parse("2026-12-24T20:00:00Z");   // 12:00 on the Centre's clock
const run = (model: string, days: number) => ({ model, issuedAt: "2026-12-24T08:00:00-08:00", series: { step: "1d",
  at: Array.from({ length: days }, (_, i) => `2026-12-${24 + i}`), mid: Array.from({ length: days }, (_, i) => 10 - i) } });
const ends = (runs: Record<string, number>) => stationChange(Object.fromEntries(Object.entries(runs).map(([m, n]) => [m, run(m, n)])) as any, NOW, 10, null)[2]!.ends;

it("the last day of the forecasts the change is made of, and of no other", () => {
  expect([ends({ COFFEE: 5 }), ends({ COFFEE: 5, CLEVER: 7 }), ends({ COFFEE: 5, ELF: 8 })]).toEqual(["2026-12-28", "2026-12-30", "2026-12-28"]);
});
