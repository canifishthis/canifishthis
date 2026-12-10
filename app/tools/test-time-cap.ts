/**
 * (T1493 step 1) THE 60 S CAP: a test outside the slow tier that runs over 60 s fails, whatever its own timeout says.
 * The slow tier is the `slow` vitest project: files named `*.slow.test.{ts,tsx}` (the system-text sweeps, the year of
 * descriptions), which CI runs as a job of its own. A test that grows past the cap is made faster or moves there by name.
 * Set up for the `logic` and `render` projects only (vitest.config.ts). The time counts the test and its own each-hooks.
 */
import { afterEach, beforeEach } from "vitest";

export const CAP_S = 60;

/** the failure for a test that ran `seconds`, or null when it is under the cap */
export function overCap(name: string, seconds: number, cap = CAP_S): string | null {
  if (seconds <= cap) return null;
  return `(T1493) "${name}" ran ${seconds.toFixed(1)} s, over the ${cap} s cap outside the slow tier: make it faster, ` +
    `or name its file *.slow.test.* (the "slow" vitest project)`;
}

const started = new WeakMap<object, number>();
beforeEach((ctx) => { started.set(ctx.task, performance.now()); });
afterEach((ctx) => {
  const t0 = started.get(ctx.task);
  if (t0 === undefined) return;
  const why = overCap(ctx.task.name, (performance.now() - t0) / 1000);
  if (why) throw new Error(why);
});
