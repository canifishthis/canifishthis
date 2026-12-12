// T1386: THE MAPBOX USAGE GUARD. Mapbox has no usage API a program can read, and its phone SDK bills a monthly active user
// for VIEWING a map (free: 25,000 a month, then $4 per 1,000). So this worker counts them itself and gives the owner a
// switch that needs no release. Owner 2026-12-11: "Random install id"; the marks 25 / 50 / 75 %; a three-step switch.
//
//   POST /map/start  {id, had?}  (public, rate-limited; the phone app asks it at each app start and return to the front, at most every 30 minutes, whether or not the map opens: the count is an upper count of Mapbox users)
//                           id = the random install id the app already makes (16 hex; the same one a crash or problem
//                           report carries). Answer: {ok, step, admitted}. step = the owner's switch (0-3, below);
//                           admitted = this install may draw the phone map (false: step 3, or step 2 for an install
//                           this worker had not seen that also says it never drew a map). `had: true` = the phone drew a map
//                           before the step went to 2 (or was installed before this guard): it is admitted and recorded.
//   POST /run/mapguard?step=0..3   (Bearer RUN_TOKEN) the owner's switch; no `step` only reads (count, marks, switch).
//   cron "20 * * * *"  (hourly) counts the distinct installs that started a map this UTC month and tells the owner through
//                      the outbox (email, else FEED_NOTIFY_URL) at 25 / 50 / 75 % of 25,000, once per mark per month
//                      (the told-keys ledger, events.ts, holds `mapguard:<month>:<mark>`). Never a GitHub schedule.
//
// THE SWITCH (private/mapguard/switch.json, written by the owner's POST, never by the worker's own count):
//   0  everything on
//   1  satellite and offline satellite saves off (the app's two Mapbox-heavy uses)
//   2  as 1, and an install this worker has not seen gets no map; the installs it has seen keep theirs
//   3  every phone map paused ("Map is paused"); rules, lists and water pages still work
// An offline phone keeps the last answer it got (the app caches it). No MapLibre fallback on the phone.
//
// WHAT IS SENT, KEPT, AND FOR HOW LONG (the privacy page says the same; change one, change the other):
//   sent   the install id, and `had` (true only: this phone has drawn a map before), nothing else (no location, no water, no spot, no search, no device or advertising id).
//   kept   private/mapguard/ids/<h>.json  {seen}: the month the install last started a map; <h> = the first 32 hex of
//          SHA-256(REPORT_SALT:mapguard:<id>), never the id. Deleted when its install has not started a map for 400 days
//          (the daily purge, `purgeMapGuard`). private/mapguard/months/<month>/<h>: an empty marker per install per
//          month, which is what is counted; deleted after 3 months. The IP address is not kept: only the per-address
//          counter every public route has (a salted hash, for a day's counting, src/reports.ts). Never backed up.
// REPORT_SALT is REQUIRED (no salt: 503, the same guard as POST /report; src/reports.ts `noSalt`).
import { jsonResponse, readJsonBody, type R2BucketLike } from "./io";
import { dailyTotal, listKeys, LIMIT_PREFIXES, MAP_NEW_PER_DAY_TOTAL, noSalt, rateLimit, sha256hex, type ReportEnv } from "./reports";
import type { FeedEvent } from "./events";

export const MAPGUARD_PREFIX = "private/mapguard/";
export const IDS_PREFIX = `${MAPGUARD_PREFIX}ids/`;
export const MONTHS_PREFIX = `${MAPGUARD_PREFIX}months/`;
export const MAPGUARD_LIMITS_PREFIX = LIMIT_PREFIXES[3];
export const SWITCH_KEY = `${MAPGUARD_PREFIX}switch.json`;
/** the last count (the cron writes it; the owner's read shows it) */
export const COUNT_KEY = `${MAPGUARD_PREFIX}count.json`;

