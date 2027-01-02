// T2174: RIFFLE, our own river forecast. The model is Python (pipeline/gauges/riffle/), so the run is a GitHub workflow and the worker starts it
// (owner 2026-11-05: GitHub is never the scheduler). Once an hour it reads the last result and looks whether a newer U.S. weather run is out: four
// a day (T2181). For each it starts one run, and once more when two hours brought nothing. The gauge run reads the result (gauges/models.ts, T2175).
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
/** What to press by hand. The form says staging unless told otherwise, so production's worker names its own; without `clarity` the run would make no SILT */
export const button = (env: { FEEDS_ENV?: string }, silt: boolean): string => {
  const set = [...(env.FEEDS_ENV === "production" ? ["target: production"] : []), "upload: true", ...(silt ? ["clarity: true"] : [])];
  return `GitHub → Actions → "feeds — RIFFLE, our own river forecast", with ${[set.slice(0, -1).join(", "), set.at(-1)].filter(Boolean).join(" and ")}.`;
};
/** the run takes about 5 minutes with its installs; past this it did not do its job. Ten minutes under the hours said, and a refused start rests
 *  ten under its hour: a cron comes some seconds early or late, and the look that is due must not miss it by those */
const LATE_H = 2, EARLY_MS = 10 * 60_000;
export const REDO_MS = LATE_H * 3600_000 - EARLY_MS;
export const RETRY_MS = 3600_000 - EARLY_MS;
/** a day is over at 08:00 UTC (midnight, Pacific standard time) the model reads three hours more (`last_whole_day`, run.py), and the readings need
 *  70 minutes to come in (`LATE`, run.py): the job refuses a day before that */
const READY_MS = (8 + 3) * 3600_000 + 70 * 60_000;

