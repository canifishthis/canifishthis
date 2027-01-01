// T2174: RIFFLE, our own river forecast, run once a day. The model is Python (pipeline/gauges/riffle/), so the run is a GitHub
// workflow and the worker starts it (owner 2026-11-05: GitHub is never the scheduler). Every hour from 12:12 to 18:12 UTC the
// worker reads the last result; while that is not of the newest whole day it starts the day's run (once, and once more when two
// hours brought nothing). The result is private; the gauge run reads it (gauges/models.ts, T2175).
//
// AND IT IS HELD AGAINST THE RIVER EVERY DAY (T2175, `checkAgainstRiver`), beside the monthly score (gauges/score.ts): a model that has gone wrong,
// by a bad input or a broken state, is known in days and not in weeks.
//
// OFF UNLESS `RIFFLE_RUN` IS "on" (wrangler vars). The OWNER turns it on.
import { FEED_FORMATS } from "../../../packages/core/src/feedFormats.generated";
import { dispatchOnce, dispatchSteps, type DispatchEnv } from "./dispatch";
import type { FeedEvent } from "./events";
import { readStored, type Store } from "./io";
import { readClarityRun } from "./gauges/clarity";
import { riffleOf, RIFFLE_LATEST } from "./gauges/models";
import { feedObserved } from "./gauges/score";
import { addDays } from "./gauges/time";

export const WORKFLOW = "feeds-riffle.yml";
export const LATEST_KEY = "private/feeds/riffle/latest.json";
export const BUTTON = 'GitHub → Actions → "feeds — RIFFLE, our own river forecast", with upload: true.';
/** the same with SILT switched on: without `clarity` that run would make none */
export const BUTTON_SILT = BUTTON.replace("upload: true.", "upload: true and clarity: true.");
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
export async function checkRiffle(env: DispatchEnv & { RIFFLE_SHOW?: string; SILT_RUN?: string }, fetch_: (url: string, init?: RequestInit) => Promise<Response>, bucket: Pick<Store, "get">,
                                  dispatchStore: Store, now: Date): Promise<FeedEvent[]> {
  const last = await readStored<{ format?: unknown; day?: unknown; without?: unknown }>(bucket, LATEST_KEY);
  if (last && (last.format !== FEED_FORMATS.riffleRun || typeof last.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(last.day) ||
      !Array.isArray(last.without) || !last.without.every((w) => typeof w === "string")))
    throw new Error(`${LATEST_KEY} is not ${FEED_FORMATS.riffleRun} with a day and its stand-ins: ${JSON.stringify(last).slice(0, 120)}`);
  const day = wholeDay(now);
  if (last && (last.day as string) >= day) return standIns(last.day as string, last.without as string[], now);
  const d = await dispatchOnce(env, fetch_, dispatchStore, WORKFLOW, day, { upload: "true", day, ...(env.SILT_RUN === "on" ? { clarity: "true" } : {}) }, now, { redoAfterMs: REDO_MS, retryMs: RETRY_MS });
  if (d.state === "started" && !d.overdue) return [];
  return [{
    key: `riffle:${day}:${d.state === "started" ? "overdue" : d.state}`, kind: "health", urgent: false, at: now.toISOString(),
    title: `RIFFLE has no forecast from ${day}`,
    text: `The last one is ${last ? `from ${last.day as string}` : "not there: none was ever made"}. ${env.RIFFLE_SHOW === "on" ? "The app drops RIFFLE once its forecast is 30 hours old and shows the B.C. blend." : "No angler sees it: RIFFLE is not in the app yet."} ` +
      `A missed day is caught up by the next run.\n\n${dispatchSteps(d, env.SILT_RUN === "on" ? BUTTON_SILT : BUTTON, "every hour until 18:12 UTC", LATE_H).map((s) => s.text).join("\n")}`,
  }];
}

/** (T2179) SILT works after RIFFLE in the same GitHub job, and its steps may fail while the job stays green. So where RIFFLE's forecast of the newest day is there and
 *  SILT's is of an earlier day, the owner is told, once a day. `priv`: the store `private/feeds/`. Half an hour's grace: SILT's file comes last. */
