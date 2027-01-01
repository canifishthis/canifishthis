// T2174: RIFFLE, our own river forecast, run once a day. The model is Python (pipeline/gauges/riffle/), so the run is a GitHub
// workflow and the worker starts it (owner 2026-11-05: GitHub is never the scheduler). Every hour from 12:12 to 18:12 UTC the
// worker reads the last result; while that is not of the newest whole day it starts the day's run (once, and once more when two
// hours brought nothing). It publishes nothing yet: the result is private.
//
// OFF UNLESS `RIFFLE_RUN` IS "on" (wrangler vars). The OWNER turns it on.
import { FEED_FORMATS } from "../../../packages/core/src/feedFormats.generated";
import { dispatchOnce, dispatchSteps, type DispatchEnv } from "./dispatch";
import type { FeedEvent } from "./events";
import { readStored, type Store } from "./io";

export const WORKFLOW = "feeds-riffle.yml";
export const LATEST_KEY = "private/feeds/riffle/latest.json";
export const BUTTON = 'GitHub → Actions → "feeds — RIFFLE, our own river forecast", with upload: true.';
/** the run takes about 5 minutes with its installs; past this it did not do its job */
export const REDO_MS = 2 * 3600_000;
/** a day is over at 08:00 UTC (midnight, Pacific standard time) and the model reads three hours more (`last_whole_day`, run.py) */
const READY_H = 8 + 3;

/** The newest day a run can start from, YYYY-MM-DD. */
export function wholeDay(now: Date): string {
  return new Date(now.getTime() - (READY_H + 24) * 3600_000).toISOString().slice(0, 10);
}

/** One look: what to tell (nothing on a good morning). */
export async function checkRiffle(env: DispatchEnv, fetch_: (url: string, init?: RequestInit) => Promise<Response>, bucket: Pick<Store, "get">,
                                  dispatchStore: Store, now: Date): Promise<FeedEvent[]> {
  const last = await readStored<{ format?: unknown; day?: unknown }>(bucket, LATEST_KEY);
  if (last && (last.format !== FEED_FORMATS.riffleRun || typeof last.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(last.day)))
    throw new Error(`${LATEST_KEY} is not ${FEED_FORMATS.riffleRun} with a day: ${JSON.stringify(last).slice(0, 120)}`);
  const day = wholeDay(now);
  if (last && (last.day as string) >= day) return [];
  const d = await dispatchOnce(env, fetch_, dispatchStore, WORKFLOW, day, { upload: "true", day }, now, { redoAfterMs: REDO_MS });
  if (d.state === "started" && !d.overdue) return [];
  return [{
    key: `riffle:${day}:${d.state === "started" ? "overdue" : d.state}`, kind: "health", urgent: false, at: now.toISOString(),
    title: `RIFFLE has no forecast from ${day}`,
    text: `The last one is ${last ? `from ${last.day as string}` : "not there: none was ever made"}. No angler sees it: RIFFLE is not in the app yet. ` +
      `A missed day is caught up by the next run.\n\n${dispatchSteps(d, BUTTON).map((s) => s.text).join("\n")}`,
  }];
}