/** The newest day a run can start from, YYYY-MM-DD. */
export function wholeDay(now: Date): string {
  return new Date(now.getTime() - READY_MS - 24 * 3600_000).toISOString().slice(0, 10);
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

/** The U.S. weather runs come four times a day, and RIFFLE runs after each (T2181; the owner, 2027-01-01: "Maybe only run it when a new weather forecast is released?").
 *  Its last file came 4 h 31 to 4 h 34 min after the hour the run is named for; from five hours on it is looked for. The run of 06:00
 *  waits until 12:10 UTC (`READY_MS`): before that the new day's readings are not all in, and the job would answer with the day before. */
const CYCLE_MS = 6 * 3600_000, OUT_MS = 5 * 3600_000;
/** the weather runs that two starts brought nothing for, over the last three days (`private/feeds/dispatch/`) */
const MISSED_KEY = "feeds-riffle-missed.json", MISSED_MS = 72 * 3600_000;
const cycleName = (ms: number): string => `${new Date(ms).toISOString().slice(0, 13)}Z`;
const cycleMs = (name: string): number => Date.parse(`${name.slice(0, 13)}:00:00Z`);
/** the last file of a U.S. run that the model reads: there, the run is whole */
export function weatherUrl(cycle: string): string {
  const h = cycle.slice(11, 13);
  return `https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.${cycle.slice(0, 10).replace(/-/g, "")}/${h}/atmos/gfs.t${h}z.pgrb2.0p25.f234.idx`;
}

/** One look: RIFFLE is started once for each new weather run; what to tell (nothing where all is well). */
export async function checkRiffle(env: DispatchEnv & { RIFFLE_SHOW?: string; SILT_RUN?: string }, fetch_: (url: string, init?: RequestInit) => Promise<Response>, bucket: Pick<Store, "get">,
                                  dispatchStore: Store, now: Date): Promise<FeedEvent[]> {
  const last = await readStored<{ format?: unknown; day?: unknown; without?: unknown; weather?: unknown }>(bucket, LATEST_KEY);
  if (last && (last.format !== FEED_FORMATS.riffleRun || typeof last.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(last.day) ||
      (last.weather !== undefined && (typeof last.weather !== "string" || !/^\d{4}-\d{2}-\d{2}T(00|06|12|18)Z$/.test(last.weather) || !(cycleMs(last.weather) <= now.getTime()))) ||
      !Array.isArray(last.without) || !last.without.every((w) => typeof w === "string")))
    throw new Error(`${LATEST_KEY} is not ${FEED_FORMATS.riffleRun} with a day, its weather run and its stand-ins: ${JSON.stringify(last).slice(0, 120)}`);
  const day = wholeDay(now), newest = Math.floor((now.getTime() - OUT_MS) / CYCLE_MS) * CYCLE_MS;
  const due = new Date(newest).getUTCHours() === 6 && now.getTime() % (24 * 3600_000) < READY_MS ? newest - CYCLE_MS : newest;
  // a file from before T2181 names no weather: older than any, so the next run replaces it. One from before the day's turn does not count as the day's first
  const named = last?.weather === undefined ? -Infinity : cycleMs(last.weather as string), had = last && (last.day as string) < day ? Math.min(named, due - CYCLE_MS) : named;
  if (had >= due) return standIns(last!.day as string, last!.without as string[], now);
  // the newest one that is out; the one before it where that is late, but none older than the 06 UTC run after `day`: the job refuses that
  const first = Date.parse(day) + 30 * 3600_000;
  let out: string | undefined, seen = "";
  for (const c of [due, due - CYCLE_MS]) {
    if (c <= had || c < first) break;
    let why: string;
    try {
      const r = await fetch_(weatherUrl(cycleName(c)), { method: "HEAD", signal: AbortSignal.timeout(20_000) });
      if (r.ok) { out = cycleName(c); break; }
      why = `its server answered ${r.status}`;
      if (r.status !== 404) { seen ||= `the U.S. weather forecast of ${cycleName(c)} could not be looked for (${why})`; break; }   // not "not out": asked again in an hour
    } catch (e) { console.error(JSON.stringify({ job: "riffle", weather: cycleName(c), error: String(e) })); seen ||= `the U.S. weather forecast of ${cycleName(c)} could not be looked for (${String(e)})`; break; }
    seen ||= `the U.S. weather forecast of ${cycleName(c)} is not out (${why})`;
  }
  // one missed run is made good by the next, six hours on: told from the second in `MISSED_MS`, in a row or not. A start that GitHub refuses, or no token, is told at once
  const behind = had < due - CYCLE_MS;
  const tell = (what: string, steps: string, of = cycleName(due)): FeedEvent[] => [{
    key: `riffle:${cycleName(due).slice(0, 10)}:${what}`, kind: "health", urgent: false, at: now.toISOString(),
    title: `RIFFLE has no forecast with the weather of ${of}`,
    text: `The last one is ${last ? `with that of ${(last.weather as string | undefined) ?? "an unknown hour"}` : "not there: none was ever made"}. ${env.RIFFLE_SHOW === "on" ? "The app drops RIFFLE once its forecast is 30 hours old and shows the B.C. blend." : "No angler sees it: RIFFLE is not in the app yet."} ` +
      `A missed run is made good by the next, six hours on.\n\n${steps}`,
  }];
  if (!out) return behind ? tell("weather", `Nothing to press: ${seen}. The worker looks again every hour.`) : [];
  // SILT works once a day: with the first run from a new whole day
  const silt = env.SILT_RUN === "on" && !(last && (last.day as string) >= day);
  const d = await dispatchOnce(env, fetch_, dispatchStore, WORKFLOW, out, { upload: "true", day, ...(silt ? { clarity: "true" } : {}) }, now, { redoAfterMs: REDO_MS, retryMs: RETRY_MS });
  if (d.state === "started") {
    if (!d.overdue) return [];
    // a job that fails at the same hour each day, or that always comes back with older weather, is never two behind: the missed ones are counted
    const kept = (await readStored<{ missed: string[] }>(dispatchStore, MISSED_KEY))?.missed ?? [];
    const missed = [...new Set([...kept, out])].filter((c) => due - cycleMs(c) <= MISSED_MS);
    if (missed.join() !== kept.join()) await dispatchStore.put(MISSED_KEY, JSON.stringify({ missed }), { contentType: "application/json" });
    if (!behind && missed.length < 2) return [];
  }
  return tell(d.state === "started" ? "overdue" : d.state, dispatchSteps(d, button(env, env.SILT_RUN === "on"), "every hour", LATE_H).map((s) => s.text).join("\n"), out);
}

/** (T2179) SILT works after RIFFLE in the same GitHub job, and its steps may fail while the job stays green. So where RIFFLE's forecast of the newest day is there and
 *  SILT's is of an earlier day, the owner is told, once a day. `priv`: the store `private/feeds/`. Half an hour's grace: SILT's file comes last. */
const SILT_GRACE_MS = 30 * 60_000;
export async function checkSilt(priv: Pick<Store, "get">, now: Date, env: { SILT_SHOW?: string; FEEDS_ENV?: string }): Promise<FeedEvent[]> {
  const under = (dir: string): Pick<Store, "get"> => ({ get: (k: string) => priv.get(`${dir}/${k}`) });
  const last = await readStored(under("riffle"), RIFFLE_LATEST);
  if (last === null) return [];
  const riffle = riffleOf(last), made = Date.parse(riffle.madeAt);
  if (riffle.day < wholeDay(now) || now.getTime() - made < SILT_GRACE_MS) return [];   // no run from the newest whole day yet: `checkRiffle` looks after that
  const silt = await readClarityRun(under("clarity"));
  // the day's own file will do, also an earlier one than RIFFLE's: a second run by hand may leave clarity out
  if (silt && wholeDay(new Date(silt.madeAt)) >= riffle.day) return [];
  return [{ key: `silt:${riffle.day}:missing`, kind: "health", urgent: false, at: now.toISOString(),
            title: "SILT has no water clarity for today",
            text: `RIFFLE's run of today is there, and the last clarity file is ${silt ? `from ${silt.madeAt}` : "not there: none was ever made"}. ${env.SILT_SHOW === "on" ? "The app shows one for 30 hours at most, then none." : "No angler sees it: clarity is not in the app yet."} ` +
              `The run's page on GitHub has a red step or a warning that says why (docs/runbooks/silt.md). To run it again: ${button(env, true)}` }];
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
    if (run.ice.has(st)) continue; // the reading is the one that is too high (T2195)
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