const SILT_GRACE_MS = 30 * 60_000;
export async function checkSilt(priv: Pick<Store, "get">, now: Date, show: boolean): Promise<FeedEvent[]> {
  const under = (dir: string): Pick<Store, "get"> => ({ get: (k: string) => priv.get(`${dir}/${k}`) });
  const last = await readStored(under("riffle"), RIFFLE_LATEST);
  if (last === null) return [];
  const riffle = riffleOf(last), made = Date.parse(riffle.madeAt);
  if (riffle.day < wholeDay(now) || now.getTime() - made < SILT_GRACE_MS) return [];   // no run of today yet: `checkRiffle` tells that
  const silt = await readClarityRun(under("clarity"));
  // the day's own file will do, also an earlier one than RIFFLE's: a second run by hand may leave clarity out
  if (silt && wholeDay(new Date(silt.madeAt)) >= riffle.day) return [];
  return [{ key: `silt:${riffle.day}:missing`, kind: "health", urgent: false, at: now.toISOString(),
            title: "SILT has no water clarity for today",
            text: `RIFFLE's run of today is there, and the last clarity file is ${silt ? `from ${silt.madeAt}` : "not there: none was ever made"}. ${show ? "The app shows one for 30 hours at most, then none." : "No angler sees it: clarity is not in the app yet."} ` +
              `The run's page on GitHub has a red step or a warning that says why (docs/runbooks/silt.md). To run it again: ${BUTTON_SILT}` }];
}

/** what each day's look came to, beside the runs */
export const CHECK_KEY = "check.json";
const CHECK_DAYS = 60;
/** fewer gauges than this with a forecast and a reading say nothing about the model */
export const CHECK_MIN = 100;
/** This many days in a row worse than "the river stays as it is": told. On the model's own forecasts for 2016 to 2026 it happened about 1.4 times a year by chance. */
export const WORSE_DAYS = 3;
export interface DayCheck { day: string; n: number; /** the middle gauge's miss, as |log2(told / came)| */ riffle: number; noChange: number }

const middle = (xs: number[]): number => { const s = [...xs].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h]! : (s[h - 1]! + s[h]!) / 2; };

/** The newest whole day at every gauge, against what RIFFLE told for it on the morning before (the run of two days before) and against no change. `riffle`: the store
 *  `private/feeds/riffle/`. Once a day; `did` says what came of it. A latest.json that the gauge run would refuse throws here, so the owner hears of it. */
export async function checkAgainstRiver(riffle: Store, feed: Store, now: Date): Promise<{ did: string; events: FeedEvent[] }> {
  const day = wholeDay(now), from = addDays(day, -2);
  const last = await readStored(riffle, RIFFLE_LATEST);
  if (last === null) return { did: "no run yet", events: [] };
  riffleOf(last);
  const kept = (await readStored<{ days: DayCheck[] }>(riffle, CHECK_KEY))?.days ?? [];
  if (kept.some((d) => d.day === day)) return { did: `${day} is done`, events: [] };
  const doc = await readStored(riffle, `runs/${from}.json`);
  if (doc === null) return { did: `no run of ${from} to hold against ${day}`, events: [] };
  const run = riffleOf(doc), at = run.days.indexOf(day);
  if (run.day !== from || at < 0) throw new Error(`runs/${from}.json is of ${run.day} and does not tell ${day}`);
  const river = await feedObserved(feed, Object.keys(run.flow));
  const own: number[] = [], same: number[] = [];
  for (const [st, flow] of Object.entries(run.flow)) {
    const came = river[st]?.[day], was = river[st]?.[from], told = flow[at]!;
    if (!came || !was || !(came > 0 && was > 0 && told > 0)) continue;
    own.push(Math.abs(Math.log2(told / came)));
    same.push(Math.abs(Math.log2(was / came)));
  }
  if (own.length < CHECK_MIN) return { did: `${day}: only ${own.length} gauges to compare`, events: [] };
  const days = [...kept, { day, n: own.length, riffle: +middle(own).toFixed(4), noChange: +middle(same).toFixed(4) }].slice(-CHECK_DAYS);
  await riffle.put(CHECK_KEY, JSON.stringify({ days }), { contentType: "application/json" });
  const worse = (d: DayCheck) => d.riffle > d.noChange;
  let n = 0;
  for (let i = days.length - 1, want = day; i >= 0 && days[i]!.day === want && worse(days[i]!); i--, want = addDays(want, -1)) n++;
  const did = `${day}: ${own.length} gauges, off by ${days[days.length - 1]!.riffle}, no change ${days[days.length - 1]!.noChange}`;
  if (n < WORSE_DAYS) return { did, events: [] };
  const off = (x: number) => `${Math.round((2 ** x - 1) * 100)} %`, first = days[days.length - n]!.day;
  return { did, events: [{
    key: `riffle-worse:${first}`, kind: "health", urgent: false, at: now.toISOString(),
    title: `RIFFLE has been worse than "no change" since ${first}`,
    text: `For ${n} days in a row the middle gauge was further from what RIFFLE told the morning before than from the last whole day's flow it knew then:\n` +
      days.slice(-n).map((d) => `${d.day}: RIFFLE off by ${off(d.riffle)}, no change by ${off(d.noChange)}, at ${d.n} gauges`).join("\n") +
      `\n\nBy chance this happens once or twice a year. Look at the run's summary on GitHub first. To take RIFFLE out of the app: RIFFLE_SHOW = "off" and deploy the worker.`,
  }] };
}