/** Mapbox's free tier on the phone SDK: monthly active users */
export const MAU_FREE = 25_000;
/** the marks, in percent of the free tier (owner 2026-12-11: the 25 / 50 / 75 % default) */
export const MARKS = [25, 50, 75] as const;
/** an id not seen for this long is forgotten (an install gone, or reinstalled under a new id) */
export const ID_KEEP_DAYS = 400;
/** the months' markers are kept this many months back (this one and the two before: the count of the month, and a month of margin) */
export const MONTH_KEEP = 3;
/** (T1386 review) NO gap and a far looser per-address limit than the report routes': many phones share one address (carrier NAT, shared Wi-Fi), and a refused phone is an uncounted one. The real guard is the day's cap on NEW installs (reports.ts MAP_NEW_PER_DAY_TOTAL) */
export const MAP_GAP_MS = 0;
export const MAP_PER_DAY = 5_000;
/** the count lists at most this many keys per run (60 pages of 1,000: past it the count is "at least") */
export const COUNT_MAX_KEYS = 60_000;

export type Step = 0 | 1 | 2 | 3;
export const STEPS: readonly Step[] = [0, 1, 2, 3];
export const INSTALL_RE = /^[0-9a-f]{16}$/;

export interface MapGuardEnv extends ReportEnv { RUN_TOKEN?: string }

export const monthOf = (d: Date): string => d.toISOString().slice(0, 7);
const JSON_PUT = { httpMetadata: { contentType: "application/json" } } as const;

export async function readSwitch(bucket: R2BucketLike): Promise<{ step: Step; at: string | null }> {
  const o = await bucket.get(SWITCH_KEY);
  if (!o) return { step: 0, at: null };
  // a switch that does not parse is NOT "off": the cron and the answer say so, and the phone keeps its last answer
  const j = JSON.parse(await o.text()) as { step?: unknown; at?: unknown };
  if (!STEPS.includes(j.step as Step)) throw new Error(`${SWITCH_KEY} holds no step 0-3`);
  return { step: j.step as Step, at: typeof j.at === "string" ? j.at : null };
}

export async function writeSwitch(bucket: R2BucketLike, step: Step, now: Date): Promise<void> {
  await bucket.put(SWITCH_KEY, JSON.stringify({ step, at: now.toISOString() }), JSON_PUT);
}

const idKey = async (salt: string, id: string) => (await sha256hex(`${salt}:mapguard:${id}`)).slice(0, 32);

/**
 * POST /map/start. A known install (its id file exists) is marked for the month and told the switch; an unknown one is
 * recorded (so it is known from now on) while the switch is 0 or 1, and is NOT recorded at step 2 (nothing is stored for a
 * map that is not drawn) nor at step 3.
 */
