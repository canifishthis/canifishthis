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
/** the run takes about 5 minutes with its installs; past this it did not do its job. Ten minutes under the hours said, and a refused start rests
 *  ten under its hour: a cron comes some seconds early or late, and the look that is due must not miss it by those */
const LATE_H = 2, EARLY_MS = 10 * 60_000;
export const REDO_MS = LATE_H * 3600_000 - EARLY_MS;
export const RETRY_MS = 3600_000 - EARLY_MS;
/** a day is over at 08:00 UTC (midnight, Pacific standard time) and the model reads three hours more (`last_whole_day`, run.py) */
const READY_H = 8 + 3;

/** The newest day a run can start from, YYYY-MM-DD. */
export function wholeDay(now: Date): string {
  return new Date(now.getTime() - (READY_H + 24) * 3600_000).toISOString().slice(0, 10);
}

/** What the run did without (run.py `without`: "hrdps", "final rain <day>", "temperature <day>"), told once a month for each kind: one missing file is
 *  normal, a source that moved for good must not stay unseen. */
function standIns(day: string, without: string[], now: Date): FeedEvent[] {
  return [...new Set(without.map((w) => w.replace(/ \d{4}-\d{2}-\d{2}$/, "")))].map((kind) => ({
    key: `riffle-without:${kind}:${day.slice(0, 7)}`, kind: "health", urgent: false, need: "fyi", at: now.toISOString(),
    title: `RIFFLE ran without: ${kind}`,
    text: `The forecast from ${day} was made with a stand-in for: ${without.join(", ")}. It is a little less good. This is told once a month; ` +
      `if the Actions summaries of "feeds — RIFFLE, our own river forecast" name it every day, the source has moved (pipeline/gauges/riffle/sources.py).`,
  }));
}

/** One look: what to tell (nothing on a good morning). */
export async function checkRiffle(env: DispatchEnv, fetch_: (url: string, init?: RequestInit) => Promise<Response>, bucket: Pick<Store, "get">,
                                  dispatchStore: Store, now: Date): Promise<FeedEvent[]> {
  const last = await readStored<{ format?: unknown; day?: unknown; without?: unknown }>(bucket, LATEST_KEY);
  if (last && (last.format !== FEED_FORMATS.riffleRun || typeof last.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(last.day) ||
      !Array.isArray(last.without) || !last.without.every((w) => typeof w === "string")))
    throw new Error(`${LATEST_KEY} is not ${FEED_FORMATS.riffleRun} with a day and its stand-ins: ${JSON.stringify(last).slice(0, 120)}`);
  const day = wholeDay(now);
  if (last && (last.day as string) >= day) return standIns(last.day as string, last.without as string[], now);
  const d = await dispatchOnce(env, fetch_, dispatchStore, WORKFLOW, day, { upload: "true", day }, now, { redoAfterMs: REDO_MS, retryMs: RETRY_MS });
  if (d.state === "started" && !d.overdue) return [];
  return [{
    key: `riffle:${day}:${d.state === "started" ? "overdue" : d.state}`, kind: "health", urgent: false, at: now.toISOString(),
    title: `RIFFLE has no forecast from ${day}`,
    text: `The last one is ${last ? `from ${last.day as string}` : "not there: none was ever made"}. No angler sees it: RIFFLE is not in the app yet. ` +
      `A missed day is caught up by the next run.\n\n${dispatchSteps(d, BUTTON, "every hour until 18:12 UTC", LATE_H).map((s) => s.text).join("\n")}`,
  }];
}
