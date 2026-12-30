/**
 * (T2144) THE AVERAGE A TIDAL GAUGE IS RANKED BY, one rule in two places: the feeds worker ranks by it (`gauges/publish.ts` `tidalMean`) and the
 * gauge page says it (core `tidalMean`). On the same readings both give the same figure, or none.
 * MUTATION: any of the rule's four limits (the day's length, 16 readings, 23 hours, a 3 hour gap) moved on one side alone.
 */
import { expect, it } from "vitest";
import { tidalMean } from "../packages/core/src/gaugePage";
import { tidalMean as ranked } from "../workers/feeds/src/gauges/publish";

const END = Date.parse("2026-12-29T20:00:00Z"), H = 3_600_000;
/** hours before the end, and the level then */
const series = (hours: readonly number[]) => [...hours].sort((a, b) => b - a).map((h) => [new Date(END - h * H).toISOString(), 1 + Math.sin(h / 2)] as const);
const every = (step: number, to: number, from = 0) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

it("the app's average is the one the gauge is ranked by, and there is none where the worker has none", () => {
  const cases: Record<string, readonly (readonly [string, number | null])[]> = {
    "every hour for three days": series(every(1, 72)), "every 5 minutes": series(every(1 / 12, 30)),
    "22 hours": series(every(1, 22)), "23 hours": series(every(1, 23)), "just over a tidal day": series([...every(1, 24), 24.83, 24.85]),
    "15 readings": series(every(23.5 / 14, 23.5)), "16 readings": series(every(23.5 / 15, 23.5)),
    "a gap of 3 hours": series([...every(1, 10), ...every(1, 24, 13)]), "a longer gap": series([...every(1, 10), ...every(1, 24, 13.1)]),
    "an empty reading": series(every(1, 30)).map(([t, v], i) => [t, i % 5 ? v : null] as const), nothing: [],
  };
  const got = Object.entries(cases).map(([k, r]) => [k, tidalMean(r.map(([t]) => t), r.map(([, v]) => v)), ranked(r.map(([t, v]) => [t, v, null] as const))] as const);
  for (const [k, app, worker] of got) expect(app, k).toBe(worker);
  expect(got.filter(([, app]) => app === null).map(([k]) => k)).toEqual(["22 hours", "15 readings", "a longer gap", "nothing"]);
});