export async function handleMapStart(req: Request, env: MapGuardEnv & { BUCKET: R2BucketLike }, now: Date = new Date()): Promise<Response> {
  const unset = noSalt(env);
  if (unset) return unset;
  const b = await readJsonBody(req, 256, "too large");
  if (!b.ok) return jsonResponse({ ok: false, error: b.error }, b.status);
  const id = (b.body as { id?: unknown } | null)?.id;
  /** (T1386 review) the phone says it has drawn a map before (it did, or it was installed before the guard): at step 2 such an install keeps its map. A forged flag only gains a map. */
  const had = (b.body as { had?: unknown } | null)?.had === true;
  if (typeof id !== "string" || !INSTALL_RE.test(id)) return jsonResponse({ ok: false, error: "bad id" }, 400);
  const ip = req.headers.get("CF-Connecting-IP") ?? "unknown";
  let sw: { step: Step };
  try {
    const refused = await rateLimit(env, ip, now, { prefix: MAPGUARD_LIMITS_PREFIX, gapMs: MAP_GAP_MS, perDay: MAP_PER_DAY, edge: false });
    if (refused) return jsonResponse({ ok: false, error: refused.replace("reports", "map starts") }, 429);
    sw = await readSwitch(env.BUCKET);
  } catch (e) {
    console.error(JSON.stringify({ job: "mapguard", error: String(e) }));
    return jsonResponse({ ok: false, error: "could not read the switch" }, 503);   // the phone keeps its last answer
  }
  try {
    const h = await idKey(env.REPORT_SALT!, id);
    const key = `${IDS_PREFIX}${h}.json`;
    const month = monthOf(now);
    const known = (await env.BUCKET.head(key)) !== null;
    if (sw.step === 3 || (sw.step === 2 && !known && !had)) return jsonResponse({ ok: true, step: sw.step, admitted: false }, 200);
    if (!known) {
      const full = await dailyTotal(env.BUCKET, MAPGUARD_LIMITS_PREFIX, now, MAP_NEW_PER_DAY_TOTAL);
      // a day's cap that is full stops NEW installs being recorded; a phone that has drawn a map before still keeps it
      if (full) return had ? jsonResponse({ ok: true, step: sw.step, admitted: true }, 200) : jsonResponse({ ok: false, error: "too many new installs today; try again tomorrow" }, 429);
      await env.BUCKET.put(key, JSON.stringify({ seen: month }), JSON_PUT);
    }
    const marker = `${MONTHS_PREFIX}${month}/${h}`;
    if ((await env.BUCKET.head(marker)) === null) {
      await env.BUCKET.put(marker, "");
      // the id file's upload time is its "last seen" for the 400-day purge: touched once a month, on the first start
      if (known) await env.BUCKET.put(key, JSON.stringify({ seen: month }), JSON_PUT);
    }
    return jsonResponse({ ok: true, step: sw.step, admitted: true }, 200);
  } catch (e) {
    console.error(JSON.stringify({ job: "mapguard", storeError: String(e) }));
    return jsonResponse({ ok: false, error: "could not store" }, 500);
  }
}

/** the distinct installs that started a map in `month`; `atLeast`: the listing stopped at COUNT_MAX_KEYS */
export async function countMonth(bucket: R2BucketLike, month: string): Promise<{ count: number; atLeast: boolean }> {
  const keys = await listKeys(bucket, `${MONTHS_PREFIX}${month}/`, COUNT_MAX_KEYS);
  return { count: keys.length, atLeast: keys.length >= COUNT_MAX_KEYS };
}

/** the marks the count has reached (percent of MAU_FREE) */
export const marksReached = (count: number): number[] => MARKS.filter((m) => count >= (MAU_FREE * m) / 100);

/** one urgent message per mark per month: the told-keys ledger (events.ts) tells each once */
export function markEvents(month: string, count: number, step: Step, at: string, atLeast = false): FeedEvent[] {
  return marksReached(count).map((m) => ({
    key: `mapguard:${month}:${m}`, kind: "health" as const, urgent: true, at,
    title: `Mapbox phone users in ${month}: ${m}% of the free ${MAU_FREE.toLocaleString("en-CA")} (${atLeast ? "at least " : ""}${count})`,
    text: `${atLeast ? "At least " : ""}${count} different installs have started a phone map in ${month} (UTC): ${m}% of Mapbox's free ` +
      `${MAU_FREE.toLocaleString("en-CA")} monthly users (then $4 per 1,000). The switch is at step ${step} (${STEP_WORDS[step]}).\n\n` +
      `To pull it (no release), from a shell with the run token:\n` +
      `  curl -sS -X POST -H "Authorization: Bearer $RUN_TOKEN" "<feeds worker>/run/mapguard?step=1"   (1 satellite + offline saves off, 2 new installs get no map, 3 all phone maps paused, 0 back to normal)\n` +
      `Read the count: the same URL with no step.`,
  }));
}

export const STEP_WORDS: Record<Step, string> = {
  0: "everything on", 1: "satellite and offline saves off", 2: "new installs get no map", 3: "all phone maps paused",
};

