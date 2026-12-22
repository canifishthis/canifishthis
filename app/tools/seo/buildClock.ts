/**
 * (T1643) ONE MOMENT FOR A WHOLE BUILD. A water page is the app's own pane, and the app asks the device clock which day it
 * is (core's clock.ts), once per render. The full build takes 15 to 100 minutes: one running over B.C. midnight drew the
 * page in hand light on one day and dark on the next (refused, rc1 of 1.1.0, 2026-12-22 00:00), and every page before
 * midnight on another day than those after it. So a render thread's clock stands still at noon of the build's day.
 */
import { bcOffsetHours } from "@app/core";

/** Noon in B.C. on `day` (a wall-clock Date, as `bcNow` gives): the build's moment, the same for every build of that day. */
export function bcNoon(day: Date): number {
  const noonUtc = Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), 12);
  return noonUtc - bcOffsetHours(noonUtc) * 3_600_000;
}

/** Stops this thread's clock at `at` (epoch ms). For a render thread, which draws pages and nothing else; returns the undo. */
export function pinClock(at: number): () => void {
  if (!Number.isFinite(at)) throw new Error(`seo: the build's moment is not a time: ${at}`);
  const real = Date.now;
  Date.now = () => at;
  return () => { Date.now = real; };
}