export interface MapGuardRun { ok: boolean; month: string; count: number; atLeast: boolean; step: Step; marks: number[]; error?: string }

/** the hourly check: count this month, keep it, hand the marks reached to `tell` (index.ts: the owner outbox) */
export async function checkMapGuard(bucket: R2BucketLike, now: Date, tell: (events: FeedEvent[]) => Promise<unknown>): Promise<MapGuardRun> {
  const month = monthOf(now);
  let step: Step = 0;
  try { step = (await readSwitch(bucket)).step; } catch (e) { console.error(JSON.stringify({ job: "mapguard", switchError: String(e) })); }
  try {
    const { count, atLeast } = await countMonth(bucket, month);
    const marks = marksReached(count);
    await bucket.put(COUNT_KEY, JSON.stringify({ month, count, atLeast, marks, at: now.toISOString(), step }), JSON_PUT);
    await tell(markEvents(month, count, step, now.toISOString(), atLeast));
    return { ok: true, month, count, atLeast, step, marks };
  } catch (e) {
    return { ok: false, month, count: 0, atLeast: false, step, marks: [], error: String((e as Error)?.message ?? e) };
  }
}

export interface MapGuardPurge { ok: boolean; deleted: number; kept: number; failed: number; error?: string }

/**
 * The daily purge (with the report purge): month markers older than MONTH_KEEP months, and id files not touched for
 * ID_KEEP_DAYS (R2's `uploaded` time is the last month's first start).
 */
export async function purgeMapGuard(bucket: R2BucketLike, now: Date = new Date()): Promise<MapGuardPurge> {
  const res: MapGuardPurge = { ok: true, deleted: 0, kept: 0, failed: 0 };
  if (!bucket.list) return { ...res, ok: false, error: "bucket cannot list" };
  const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (MONTH_KEEP - 1), 1));
  const oldest = monthOf(first);
  const cutoff = now.getTime() - ID_KEEP_DAYS * 86_400_000;
  try {
    for (const prefix of [MONTHS_PREFIX, IDS_PREFIX]) {
      let cursor: string | undefined;
      do {
        const page = await bucket.list({ prefix, cursor, limit: 1000 });
        for (const o of page.objects) {
          const old = prefix === MONTHS_PREFIX
            ? o.key.slice(prefix.length, prefix.length + 7) < oldest
            : (o.uploaded ? new Date(o.uploaded).getTime() < cutoff : false);
          if (!old) { res.kept++; continue; }
          try { await bucket.delete(o.key); res.deleted++; } catch { res.failed++; }
        }
        cursor = page.truncated ? page.cursor : undefined;
      } while (cursor);
    }
    if (res.failed) { res.ok = false; res.error = `${res.failed} map-guard object(s) could not be deleted`; }
  } catch (e) {
    res.ok = false; res.error = String((e as Error)?.message ?? e);
  }
  return res;
}

/** POST /run/mapguard[?step=N] (the caller has checked the bearer token): set the switch, then answer with the state */
export async function runMapGuard(bucket: R2BucketLike, url: URL, now: Date = new Date()): Promise<Response> {
  const asked = url.searchParams.get("step");
  if (asked !== null) {
    if (!/^[0-3]$/.test(asked)) return jsonResponse({ ok: false, error: "step must be 0, 1, 2 or 3" }, 400);
    await writeSwitch(bucket, Number(asked) as Step, now);
  }
  const month = monthOf(now);
  const sw = await readSwitch(bucket);
  const { count, atLeast } = await countMonth(bucket, month);
  return jsonResponse({ ok: true, month, count, atLeast, free: MAU_FREE, percent: Math.round((count / MAU_FREE) * 1000) / 10,
                        marks: marksReached(count), step: sw.step, stepIs: STEP_WORDS[sw.step], switchedAt: sw.at }, 200);
}
