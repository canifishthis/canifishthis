// T225: the feeds Worker — gauges (src/gauges/), DFO salmon (pipeline/regs/dfo_salmon/live.py) and
// the provincial in-season changes (archive/pipeline/recurring/in_season) in TypeScript. STAGING ONLY for now: runs on
// wrangler.toml's [triggers] (owner 2026-10-28), or by hand through `POST /run/gauges|dfo|inseason` with
// `Authorization: Bearer <RUN_TOKEN>` (a wrangler secret). Network: src/health.ts (retries, timeouts, breaker, measures).
//
// GET /status (HTML) and GET /status.json (no auth): every feed's last run, last success, counts, held rows / places,
// staleness against its cadence, last error — from private/feeds/status.json, which each run writes (src/status.ts).
//
// NOTIFICATIONS (src/events.ts): every run hands its events — a new HYDAT (asked daily), a station ECCC lists that the
// roster has never seen (T847: once per station), in-season
// changes (the diff), DFO places to review (unplaced / held / moved, linked to the review app's DFO queue), a feed's
// health changing — to one outbox: deduped by key, email through the EMAIL send_email binding (NOTIFY_EMAIL_FROM →
// NOTIFY_EMAIL_TO), else / on failure the FEED_NOTIFY_URL webhook, else logged. NOTIFY_DIGEST=daily batches all but
// health into one email a day. `?dryNotify=1` on a run, or `POST /notify/preview`, shows the messages without sending.
//
// R2 layout (one bucket): published  feeds/live/  feeds/dfo/  feeds/inseason/   (the data worker serves these)
//                         private    private/feeds/{gauges,dfo,inseason,notify}/, private/feeds/status.json,
//                                    private/reports/<day>/<id>.json (T237: POST /report, GET /reports; src/reports.ts)
import { meteredFetch, meteredStore, newMeter, r2Store, readStored, setDeployId, writeMerged, type Meter, type R2BucketLike } from "./io";
import { runGauges } from "./gauges";
import { runDfo } from "./dfo";
import { QUEUE_ACTION, regionsWithState, SHAPE, STALE_AFTER_HOURS } from "./dfo/live";
import { runInSeason } from "./inseason";
import { channelOf, compose, deliver, readState, sendApk, sendTest, type FeedEvent, type NotifyConfig } from "./events";
import { MATCH_ACTION, parseApk, sampleDfoEvents, splitRosterAction } from "./email";
import { checkStatus, dfoIssueCounts, INPUT_FORMATS, readStatus, readStatusAt, record, recordHealth, refresh, servedStatus, statusHtml, STATUS_KEY, type Alert, type Held, type Job } from "./status";
import { classOfError, fmtErrors, resilientFetch, RunHealth, SourceError, summarize } from "./health";
import { pageUrl } from "./dfo/fetch";
import { limited, routeClass, bearerOk, type RateLimiter } from "./guard";
import { forgetReport, runBackup, BACKUP_STATUS_KEY, type DstBucket, type SrcBucket } from "./backup";
import { crashEvents, handleCrash, listCrashesCounted, parseClasses, purgeCrashes } from "./crashes";
import { cardEvents, runCards, type CardBucket, type CardRun } from "./gauges/card/card";
import { runSkill, skillText, type SkillReport } from "./gauges/score";
import { FLOOD_WEIGHTS } from "./gauges/change";
import { STATION_LIST } from "./gauges/liveness";
import { neverSeen } from "./gauges/publish";
import { READING_MAX_AGE_HOURS } from "../../../packages/core/src/gauge-policy.generated";
import { checkMapGuard, handleMapStart, purgeMapGuard, runMapGuard } from "./mapguard";
import { checkToken, dispatchOnce, OVERDUE_MS, unfinished, type Dispatch, type DispatchEnv } from "./dispatch";
import { checkRunTiming, checkSourceRefresh } from "./runtiming";
import { checkSynopsis, weekOf } from "./synopsis";
import { checkAgainstRiver, checkRiffle, checkSilt } from "./riffle";
import { runStocking, STOCKING_STATUS_KEY, type StockingStatus } from "./stocking";
import { dfoAnswersChanged, handlePush, newRelease, purgePushTokens, PUSH_TOKEN_MAX_AGE_DAYS, pushMissing, PUSH_CARRY_KEY, PUSH_STATUS_KEY, sendWake, wakePhones, wakeReason, writePushFailure, type PushEnv } from "./push";
import { clarityPhoto, handleClarity, isPage, listClarity, type ClarityPhotos } from "./clarity";
import { capEvents, CORS as REPORT_CORS, handleReport, listReportsCounted, purgeLimits, purgeReports, purgeTestReports, realDay, reportEvents, RETENTION_DAYS, RETENTION_STATUS_KEY, type ReportEnv } from "./reports";

/** (T739) PushEnv: the APNs secrets (APNS_KEY, APNS_KEY_ID, APNS_TEAM_ID; src/push.ts; iPhone only, no FCM) */
export interface Env extends ReportEnv, DispatchEnv, PushEnv {
  BUCKET: R2BucketLike;
  RUN_TOKEN?: string;
  FEED_NOTIFY_URL?: string;
  /** Cloudflare Email Workers binding ([[send_email]] in wrangler.toml) */
  EMAIL?: { send(message: unknown): Promise<void> };
  /** the owner's verified Email Routing destination, and a sender on the Email Routing domain (vars or secrets) */
  NOTIFY_EMAIL_TO?: string;
  NOTIFY_EMAIL_FROM?: string;
  /** "daily": one digest a day (health stays immediate) */
  NOTIFY_DIGEST?: string;
  NOTIFY_DIGEST_HOUR_UTC?: string;
  /** the env tag every email carries ("staging" | "production") and the status page link (vars) */
  FEEDS_ENV?: string;
  STATUS_URL?: string;
  /** (T404) this deployment's own names (vars): the worker, its bucket and its backup bucket — said in emails and the
   *  backup manifest, so a production email never names staging's (wrangler.toml / wrangler.prod.toml set them) */
  WORKER_NAME?: string;
  BUCKET_NAME?: string;
  BACKUP_BUCKET_NAME?: string;
  /** (T249) per-IP rate limits ([[ratelimits]] in wrangler.toml; src/guard.ts): absent under test */
  RL_PUBLIC?: RateLimiter;
  RL_AUTH?: RateLimiter;
  /** (T246) the backup bucket (BACKUP_BUCKET_NAME; src/backup.ts) */
  BACKUP?: DstBucket;
  /** (T487) the site whose gauge pages the share cards are for: its /gauge/stations.json names them (var) */
  SITE_ORIGIN?: string;
  /** (T200) "on": the daily read of GoFishBC's stocking list. Anything else: no read at all. The OWNER turns it on (var) */
  STOCKING_LIVE?: string;
  /** (T2174) "on": the daily start of our own river forecast. Anything else: nothing is started or read. The OWNER turns it on (var) */
  RIFFLE_RUN?: string;
  /** (T2175) "on": the app is offered our own forecast and each of the Centre's by itself (`models.json`). Anything else: nothing of it is published. The OWNER turns it on (var) */
  RIFFLE_SHOW?: string;
  /** (T2179) "on": RIFFLE's first run of a day also works out how clear the rivers are. Anything else: it does not. The OWNER turns it on (var) */
  SILT_RUN?: string;
  /** (T2179) "on": the app is given how clear the rivers are (`clarity` in the index). Anything else: nothing of it is published. The OWNER turns it on (var) */
  SILT_SHOW?: string;
  /** the deployed version ([version_metadata] in wrangler.toml): every job's reuse key carries it (`rev`, io.ts) */
  CF_VERSION_METADATA?: { id: string };
}

const STATUS_PREFIX = "private/feeds/";
const JOBS: readonly Job[] = ["gauges", "dfo", "inseason"];

export function notifyConfig(env: Env): NotifyConfig {
  return {
    ctx: { env: env.FEEDS_ENV || "staging", statusUrl: env.STATUS_URL || null, worker: env.WORKER_NAME || null },
    emailTo: env.NOTIFY_EMAIL_TO || undefined,
    emailFrom: env.NOTIFY_EMAIL_FROM || undefined,
    webhook: env.FEED_NOTIFY_URL || undefined,
    digest: (env.NOTIFY_DIGEST ?? "").toLowerCase() === "daily",
    digestHourUtc: env.NOTIFY_DIGEST_HOUR_UTC ? Number(env.NOTIFY_DIGEST_HOUR_UTC) : undefined,
    sendEmail: env.EMAIL
      ? async (from, to, raw) => {
          // @ts-ignore — the Workers runtime module (not resolvable under node; only reached when an email is sent)
          const { EmailMessage } = await import("cloudflare:email");
          await env.EMAIL!.send(new EmailMessage(from, to, raw));
        }
      : undefined,
  };
}

/** gauge maintenance notices (publish.maintenanceNotices) → events */
export function gaugeEvents(maintenance: any[], at: string): FeedEvent[] {
  return maintenance.flatMap((n): FeedEvent[] =>
    n.kind === "roster"
      ? // (T847, owner 2026-11-18) ONE EVENT PER STATION THE ROSTER HAS NEVER SEEN, keyed by the station alone
        // (`roster:new:<id>`): the told-keys ledger (events.ts) tells each once, however ECCC's list moves around it. A
        // known station joining or leaving the list is no notice at all (publish.maintenanceNotices): the feed asks
        // today's list, and waters hold their gauge by `active`, never `realtime`.
        neverSeen(n.latest).map((id) => { const [fetchRoster, build] = splitRosterAction(String(n.action ?? "")); return {
          key: `roster:new:${id}`,
          kind: "roster" as const,
          title: `ECCC lists a gauge station we've never seen: ${id}`,
          text:
            `${id} is on ECCC's real-time station list but has no row in ${n.current}: the feed asks it, but no water can show it until it is matched.\n\n` +
            `1. Refresh the roster:\n   ${fetchRoster}\n` +
            `2. Match the new station:\n   ${MATCH_ACTION([id])}\n` +
            (build ? `3. Rebuild:\n   ${build}\n` : "") +
            `${build ? 4 : 3}. Then sync it to R2: Actions → "feeds — sync curated inputs → R2 private/" (what: roster).\n\nNoticed ${n.since}.`,
          at,
          data: { station: id, current: n.current, action: n.action, since: n.since },
        }; })
      : n.kind === "hydat-check"
      ? [{ key: `hydat-check:${n.latest}`, kind: "roster" as const, title: "The HYDAT release check is failing",
           text: `The HYDAT listing could not be checked (${n.cause}); the gauge feed is on ${n.current}, so a newer HYDAT would go unnoticed.\n\nRun ${n.action}: it names the cause. Failing since ${n.since}.`,
           at, data: { cause: n.cause, current: n.current, since: n.since } }]
      : n.kind === "hydat"
      ? [{
          // (T554 item 4) the envelope in use is in the key: an older clim.json put back over a newer one is told again
          key: `hydat:${n.latest}:${n.current}`,
          kind: "hydat" as const,
          title: `New HYDAT ${n.latest} — run the HYDAT action`,
          text:
            `HYDAT ${n.latest} is out; the gauge envelope (clim.json) is on ${n.current}.\n\n` +
            `1. GitHub → Actions → "feeds — HYDAT → climatology → R2" (upload: true): the feeds Worker's clim.json.\n` +
            `2. On the Mac: scripts/update-hydat.sh, then python -m pipeline release --staging — the bundle and release (the build needs the atlas).\n\n` +
            `Noticed ${n.since}.`,
          at,
          data: { latest: n.latest, current: n.current, since: n.since },
        }]
      : [{
          // a notice kind this worker does not know yet: its own words, once per `latest`
          key: `${n.kind}:${n.latest}`,
          kind: "roster" as const,
          title: `${n.kind}: ${n.latest} is due`,
          text: `${n.kind}: ${n.latest} (feed on ${n.current}). Run: ${n.action}`,
          at,
        }],
  );
}

/**
 * (T554 item 5) A HYDAT workflow the worker started that did not put the new envelope on R2 (started again, or overdue):
 * the event becomes "did not finish", keyed by the day, so the owner is told once a day while it lasts.
 */
export function hydatUnfinished(e: FeedEvent, dis: Dispatch, at: string): void {
  // (T1699) a start GitHub refused: told again each week it lasts, never once and then silence
  if (!unfinished(dis) && dis.state === "failed") e.key = `${e.key}:refused:${weekOf(new Date(at))}`;
  if (!unfinished(dis) || dis.state === "no-token") return;
  const d = e.data as Record<string, unknown>;
  const n = dis.starts ?? 1;
  e.key = `${e.key}:unfinished:${at.slice(0, 10)}`;
  e.title = dis.state === "failed" ? `HYDAT ${d.latest}: the workflow did not update clim.json, and starting it again failed`
    : dis.overdue ? `HYDAT ${d.latest}: the workflow was started ${n} times and clim.json is still on ${d.current}`
    : `HYDAT ${d.latest}: the first workflow run did not update clim.json — started again`;
  e.text = `${e.title}.\n\nHYDAT ${d.latest} is out; the gauge envelope (clim.json) is still on ${d.current}. ` +
    `The worker started the HYDAT workflow at ${dis.first ?? dis.at}` +
    (dis.state === "failed" ? `; ${OVERDUE_MS / 3600_000} h later clim.json was unchanged, and a second start failed (${dis.error}). It is tried again; or start it by hand in GitHub → Actions.`
      : (n > 1 ? ` and again at ${dis.at}` : "") +
        (dis.overdue ? "; it does not start it a third time. Look at the failed runs in GitHub → Actions, then start it by hand." : ". Check both runs in GitHub → Actions.")) +
    `\n\nNoticed ${d.since}.`;
}

/** DFO notices (unplaced / held / moved / header names / fetch failures) → events naming the review-app tab to open
 *  (the review app runs on the owner's machine: no link, just where to go) and the queue command to run first */
export function dfoEvents(notices: { key: string; text: string; urgent?: boolean; data?: unknown }[], at: string): FeedEvent[] {
  return notices.map((n) => {
    const m = /DFO Region (\w+):/.exec(n.text);
    const lid = /\b(\d[ab]?:[a-z0-9-]+:[a-z0-9-]+)\b/.exec(n.text)?.[1];
    return {
      key: n.key,
      kind: "dfo" as const,
      title: n.text.split("\n")[0]!.split(";")[0]!.slice(0, 200), // (T1518) the first line: a site line quotes on the next
      // (T366, live.py) a rule-row change on a known place is the DIGEST (`urgent: false`); every other DFO notice urgent
      urgent: n.urgent !== false,
      ...((n.data as { kind?: string } | undefined)?.kind === "site" ? { need: "fyi" as const } : {}), // (T1518) not a fishing rule
      // (T321) a new wording is not a place to review: its own text says what to do; (T366) nor is a row change; (T549
      // item 4) nor a place that left the page. (T549 item 9) the command reads DFO's page on the Mac first, then queues
      text: n.key.startsWith("dfo-wording:") || n.key.startsWith("dfo-rows") || n.key.startsWith("dfo-gone:") ||
        n.key.startsWith("dfo-notice-") || // (T1645) its text says what to do
        n.key.startsWith("dfo-unread:") || // (T1691) its text says what to do
        n.key.startsWith("dfo-site:") ? n.text : // (T1518) a site notice: nothing to review
        `${n.text}\n\n` +
        (m ? `First: ${QUEUE_ACTION(m[1]!)}\n` : "") +
        `Then: Review app → DFO → Extents: ${lid ?? placeOf(n.text) ?? "the new rows"}`,
      at,
      // the email template renders `data` (region · water · the place in full · what it affects); the text above is the
      // webhook / log fallback
      data: n.data ?? { region: m?.[1] ?? "?", kind: "other", place: lid ?? placeOf(n.text) ?? undefined, affects: n.text },
    };
  });
}

/** the place a DFO notice names: "on <water>: '<scope>'" / "header names '<x>'" */
function placeOf(text: string): string | null {
  const m = /\bon ([^:]+?): '([^']*)'/.exec(text) ?? /\bon ([^:]+?): "([^"]*)"/.exec(text);
  if (m) return `${m[1]} — ${m[2]!.slice(0, 120)}`;
  const w = /\bon ([A-Z][^,;:()]+?)(?:,| \(| —|;|$)/.exec(text);
  if (w) return w[1]!;
  const h = /names '([^']+)'/.exec(text);
  return h ? h[1]! : null;
}

/** status alerts (a feed's state changed) → events */
export function healthEvents(alerts: Alert[], at: string): FeedEvent[] {
  return alerts.map((a) => ({
    key: `health:${a.job}:${a.from ?? "-"}>${a.to}:${at}`, kind: "health" as const, title: a.text.slice(0, 160),
    text: `${a.text}\n\nStatus: /status on the feeds worker.`, at, ...(a.to === "ok" ? { fine: true } : {}),
    data: { job: a.job, from: a.from, to: a.to, detail: a.text },
    // owner 2026-10-28: a WHOLE feed failing / stale is emailed at once; degraded and recoveries wait for the digest.
    // owner 2026-10-29: EXCEPT gauges — a gauge failure of any size only ever rides in the daily digest.
    ...((a.to === "failing" || a.to === "stale") && a.job !== "gauges" ? { urgent: true } : {}),
  }));
}

/** a source that answered nothing usable 3 runs running → one digest line (key: the streak) */
export function sourceDownEvents(job: Job, names: string[], st: Awaited<ReturnType<typeof readStatus>>, at: string): FeedEvent[] {
  const sum = summarize(st.feeds[job]?.health, new Date(at));
  return names.map((n) => {
    const w = sum[n]!;
    return {
      key: `source-down:${job}:${n}:${at}`, kind: "health" as const,
      title: `${job}: ${n} failed 3 runs in a row (${w.lastError?.cls ?? "error"})`,
      text: `${job} source ${n} answered nothing usable on its last 3 runs; the rest of the feed still updates and its last good data is kept (marked stale).\n` +
        `Last 24 h: ${w.last24h.ok} ok / ${w.last24h.fail} failed (${fmtErrors(w.last24h.errors)}); last ok ${w.lastOk ?? "never"}.\n` +
        `Last error: ${w.lastError ? `${w.lastError.cls} — ${w.lastError.detail}` : "?"}\n\nStatus: /status on the feeds worker.`,
      at,
      // (T1699) the feed's name and its first failed run, so an outage that is over says for how long, and that it ended
      data: { job, from: "working", to: `source ${n} down`, detail: `${n} answered nothing usable on 3 runs in a row (${w.lastError?.cls ?? "error"}); the rest of the feed still updates and its last good data is kept (marked stale). ` +
        `Last 24 h: ${w.last24h.ok} ok, ${w.last24h.fail} failed (${fmtErrors(w.last24h.errors)}); last ok ${w.lastOk ?? "never"}.` + (w.lastError ? ` Last error: ${w.lastError.detail}` : ""),
              ...(w.failingSince ? { since: w.failingSince } : {}) },
    };
  });
}

/** days of 404 in a row after which a listed station is "listed, no data" (out of failures; one digest note) */
export const NODATA_DAYS = 3;
export const NODATA_KEY = "nodata.json";
/** Track station 404 streaks (private/feeds/gauges/nodata.json: {station: first404 ISO}). A station past NODATA_DAYS
 *  has its 404 taken back out of the run's failure counts (`forgive`), is not a failing part, and is told ONCE per
 *  streak in the digest as roster drift; any answer (or a non-404 failure) ends the streak, so it re-enters by itself. */
export async function noDataStations(
  priv: { get(k: string): Promise<string | null>; put(k: string, b: string, o?: any): Promise<void> },
  failed: string[], asked: number, health: RunHealth, at: string, dry = false,
): Promise<{ listedNoData: Set<string>; events: FeedEvent[] }> {
  const out = new Set<string>();
  const events: FeedEvent[] = [];
  if (!asked) return { listedNoData: out, events }; // a run where nothing answered says nothing about single stations
  // (T558) absent = no streaks; a failed read fails the run (readStored): read as empty, every streak would restart
  const was: Record<string, string> = (await readStored<Record<string, string>>(priv, NODATA_KEY)) ?? {};
  const next: Record<string, string> = {};
  for (const st of failed) {
    if (health.failedUrls.get(HOURLY(st)) !== "http_404") continue;
    const first = was[st] ?? at;
    next[st] = first;
    if (Date.parse(at) - Date.parse(first) >= NODATA_DAYS * 86_400_000) {
      out.add(st);
      health.forgive("eccc-hourly", "http_404", HOURLY(st));
      events.push({
        key: `nodata:${st}:${first}`, kind: "roster", need: "fyi", at,
        title: `Gauge ${st}: ECCC lists it but has published no data for ${NODATA_DAYS}+ days`,
        text: `${st} is on ECCC's real-time station list, but its hourly CSV has answered 404 since ${first}. It is no longer counted as a failure; it comes back by itself when a file appears.\nNothing you must do. To take it off the roster if it stays dark: refresh the roster (realtime: false), then sync it: deploy/staging/sync-inputs.sh or Actions → "feeds — sync curated inputs → R2 private/" (what: roster).`,
      });
    }
  }
  if (!dry && JSON.stringify(next) !== JSON.stringify(was)) await priv.put(NODATA_KEY, JSON.stringify(next), { contentType: "application/json" });
  return { listedNoData: out, events };
}

/** (T550 item 4) minutes after 00:00 UTC within which a whole-run 404 is ECCC's day turn */
export const DAY_TURN_MIN = 30;
/**
 * (T550 item 4) Is this gauge run ECCC's day turn: within DAY_TURN_MIN of 00:00 UTC, nothing answered, every asked station
 * and the station list a 404. Anything else (a 5xx, a timeout, a partial answer, another hour) stays a failure.
 */
export function dayTurn(at: Date, answered: number, failed: readonly string[], classOf: (st: string) => string | undefined,
                        listClass: string | undefined): boolean {
  const min = at.getUTCHours() * 60 + at.getUTCMinutes();
  return min < DAY_TURN_MIN && answered === 0 && failed.length > 0 && listClass === "http_404"
    && failed.every((st) => classOf(st) === "http_404");
}

const HOURLY = (st: string) => `https://dd.weather.gc.ca/today/hydrometric/csv/BC/hourly/BC_${st}_hourly_hydrometric.csv`;
/** (T2153) No gauge's water temperature came this run, though some of those asked sent one in the last days: one line on /status, and the run is degraded. */
export const temperatureHeld = (t: { read: number; kept: number; known: number }): Held[] => t.read || !t.known ? []
  : [{ where: "water temperature", why: `Water Office sent none this run; ${t.kept} gauge(s) keep their last one, for up to ${READING_MAX_AGE_HOURS} h after it was measured` }];

/** (T2201) Water Survey's marks for ice could not be read, though the same service sent temperatures: one line on /status, and the run is degraded */
export const iceToldHeld = (t: { marked: number; unread: boolean }): Held[] => !t.unread ? []
  : [{ where: "ice marks", why: `Water Office's table of flows could not be read this run; ${t.marked} gauge(s) keep Water Survey's last mark for ice, for up to a day` }];

/** share of asked stations that may fail before the gauge feed counts as degraded */
export const GAUGE_DEGRADED_SHARE = 0.1;

/**
 * (T513) A source request never goes through Cloudflare's cache. ECCC sends its CSVs with no Cache-Control, and `.csv`
 * is a cached extension: the edge kept serving old copies (Capilano 08GA031 frozen at Nov 6, 162 of 434 stations stale,
 * some since Oct 28) while every fetch counted as a success.
 */
export const sourceFetch = (u: string, i?: RequestInit) => fetch(u, { ...i, cache: "no-store" });


async function run(job: Job, env: Env, opts: { regions?: string[]; limit?: number; dryNotify?: boolean; retry?: boolean } = {}) {
  const m: Meter = newMeter();
  // every request: metered (each attempt is a subrequest), then retried / timed out / measured per source (src/health.ts)
  const health = new RunHealth();
  const fetch_ = resilientFetch(meteredFetch(sourceFetch, m), health);
  const logs: string[] = [];
  const log = (s: string) => logs.push(s);
  // (T558 W8) a step that failed inside a run that goes on: kept in the result AND printed (a cron prints nothing else)
  const stepErrors: string[] = [];
  const logErr = (s: string) => { logs.push(s); stepErrors.push(s); console.error(JSON.stringify({ job, stepError: s })); };
  let saveInSeason: (() => Promise<void>) | undefined;
  let saveDfo: (() => Promise<void>) | undefined;
  const t0 = Date.now(); // Workers' clock advances only across I/O: this is wall time, not CPU (CPU: tail / observability)
  const started = new Date();
  const at = started.toISOString();
  let summary: Record<string, unknown> = {};
  let counts: Record<string, number> = {};
  let held: Held[] = [];
  // (T759) a DFO run that published its index: its issue counts, for /status.json `dfoIssues`
  let dfoIssues: ReturnType<typeof dfoIssueCounts> | undefined;
  // (T851) a DFO run that published its index: the regions whose last fetch failed (the same-day retry asks them again)
  let dfoFailed: string[] | undefined;
  let error: string | null = null;
  const events: FeedEvent[] = [];
  try {
    if (job === "gauges") {
      const s = await runGauges({
        fetch: fetch_,
        feed: meteredStore(r2Store(env.BUCKET, "feeds/live/"), m),
        priv: meteredStore(r2Store(env.BUCKET, "private/feeds/gauges/"), m),
        now: started,
        notifyUrl: null, // the outbox below tells the owner
        limit: opts.limit,
        meter: m,
        log,
        ...(env.SILT_SHOW === "on" ? { clarity: { store: meteredStore(r2Store(env.BUCKET, "private/feeds/clarity/"), m), has: async (k: string) => (await env.BUCKET.head(`feeds/live/${k}`)) !== null, remove: (k: string) => r2Store(env.BUCKET, "feeds/live/").delete(k) } } : {}),
        ...(env.RIFFLE_RUN === "on" || env.RIFFLE_SHOW === "on" ? { riffle: { store: meteredStore(r2Store(env.BUCKET, "private/feeds/riffle/"), m), show: env.RIFFLE_SHOW === "on" } } : {}),
      });
      summary = { ...(s.clarity ? { clarity: s.clarity } : {}), ...(s.models ? { models: s.models.names } : {}), ...(s.riffleRefused ? { riffleRefused: s.riffleRefused } : {}), asked: s.asked, answered: s.answered, withPercentile: s.withPercentile, maintenance: s.maintenance, runArchive: s.runArchive, forecastReused: s.forecastReused };
      counts = { stations: s.answered, asked: s.asked, withPercentile: s.withPercentile, oldReadings: s.oldReadings, forecastRuns: s.forecastRuns, unchanged: m.sourcesUnchanged, forecastReused: s.forecastReused ? 1 : 0,
                 temperatures: s.temperatures.read, temperaturesKept: s.temperatures.kept };
      // (T633 item 8) daily records with a gap whose refill waits for ECCC's daily files (before 03:00 UTC): shown on /status
      if (s.archive.deferred) counts.dailyRefillDeferred = s.archive.deferred;
      const gev = gaugeEvents(s.maintenance as any[], at);
      // (T413) a new HYDAT starts the HYDAT workflow itself when the owner's token is set; the email says what happened
      for (const e of gev) {
        if (e.kind !== "hydat" || opts.dryNotify) continue;
        const d = e.data as Record<string, unknown>;
        // (T554 item 5) this loop runs only while clim.json is behind `latest`: a start older than OVERDUE_MS did not
        // put the new envelope on R2. It is started once more, then never; either way the owner is TOLD AGAIN (the key
        // carries the day), where the first notice (`hydat:<latest>:<current>`, told once) used to be the last word
        const dis = await dispatchOnce(env, (u, i) => fetch(u, i), r2Store(env.BUCKET, "private/feeds/dispatch/"),
          "feeds-hydat.yml", String(d.latest), { upload: "true" }, started, { redoAfterMs: OVERDUE_MS });
        d.dispatch = dis;
        hydatUnfinished(e, dis, at);
      }
      events.push(...gev);
      // owner 2026-10-28: a station ECCC lists but has 404'd for NODATA_DAYS is "listed, no data" — not a failure
      const nd = await noDataStations(r2Store(env.BUCKET, "private/feeds/gauges/"), s.answered ? s.failed ?? [] : [], s.answered ? s.asked : 0, health, at, opts.dryNotify);
      events.push(...nd.events);
      // (T487) each gauge page's share card, drawn here (never per request): only the ones whose reading moved
      let cards: CardRun | null = null;
      try {
        cards = await runCards({ fetch: meteredFetch((u, i) => fetch(u, i), m), feed: meteredStore(r2Store(env.BUCKET, "feeds/live/"), m),
                                 bucket: env.BUCKET as unknown as CardBucket, siteOrigin: env.SITE_ORIGIN, now: started, limit: opts.limit, log });
      } catch (e) {
        cards = { ok: false, listed: 0, drawn: 0, unchanged: 0, failed: [], missingGlyphs: {}, ms: 0, error: e instanceof Error ? e.message : String(e) };
      }
      summary.cards = { ok: cards.ok, listed: cards.listed, drawn: cards.drawn, unchanged: cards.unchanged, failed: cards.failed.length, ms: cards.ms, ...(cards.error ? { error: cards.error } : {}) };
      counts.cardsDrawn = cards.drawn;
      counts.cardsFailed = cards.failed.length + (cards.ok ? 0 : 1);
      if (!cards.ok) logErr(`cards: not drawn (${cards.error})`);
      // (T237) problem reports received since the last run: one digest line each (not urgent)
      try {
        const ns = await readState(r2Store(env.BUCKET, STATUS_PREFIX));
        const pend = new Set(ns.pending.map((e) => e.key));
        events.push(...(await reportEvents(env.BUCKET, (k) => !!ns.told[k] || pend.has(k), started, at)));
        // (T242) and the app's NEW error kinds (one line each, once)
        events.push(...(await crashEvents(env.BUCKET, (k) => !!ns.told[k] || pend.has(k), started, at)));
        // (T487) the card run's failures and the cards the site found missing (one line each, once)
        events.push(...(await cardEvents(env.BUCKET as unknown as CardBucket, cards, (k) => !!ns.told[k] || pend.has(k), at)));
      } catch (e) {
        logErr(`reports: not read (${String(e)})`);
      }
      // (T550 item 4, T597 item 1) ECCC'S DAY TURN: at 00:05 UTC the whole /today/ directory answers 404 (the station
      // list and every hourly file; staging 2026-11-10 and 2026-11-11 00:05, ~6 of 7 nights by the 7-day 404 count).
      // Such a run is the source's turnover, not 428 failures: they are forgiven, the last good index stands, and the run
      // is degraded with one line. The schedule no longer asks at 00:05 (wrangler.toml); this covers a late cron.
      const turn = dayTurn(started, s.answered, s.failed ?? [], (st) => health.failedUrls.get(HOURLY(st)), health.failedUrls.get(STATION_LIST));
      if (turn) {
        for (const st of s.failed ?? []) health.forgive("eccc-hourly", "http_404", HOURLY(st));
        health.forgive("eccc-station-list", "http_404", STATION_LIST);
        held.push({ where: "source day turn", why: `ECCC's today/ directory answered 404 for all ${s.asked} stations at ${at.slice(11, 16)} UTC (its day turn); last good index kept` });
      }
      // owner 2026-10-29: a station the breaker skipped was never asked: not a failure, its last good entry is carried
      const skipped = (s.failed ?? []).filter((st) => health.failedUrls.get(HOURLY(st)) === "circuit");
      const failed = turn ? [] : (s.failed ?? []).filter((st) => !nd.listedNoData.has(st) && health.failedUrls.get(HOURLY(st)) !== "circuit");
      counts.skippedByBreaker = skipped.length;
      counts.failed = failed.length;
      counts.listedNoData = nd.listedNoData.size;
      counts.carriedStale = s.carried ?? 0;
      for (const st of failed) {
        const cls = health.failedUrls.get(HOURLY(st));
        if (cls) health.part(`station ${st}`, cls, health.sources["eccc-hourly"]?.last?.url === HOURLY(st) ? health.sources["eccc-hourly"]!.last!.detail : cls);
        else {
          health.demote("eccc-hourly", "parse", `station ${st}: CSV had no readable rows`, HOURLY(st));
          health.part(`station ${st}`, "parse", "CSV had no readable rows");
        }
      }
      if (failed.length > GAUGE_DEGRADED_SHARE * s.asked)
        held.push({ where: "stations", why: `${failed.length} of ${s.asked} failed this run; ${s.carried ?? 0} kept their last good entry (stale)` });
      // (T550) THE READING-AGE WATCHDOG: entries whose last reading is past READING_MAX_AGE_MS are written unranked; past a
      // share of the asked stations the feed is degraded (T513: 162 frozen CSVs counted as successes and nothing said so)
      if (s.oldReadings > GAUGE_DEGRADED_SHARE * s.asked)
        held.push({ where: "readings", why: `${s.oldReadings} of ${s.asked} stations' last reading is older than ${READING_MAX_AGE_HOURS} h: not ranked` });
      held.push(...temperatureHeld(s.temperatures), ...iceToldHeld(s.iceTold));
      // (T1836) an impossible number is out of the feed; the owner hears of it once for each gauge and day
      for (const { station, numbers } of s.refused ?? []) events.push(...refusedNumberEvents(station, numbers, at));
      if (s.forecastFailed?.length) held.push({ where: "forecast", why: `${s.forecastFailed.join(", ")} summary unavailable; last good runs carried` });
      if (s.seriesFailed?.length)
        held.push({ where: "forecast series", why: `${s.seriesFailed.length} not read (${s.seriesFailed.slice(0, 5).join(", ")}${s.seriesFailed.length > 5 ? ", ..." : ""}): no forecast there until a later run reads them` });
      // (T2175) the app is meant to have our forecast and does not: degraded, so the page and the alert say why. `models` is how many it can pick from
      if (env.RIFFLE_SHOW === "on") {
        counts.models = s.models?.names.length ?? 0;
        if (s.riffleRefused) held.push({ where: "RIFFLE", why: `${s.riffleRefused}; the app is not offered it` });
      }
      // (T2179) the same for how clear the rivers are
      for (const why of s.clarity?.refused ?? []) held.push({ where: "SILT", why });
      if (s.clarity) counts.clarity = s.clarity.files;
      if (s.listShrunk) held.push({ where: "station list", why: `ECCC listed ${s.listShrunk.now} BC stations, the last good list ${s.listShrunk.was}: not believed, the roster's realtime stations asked. If the list stays this short it is believed from ${s.listShrunk.until.slice(0, 16)}Z, and the gauges it leaves out go from the app` });
      if (s.answered === 0 && !turn) throw new Error(`no station answered (asked ${s.asked}); index.json ${s.indexKept ? "kept (last good)" : "rewritten"}`);
      if (s.rankDrop) throw new Error(`${s.rankDrop.lost} of ${s.rankDrop.had} stations ranked last run lost their rank with a current reading (clim.json broken or for another roster); index.json kept (last good)`);
    } else if (job === "dfo") {
      // (review 2026-11-20, M1) the feed the phones read before this run: a wake only when its answers change
      let prevIndex: unknown = null;
      try { prevIndex = await readStored(meteredStore(r2Store(env.BUCKET, "feeds/dfo/"), m), "index.json"); }
      catch (e) { logErr(`push: the last DFO index was not read (${String((e as Error)?.message ?? e)}); this run counts as changed`); }
      const dfoFeed = meteredStore(r2Store(env.BUCKET, "feeds/dfo/"), m);
      const s = await runDfo({
        fetch: fetch_,
        feed: dfoFeed,
        priv: meteredStore(r2Store(env.BUCKET, "private/feeds/dfo/"), m),
        regions: opts.regions ?? null,
        notifyUrl: null,
        meter: m,
        log,
        holdState: true,      // (T1691) saved below, once the outbox has its notices; a dry run saves none of it
      }).catch(async (e) => {
        // (T1691) the index may be out though a later write failed: the phones are told of what was published
        const now = await readStored(dfoFeed, "index.json")
          .catch((r) => logErr(`push: the published DFO index was not read (${String((r as Error)?.message ?? r)}); no wake this run`));
        if (prevIndex && now && dfoAnswersChanged(prevIndex, now)) counts = { answersChanged: 1 };
        throw e;
      });
      saveDfo = s.saveState;
      // (T905) `failures` is the run's own bookkeeping (priv state.json, out of the published index): read with it
      const regions = regionsWithState(s.index, s.state);
      held = dfoHeld(regions);
      for (const [slug, r] of Object.entries<any>(regions)) {
        const src = `dfo-region-${slug}`;
        const url = pageUrl(slug);
        // (T851) a region whose fetch failed THIS run (`failures` counts them in a row; `stale` is now the age of its last
        // good read, so it no longer says that)
        if (Number(r.failures) > 0 && (opts.regions == null || opts.regions.includes(slug))) {
          const cls = health.failedUrls.get(url);
          if (cls) health.part(`region ${slug}`, cls, health.sources[src]?.last?.detail ?? cls);
          else if (health.sources[src]) {
            // every attempt answered 200 but no body passed validation
            health.demote(src, "parse", "the page did not arrive whole or failed validation on every attempt", url);
            health.part(`region ${slug}`, "parse", "page failed validation");
          }
        } else if (r.held && health.sources[src]?.ok) {
          health.demote(src, "parse", String(r.held).slice(0, 200), url);
          health.part(`region ${slug}`, "parse", String(r.held));
        }
      }
      counts = {
        locations: Object.keys((s.index as any).locs ?? {}).length, regions: Object.keys(regions).length, unplaced: s.unplaced.length,
        notices: s.notices.length, unchangedRegions: (s.skipped ?? []).length,
        answersChanged: dfoAnswersChanged(prevIndex, s.index) ? 1 : 0,
      };
      dfoFailed = Object.entries<any>(regions).filter(([, r]) => Number(r.failures) > 0).map(([slug]) => slug); // eslint-disable-line @typescript-eslint/no-explicit-any
      counts.fetchFailed = dfoFailed.length;
      counts.stale = Object.values<any>(regions).filter((r) => r.stale).length; // eslint-disable-line @typescript-eslint/no-explicit-any
      summary = { ...counts, skipped: s.skipped, ...(opts.retry ? { retry: true } : {}) };
      dfoIssues = dfoIssueCounts(s.index as any); // eslint-disable-line @typescript-eslint/no-explicit-any
      events.push(...dfoEvents(s.notices, at));
    } else {
      const s = await runInSeason({
        fetch: fetch_,
        priv: meteredStore(r2Store(env.BUCKET, "private/feeds/inseason/"), m),
        feed: meteredStore(r2Store(env.BUCKET, "feeds/inseason/"), m),
        meter: m,
        now: started,
        log,
        holdSnapshot: true,   // (T558) saved below, once the outbox has its events; a dry run saves nothing
      });
      saveInSeason = s.save;
      counts = {
        rows: s.rows, sections: s.sections, pageChanged: s.changed ? 1 : 0,
        unmatched: s.feed?.unmatched ?? 0, new: s.feed?.new ?? 0, changed: s.feed?.changed ?? 0, removed: s.feed?.removed ?? 0,
        moved: s.feed?.moved ? 1 : 0, linked: s.feed?.linked ? 1 : 0,
      };
      summary = { ...counts, first: s.first, diff: s.diff };
      events.push(...s.events);
    }
  } catch (e) {
    error = String((e as Error)?.stack ?? e).slice(0, 2000);
    // a body the job refused after the fetch itself succeeded (in-season block page / empty read)
    if (e instanceof SourceError && e.source && (health.sources[e.source]?.ok ?? 0) > 0) {
      health.demote(e.source, e.cls, e.message);
      health.part(e.source, e.cls, e.message);
    } else if (e instanceof SourceError && e.source) health.part(e.source, e.cls, e.message);
    else summary = { ...summary, errorClass: classOfError(e) };
  }
  // (T851) what is left to fetch again later today (private/feeds/dfo/retry.json; the "50 * * * *" cron reads it)
  if (job === "dfo") {
    try {
      const store = r2Store(env.BUCKET, DFO_PRIV);
      const was = await readStored<DfoRetry>(store, DFO_RETRY_KEY);
      const next = nextDfoRetry(was, { at, retry: !!opts.retry, failed: dfoFailed ?? null, asked: opts.regions ?? null });
      if (next && next.tries >= DFO_RETRY_MAX) log(`dfo: ${next.tries} same-day retries since ${next.since} failed; the regular cron asks next`);
      else if (next) log(`dfo: region ${next.regions?.join(", ") ?? "all"} asked again within the hour (retry ${next.tries + 1} of ${DFO_RETRY_MAX})`);
      if (JSON.stringify(next) !== JSON.stringify(was)) {
        if (next) await store.put(DFO_RETRY_KEY, JSON.stringify(next), { contentType: "application/json" });
        else await store.delete(DFO_RETRY_KEY);
      }
    } catch (e) {
      logErr(`dfo retry: not scheduled (${String((e as Error)?.message ?? e)})`);
    }
  }
  const wallMs = Date.now() - t0;
  // (T558 item 2) the gauge run (the most frequent) also watches the daily jobs
  if (job === "gauges") {
    try { events.push(...await lateJobEvents(env.BUCKET, started, at, env.STOCKING_LIVE === "on")); } catch (e) { logErr(`daily jobs: not checked (${String((e as Error)?.message ?? e)})`); }
    // (T609 W1) a day whose report / new-error-kind total was reached
    try { events.push(...await capEvents(env.BUCKET, started, at)); } catch (e) { logErr(`report caps: not checked (${String((e as Error)?.message ?? e)})`); }
  }
  // (T558) the status (private/feeds/status.json) and the outbox. The status is written whatever the outbox does; a step
  // that fails is printed and kept in the result (`stepErrors`), never only in a log no cron prints
  const priv = r2Store(env.BUCKET, STATUS_PREFIX);
  let notify: unknown = null;
  let st: Awaited<ReturnType<typeof readStatus>> | null = null;
  let stEtag: string | null = null;
  try {
    ({ st, etag: stEtag } = await readStatusAt(priv));
  } catch (e) {
    logErr(`status: not read, so not written (${String((e as Error)?.message ?? e)})`);
  }
  // a source that answered nothing usable this run (and is not expected to): the feed published without it → degraded
  for (const [n, r] of Object.entries(health.sources))
    if (r.ok === 0 && r.fail > 0 && !held.some((h) => h.where === `source ${n}`))
      held.push({ where: `source ${n}`, why: `nothing usable this run (${fmtErrors(r.errors)}); last good data kept` });
  let alerts: Alert[] = [];
  const runRecord = { at, ok: error === null, wallMs, cpuMs: null, counts, held, error, meter: { ...m }, sources: health.sources,
                      ...(dfoIssues !== undefined ? { dfoIssues } : {}) };
  if (st) {
    alerts = record(st, job, runRecord, new Date());
    const down = recordHealth(st, job, health, at);
    events.push(...healthEvents(alerts, at), ...sourceDownEvents(job, down, st, at));
  }
  let queued = false;
  try {
    notify = await deliver(events, { store: priv, config: notifyConfig(env), fetch, now: new Date(), dryRun: opts.dryNotify, log });
    queued = !opts.dryNotify;
  } catch (e) {
    logErr(`notify: the outbox could not take this run's ${events.length} message(s) (${String((e as Error)?.message ?? e)}); they are raised again next run`);
  }
  // (T558) the in-season snapshot moves on only once its diff is in the outbox: otherwise the next run computes it again
  if (saveInSeason && queued) {
    try { await saveInSeason(); } catch (e) { logErr(`in-season: snapshot not saved (${String((e as Error)?.message ?? e)}); the same diff is told again next run`); }
  }
  // (T1691) as the in-season snapshot: the DFO pages count as compared only once their notices are in the outbox
  if (saveDfo && queued) {
    try { await saveDfo(); } catch (e) { logErr(`dfo: state not saved (${String((e as Error)?.message ?? e)}); the same changes are found again next run`); }
  }
  if (st) {
    // an alert counts as announced only once the outbox has it (sent, or queued and retried)
    const announce = (s: NonNullable<typeof st>) => { if (queued) for (const a of alerts) if (s.feeds[a.job]) s.feeds[a.job]!.announced = a.to; return s; };
    announce(st);
    try {
      // (T558 W13) only over the status read; if another job wrote it meanwhile, this run is recorded on top of that
      await writeMerged(priv, STATUS_KEY, st, stEtag, (fresh) => {
        const f = checkStatus(fresh);
        record(f, job, runRecord, new Date());
        recordHealth(f, job, health, at);
        return announce(f);
      }, { contentType: "application/json", cacheControl: "no-store" });
    } catch (e) {
      logErr(`status: not written (${String((e as Error)?.message ?? e)})`);
    }
  }
  // (T739) THE WAKE-UP: a feed the phones' check reads changed, or (asked on the gauge run, the most frequent) a new
  // release was published -> one silent push to every registered phone. Never on a dry run; a failure is a step error
  let push: unknown = null;
  // (review 2026-11-20, M2) a wake whose status could not be kept fails the run: a lost record is never silent
  let pushStatusLost = false;
  if (!opts.dryNotify) {
    const reasons = [wakeReason(job, error === null, counts)];
    let rel: string | null = null;
    if (job === "gauges") {
      try { rel = await newRelease(env.BUCKET); if (rel) reasons.push(`release ${rel}`); }
      catch (e) { logErr(`push: the release manifest was not read (${String((e as Error)?.message ?? e)})`); }
    }
    const why = reasons.filter(Boolean).join(", ");
    // (T739 L3) a wake too big for one run left a carry-over: this run tells the next phones, reason or not (a carry
    // that cannot be read is sendWake's to say: it is looked for here only by its presence)
    let carried = false;
    if (!why) {
      try { carried = !!(await env.BUCKET.head(PUSH_CARRY_KEY)); }      // (LF) its presence only: the body is sendWake's
      catch (e) { logErr(`push: the carry-over was not looked for (${String((e as Error)?.message ?? e)})`); }
    }
    if (why || carried) {
      const w = await wakePhones(env, (u, i) => fetch(u, i), new Date(), why || null, rel, logErr);
      push = w.push;
      pushStatusLost = w.statusLost;
      await tell("push", env, new Date(), w.events);
    }
  }
  return { job, ok: error === null && !pushStatusLost, error, wallMs, meter: m, sources: health.sources, failingParts: Object.keys(health.parts).length, summary, notify, push, stepErrors, log: logs.slice(-40) };
}

// ── (T851) THE DFO SAME-DAY RETRY ─────────────────────────────────────────────────────────────────────────────────────
// DFO is asked once a day off season (14:15 UTC), every 6 h in season. On 2026-11-18 every page answered 5xx at 14:15,
// and nothing asked again until the next day. Now: fetchRegion rides out a blip inside the run (four tries over about a
// minute), and a run that still leaves a region unread — or that fails outright — writes private/feeds/dfo/retry.json;
// the hourly "50 * * * *" cron reads it and runs DFO again for those regions only, until a run reads them all (the file
// is deleted) or DFO_RETRY_MAX tries have failed (then the regular cron asks next; a regular run starts a fresh count).
// An hour with nothing due costs one R2 read. The retry runs are ordinary DFO runs: /status, the health record and the
// owner's emails see each one.

const DFO_PRIV = "private/feeds/dfo/";
export const DFO_RETRY_KEY = "retry.json";
/** hourly tries after a failed DFO run: half a day, inside the 30 h stale line of a region read at the last daily run */
export const DFO_RETRY_MAX = 12;
export interface DfoRetry {
  /** when the failing streak began */
  since: string;
  /** the regions to fetch again; null: the whole run failed — every region */
  regions: string[] | null;
  /** retry runs since the last regular (cron / by-hand) run */
  tries: number;
  /** the run that wrote this */
  last: string;
}

/** After a DFO run: what is left to retry (null: nothing). `failed`: the regions the published index says failed their
 *  last fetch (null: the run threw before publishing — retry what it asked, or what the retry was for). A regular run
 *  resets the count; a retry run adds one. */
export function nextDfoRetry(was: DfoRetry | null, r: { at: string; retry: boolean; failed: string[] | null; asked: string[] | null }): DfoRetry | null {
  const regions = r.failed ?? (r.retry && was ? was.regions : r.asked);
  if (regions && !regions.length) return null;
  return { since: was?.since ?? r.at, regions: regions ? [...regions].sort() : null, tries: r.retry ? (was?.tries ?? 0) + 1 : 0, last: r.at };
}

/** The retry cron's question: run now (and for which regions), or not */
export function dfoRetryDue(st: DfoRetry | null): { regions?: string[] } | null {
  if (!st || st.tries >= DFO_RETRY_MAX) return null;
  return st.regions ? { regions: st.regions } : {};
}

/** The "50 * * * *" cron: a DFO run for the regions the last run could not read, when one is due. */
export async function dfoRetry(env: Env): Promise<Record<string, unknown>> {
  const st = await readStored<DfoRetry>(r2Store(env.BUCKET, DFO_PRIV), DFO_RETRY_KEY);
  const due = dfoRetryDue(st);
  if (!due) return { ran: false, why: st ? `${st.tries} retries since ${st.since} failed: the regular cron asks next` : "nothing to retry" };
  const r = await run("dfo", env, { regions: due.regions, retry: true });
  return { ran: true, regions: due.regions ?? "all", ok: r.ok, wallMs: r.wallMs, summary: r.summary, ...(r.error ? { error: r.error.split("\n")[0] } : {}) };
}

/** (T1836, Dawson 2026-12-24) What the owner is told of a gauge's impossible numbers: once for each gauge and day, nothing to do. */
export function refusedNumberEvents(station: string, numbers: readonly [string, "level" | "discharge", number][], at: string): FeedEvent[] {
  const byDay = new Map<string, (readonly [string, "level" | "discharge", number])[]>();
  for (const n of numbers) { const d = n[0].slice(0, 10); (byDay.get(d) ?? byDay.set(d, []).get(d)!).push(n); }
  return [...byDay].map(([day, ns]): FeedEvent => {
    const [t, q, v] = ns[0]!;
    return { key: `gauge-number:${station}:${day}`, kind: "health", need: "fyi", at,
             title: `Gauge ${station} sent a number that cannot be real`,
             text: `Gauge ${station} sent a ${q === "level" ? "water level" : "flow"} of ${v} ${q === "level" ? "m" : "m³/s"} on ${day} at ${t.slice(11, 16)}`
               + `${ns.length > 1 ? `, and ${ns.length - 1} more like it that day` : ""}. The app does not use it: the chart has a gap there.` };
  });
}

/** what a DFO run left held: whole regions (page / structure), regions whose fetch failed (T851: every one, stale or
 *  not — a failure inside the stale line is still shown on /status and keeps the feed `degraded`), single places */
export function dfoHeld(regions: Record<string, any>): Held[] {
  const out: Held[] = [];
  for (const [slug, r] of Object.entries<any>(regions)) {
    if (r.held) out.push({ where: `region ${slug}`, why: r.held });
    else if (Number(r.failures) > 0 || r.stale)
      out.push({ where: `region ${slug}`, why: `fetch failed ${r.failures}× in a row; the last answers stand (read ${r.checked ?? "never"}${r.stale ? `, STALE: older than ${STALE_AFTER_HOURS} h` : ""})` });
    for (const h of r.holds ?? []) out.push({ where: `region ${slug}`, place: h.location_id, why: `${h.kept}: ${h.why}` });
  }
  return out;
}

/** (T609 W12) the open status routes: no sniffing, no framing */
const SAFE_HEADERS = { "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY" };
const firstLine = (s: string) => s.split("\n")[0]!.slice(0, 300);
/** (T609 W12) /status and /status.json are open to anyone: an error is served as its first line (no stack frames, no
 *  internal file names); the full text stays in R2, the run's answer to the token holder and the owner's email */
export function publicStatus(st: Awaited<ReturnType<typeof readStatus>>): void {
  for (const f of Object.values(st.feeds)) {
    if (!f) continue;
    if (f.lastError) f.lastError = { ...f.lastError, error: firstLine(f.lastError.error) };
    if (f.lastRun?.error) f.lastRun = { ...f.lastRun, error: firstLine(f.lastRun.error) };
  }
}
function publicErrors<T extends Record<string, unknown> | null>(j: T): T {
  if (j && typeof j.error === "string") return { ...j, error: firstLine(j.error) };
  return j;
}

// (T249) constant-time compare (src/guard.ts)
const authed = (req: Request, env: Env) => bearerOk(req, env.RUN_TOKEN);

/**
 * (T431) An owner message from a daily / weekly / monthly job. A send that fails (counted by `deliver`, retried next run) or
 * an outbox that cannot be read or written is LOGGED with the job's name (console.error: the worker's logs, `wrangler
 * tail`), never swallowed: it used to be a bare catch "logged below" with nothing below logging it.
 */
async function tell(job: string, env: Env, now: Date, events: FeedEvent[], open = false): Promise<{ failed: number; error?: string }> {
  if (!events.length && !open) return { failed: 0 };
  try {
    const r = await deliver(events, { store: r2Store(env.BUCKET, STATUS_PREFIX), config: notifyConfig(env), fetch, now,
                                      log: (s) => console.log(JSON.stringify({ job, notify: s })) });
    if (r.failed) console.error(JSON.stringify({ job, notifyFailed: r.failed }));
    return { failed: r.failed };
  } catch (e) {
    const error = String((e as Error)?.message ?? e).slice(0, 500);
    console.error(JSON.stringify({ job, notifyError: error }));
    return { failed: events.length, error };
  }
}

/** (T558) the daily backup and purge run at 09:25 UTC: a last run older than this is told (urgent), once per last run */
export const DAILY_JOB_LATE_MS = 36 * 3600_000;
/**
 * (T558 item 2) Nothing noticed when the daily crons stopped: backup.json said "ok" forever. The gauge run (every 30-60
 * min) reads each daily job's last result; one older than DAILY_JOB_LATE_MS is one urgent health message. A job that
 * has never run (a new deployment) says nothing here; the status page shows "never".
 */
export async function lateJobEvents(bucket: R2BucketLike, now: Date, at: string, stockingLive = false): Promise<FeedEvent[]> {
  const out: FeedEvent[] = [];
  for (const [name, key, retry, cron] of [["backup", BACKUP_STATUS_KEY, "/run/backup", 'cron "25 9 * * *", 09:25 UTC'],
                                          ["report purge", RETENTION_STATUS_KEY, "/run/purge-reports", 'cron "25 9 * * *", 09:25 UTC'],
                                          ["stocking list", STOCKING_STATUS_KEY, "/run/stocking", 'cron "30 15 * * *", 15:30 UTC']] as const) {
    if (key === STOCKING_STATUS_KEY && !stockingLive) continue;   // (T200) switched off: it does not run on purpose
    const j = await readStored<{ at?: string }>(r2Store(bucket, ""), key);
    const last = Date.parse(j?.at ?? "");
    if (!j || !Number.isFinite(last) || now.getTime() - last <= DAILY_JOB_LATE_MS) continue;
    out.push({
      key: `late:${name}:${j.at}`, kind: "health", urgent: true, at,
      title: `The daily ${name} has not run since ${j.at}`,
      text: `The daily ${name} (${cron}) last ran ${j.at}, more than ${DAILY_JOB_LATE_MS / 3600_000} h ago: its cron has stopped or every run fails before it records.\n\n` +
        `Look: wrangler tail on the feeds worker; run it by hand: POST ${retry} (Bearer RUN_TOKEN).`,
    });
  }
  return out;
}

/** (T246) the daily backup; a failure is told at once (urgent health event) */
async function backup(env: Env, now = new Date()) {
  if (!env.BACKUP) return { ok: false, error: "no BACKUP binding" };
  const r = await runBackup(env.BUCKET as unknown as SrcBucket, env.BACKUP, now, env.BUCKET_NAME ?? null);
  const told = r.ok ? null : await tell("backup", env, now, [{ key: `backup:${r.day}`, kind: "health", title: `Backup ${r.day} failed`, urgent: true, at: r.at,
    text: `The daily R2 backup (daily/${r.day}/ in ${env.BACKUP_BUCKET_NAME ?? "the backup bucket (BACKUP_BUCKET_NAME is not set)"}) failed after ${r.copied} objects:\n${r.error}\n\nRetry: POST /run/backup on the feeds worker (Bearer RUN_TOKEN).` }]);
  console.log(JSON.stringify({ job: "backup", ok: r.ok, copied: r.copied, bytes: r.bytes, skipped: r.skipped.length, wallMs: r.wallMs, told }));
  return r;
}

/** (T271) the daily report purge (reports older than 180 days); the count is kept for /status, a failure rides the daily digest */
async function purge(env: Env, now = new Date()) {
  const r = await purgeReports(env.BUCKET, now);
  // (T291) test reports after 7 days, (T242) error kinds unseen for 90 days. (T558 W9) Both results are kept in
  // report-retention.json and a failure is told, like the report purge's (the 90-day promise must not lapse unseen)
  const testReports = await purgeTestReports(env.BUCKET, now);
  const crashes = await purgeCrashes(env.BUCKET, now);
  // (T1116) push tokens not registered again for PUSH_TOKEN_MAX_AGE_DAYS (privacy page)
  const pushTokens = await purgePushTokens(env.BUCKET, now);
  // (T1386) map-start markers older than 3 months and install ids not seen for 400 days (privacy page)
  const mapGuard = await purgeMapGuard(env.BUCKET, now);
  // (T559) the per-address counters, once their day is over (privacy page: "for a day's counting"); (T2128) last: they are the many
  const limits = await purgeLimits(env.BUCKET, now);
  const out = { ...r, ok: r.ok && limits.ok && crashes.ok && testReports.ok && pushTokens.ok && mapGuard.ok, limits, crashes, testReports, pushTokens, mapGuard };
  try {
    await env.BUCKET.put(RETENTION_STATUS_KEY, JSON.stringify(out), { httpMetadata: { contentType: "application/json", cacheControl: "no-store" } });
  } catch (e) { console.error(JSON.stringify({ job: "purge-reports", statusError: String(e) })); }
  const day = r.at.slice(0, 10);
  const told = await tell("purge-reports", env, now, [
    ...(r.ok ? [] : [{ key: `report-purge:${day}`, kind: "health" as const, title: `Report purge ${day} failed`, urgent: false, at: r.at,
      text: `The daily deletion of problem reports older than ${RETENTION_DAYS} days failed (${r.deleted} deleted, ${r.failed} not): ${r.error}\n\nRetry: POST /run/purge-reports on the feeds worker (Bearer RUN_TOKEN).` }]),
    ...(crashes.ok ? [] : [{ key: `crash-purge:${day}`, kind: "health" as const, title: `Error-kind purge ${day} failed`, urgent: false, at: r.at,
      text: `The daily deletion of app error kinds not seen for 90 days failed (${crashes.deleted} deleted, ${crashes.failed} not): ${crashes.error}\n\nRetry: POST /run/purge-reports on the feeds worker (Bearer RUN_TOKEN).` }]),
    ...(testReports.ok ? [] : [{ key: `test-report-purge:${day}`, kind: "health" as const, title: `Test-report purge ${day} failed`, urgent: false, at: r.at,
      text: `The daily deletion of test reports older than 7 days failed (${testReports.deleted} deleted, ${testReports.failed} not): ${testReports.error}\n\nRetry: POST /run/purge-reports on the feeds worker (Bearer RUN_TOKEN).` }]),
    ...(limits.ok ? [] : [{ key: `limits-purge:${day}`, kind: "health" as const, title: `Rate-limit counter purge ${day} failed`, urgent: false, at: r.at,
      text: `The daily deletion of yesterday's rate-limit counters (salted address hashes; the privacy page keeps them "for a day's counting") failed (${limits.deleted} deleted, ${limits.failed} not): ${limits.error}\n\nRetry: POST /run/purge-reports on the feeds worker (Bearer RUN_TOKEN).` }]),
    ...(pushTokens.ok ? [] : [{ key: `push-token-purge:${day}`, kind: "health" as const, title: `Push token purge ${day} failed`, urgent: false, at: r.at,
      text: `The daily deletion of push tokens not registered again for ${PUSH_TOKEN_MAX_AGE_DAYS} days (privacy page) failed (${pushTokens.deleted} deleted, ${pushTokens.failed} not): ${pushTokens.error}\n\nRetry: POST /run/purge-reports on the feeds worker (Bearer RUN_TOKEN).` }]),
    ...(mapGuard.ok ? [] : [{ key: `mapguard-purge:${day}`, kind: "health" as const, title: `Map-guard purge ${day} failed`, urgent: false, at: r.at,
      text: `The daily deletion of map-start markers older than 3 months and install ids not seen for 400 days (privacy page) failed (${mapGuard.deleted} deleted, ${mapGuard.failed} not): ${mapGuard.error}\n\nRetry: POST /run/purge-reports on the feeds worker (Bearer RUN_TOKEN).` }]),
  ]);
  console.log(JSON.stringify({ job: "purge-reports", ok: out.ok, deleted: r.deleted, kept: r.kept, failed: r.failed, limits: { deleted: limits.deleted, failed: limits.failed },
    crashes: { deleted: crashes.deleted, failed: crashes.failed }, testReports: { deleted: testReports.deleted, failed: testReports.failed },
    pushTokens: { deleted: pushTokens.deleted, kept: pushTokens.kept, dated: pushTokens.dated, unreadable: pushTokens.unreadable, failed: pushTokens.failed }, told }));
  return out;
}

/** (T1386) the hourly Mapbox usage check: the month's distinct phone installs counted, a mark reached told once */
async function mapGuard(env: Env, now = new Date()) {
  const r = await checkMapGuard(env.BUCKET, now, (events) => tell("mapguard", env, now, events));
  // (T2128) every hour the outbox is opened, also with nothing new: from November to May the other jobs run before the daily email's hour, so
  // with the gauge job dead its own "stale" waited there for good
  await tell("mapguard", env, now, [], true);
  console.log(JSON.stringify({ job: "mapguard", ...r }));
  if (!r.ok) console.error(JSON.stringify({ job: "mapguard", error: r.error }));
  return r;
}

/** (T178) where the last monthly model score is kept (GET /status shows it) */
export const SKILL_STATUS_KEY = "private/feeds/skill.json";

/** (T178) the monthly model score, on the 12th: last month's runs against the river, added to the months before (src/gauges/score.ts). It
 *  REPORTS — status + one digest line; applying new weights stays a reviewed change (owner 2026-11-04). */
async function skill(env: Env, now = new Date(), month?: string): Promise<{ ok: boolean; error?: string; report?: SkillReport }> {
  const m = newMeter();
  let report: SkillReport | undefined;
  let error: string | undefined;
  try {
    report = await runSkill({
      feed: meteredStore(r2Store(env.BUCKET, "feeds/live/"), m),
      priv: meteredStore(r2Store(env.BUCKET, "private/feeds/gauges/"), m),
      now, month, weights: FLOOD_WEIGHTS,
    });
  } catch (e) {
    error = String((e as Error)?.stack ?? e).slice(0, 2000);
  }
  const at = now.toISOString();
  try {
    await env.BUCKET.put(SKILL_STATUS_KEY, JSON.stringify(report ? { ok: true, ...report, meter: m } : { ok: false, at, month: month ?? null, error, meter: m }),
      { httpMetadata: { contentType: "application/json", cacheControl: "no-store" } });
  } catch (e) { console.error(JSON.stringify({ job: "skill", statusError: String(e) })); }
  const ev: FeedEvent = report
    ? { key: `skill-added:${report.month}`, kind: "skill", at, title: `Forecast model scores for ${report.month}: ${report.differs ? "a verdict differs from the shipped weights" : "nothing to do"}`, text: skillText(report), ...(report.differs ? {} : { need: "fyi" as const }) }
    : { key: `skill-failed:${at.slice(0, 7)}`, kind: "skill", at, title: "The monthly forecast model score failed", text: `${error}\n\nRetry: POST /run/skill on the feeds worker (Bearer RUN_TOKEN).` };
  const told = await tell("skill", env, now, [ev]);
  console.log(JSON.stringify({ job: "skill", ok: !!report, month: report?.month, runs: report?.runs, cases: report?.cases, meter: m, told }));
  return report ? { ok: true, report } : { ok: false, error };
}

/** (T412) the weekly run-timing source check (src/runtiming.ts): a newer NuSEDS starts its workflow and tells the owner;
 *  a failed check is told too (`runtiming-failed:<day>`). (T431) `told` says whether that message went out. */
async function runTimingCheck(env: Env, now = new Date()): Promise<{ ok: boolean; error?: string; event?: FeedEvent | null; told: { failed: number; error?: string } }> {
  let event: FeedEvent | null = null;
  let error: string | undefined;
  try {
    event = await checkRunTiming(env, (u, i) => fetch(u, i), env.BUCKET, r2Store(env.BUCKET, "private/feeds/dispatch/"), now);
  } catch (e) {
    error = String((e as Error)?.message ?? e).slice(0, 500);
  }
  // (T485 step 3) the monthly sources refresh, started here (never a GitHub schedule). A new-NuSEDS run just above
  // already refreshes, and a failed check (open.canada.ca down) means a refresh would fail too: asked only after a clean "nothing newer".
  let refresh: FeedEvent | null = null;
  let refreshError: string | undefined;
  if (!event && !error) {
    try {
      refresh = await checkSourceRefresh(env, (u, i) => fetch(u, i), env.BUCKET, r2Store(env.BUCKET, "private/feeds/dispatch-refresh/"), now);
    } catch (e) {
      refreshError = String((e as Error)?.message ?? e).slice(0, 500);
    }
  }
  const at = now.toISOString();
  const evs: FeedEvent[] = [];
  if (event) evs.push(event);
  else if (error) evs.push({ key: `runtiming-failed:${at.slice(0, 10)}`, kind: "runtiming", at, title: "The weekly run-timing source check failed",
    text: `${error}\n\nRetry: POST /run/runtiming on the feeds worker (Bearer RUN_TOKEN).` });
  if (refresh) evs.push(refresh);
  if (refreshError) evs.push({ key: `runtiming-refresh-failed:${at.slice(0, 10)}`, kind: "runtiming", at, title: "The run-timing sources refresh check failed",
    text: `${refreshError}\n\nRetry: POST /run/runtiming on the feeds worker (Bearer RUN_TOKEN).` });
  const told = await tell("runtiming", env, now, evs);
  const failed = error ?? refreshError;
  console.log(JSON.stringify({ job: "runtiming", ok: !failed, event: event?.key ?? null, refresh: refresh?.key ?? null, error: failed, told }));
  return failed ? { ok: false, error: failed, told } : { ok: true, event, told };
}

/** (T1166) the daily synopsis look (src/synopsis.ts): tells a changed book or a failed weekly check, and starts this week's
 *  check while the week has no result. A failed look is told too (`synopsis-look-failed:<day>`). */
async function synopsisCheck(env: Env, now = new Date()): Promise<{ ok: boolean; error?: string; events?: string[]; told: { failed: number; error?: string } }> {
  let evs: FeedEvent[] = [];
  let error: string | undefined;
  try {
    evs = await checkSynopsis(env, (u, i) => fetch(u, i), env.BUCKET, r2Store(env.BUCKET, "private/feeds/dispatch-synopsis/"), now);
  } catch (e) {
    error = String((e as Error)?.message ?? e).slice(0, 500);
    const at = now.toISOString();
    evs = [{ key: `synopsis-look-failed:${at.slice(0, 10)}`, kind: "synopsis", at, title: "The daily synopsis look failed",
             text: `${error}\n\nRetry: POST /run/synopsis on the feeds worker (Bearer RUN_TOKEN).` }];
  }
  const told = await tell("synopsis", env, now, evs);
  console.log(JSON.stringify({ job: "synopsis", ok: !error, events: evs.map((e) => e.key), error, told }));
  return error ? { ok: false, error, told } : { ok: true, events: evs.map((e) => e.key), told };
}

/** (T200) the daily stocking read (src/stocking.ts): the feed, the owner's messages, and a wake when a lake has new fish. Off unless STOCKING_LIVE is "on". */
async function stockingCheck(env: Env, now = new Date(), opts: { accept?: boolean; whole?: boolean } = {}): Promise<
  { ok: boolean; off?: true; events?: string[]; told?: { failed: number; error?: string }; push?: unknown; errors?: string[] } & Partial<StockingStatus>> {
  if (env.STOCKING_LIVE !== "on") {
    console.log(JSON.stringify({ job: "stocking", ok: true, off: true }));
    return { ok: true, off: true };
  }
  const errors: string[] = [], logErr = (s: string) => { console.error(JSON.stringify({ job: "stocking", error: s })); errors.push(s); };
  let statusLost = false;
  const r = await runStocking((u, i) => fetch(u, i), r2Store(env.BUCKET, ""), now, opts);
  try {   // the next run reads it: what was served last, and since when the job is stopped
    await env.BUCKET.put(STOCKING_STATUS_KEY, JSON.stringify(r.status), { httpMetadata: { contentType: "application/json", cacheControl: "no-store" } });
  } catch (e) { statusLost = true; logErr(`the status was not written: ${String((e as Error)?.message ?? e)}`); }
  const told = await tell("stocking", env, now, r.events);
  let push: unknown = null;
  if (r.wake) {
    const w = await wakePhones(env, (u, i) => fetch(u, i), now, "stocking", null, logErr);
    push = w.push;
    await tell("push", env, now, w.events);
  }
  const out = { ...r.status, ok: r.status.ok && !statusLost, events: r.events.map((e) => e.key), told, push, ...(errors.length ? { errors } : {}) };
  (out.ok ? console.log : console.error)(JSON.stringify({ job: "stocking", ...out }));
  return out;
}

/** (T2174, T2181) the hourly look at our own river forecast (src/riffle.ts): starts a run after each new weather forecast. Off unless RIFFLE_RUN is "on". */
async function riffleCheck(env: Env, now = new Date()): Promise<{ ok: boolean; off?: true; error?: string; events?: string[]; told?: { failed: number; error?: string } }> {
  if (env.RIFFLE_RUN !== "on") {
    console.log(JSON.stringify({ job: "riffle", ok: true, off: true }));
    return { ok: true, off: true };
  }
  let evs: FeedEvent[] = [];
  let error: string | undefined, checked: string | undefined;
  const stumbled = (e: unknown): string => String((e as Error)?.message ?? e).slice(0, 500);
  try {
    evs = await checkRiffle(env, (u, i) => fetch(u, i), r2Store(env.BUCKET, ""), r2Store(env.BUCKET, "private/feeds/dispatch/"), now);
  } catch (e) { error = stumbled(e); console.error(JSON.stringify({ job: "riffle", stepError: error })); }
  // each on its own: what one stumbles over never hides what another has to tell
  if (env.SILT_RUN === "on") {
    try { evs.push(...await checkSilt(r2Store(env.BUCKET, "private/feeds/"), now, env.SILT_SHOW === "on")); }
    catch (e) { error = [error, stumbled(e)].filter(Boolean).join("\n"); console.error(JSON.stringify({ job: "riffle", stepError: error })); }
  }
  try {
    const c = await checkAgainstRiver(r2Store(env.BUCKET, "private/feeds/riffle/"), r2Store(env.BUCKET, "feeds/live/"), now);
    checked = c.did;
    evs.push(...c.events);
  } catch (e) { error = [error, stumbled(e)].filter(Boolean).join("\n"); console.error(JSON.stringify({ job: "riffle", stepError: error })); }
  if (error !== undefined) evs.push({ key: `riffle-look-failed:${now.toISOString().slice(0, 10)}`, kind: "health", urgent: false, at: now.toISOString(), title: "The hourly look at RIFFLE's run failed",
                                      text: `${error}\n\nRetry: POST /run/riffle on the feeds worker (Bearer RUN_TOKEN).` });
  const told = await tell("riffle", env, now, evs);
  (error ? console.error : console.log)(JSON.stringify({ job: "riffle", ok: !error, checked, events: evs.map((e) => e.key), error, told }));
  return error ? { ok: false, error, told } : { ok: true, events: evs.map((e) => e.key), told };
}

/** (T431) which job a cron string starts: its minute field names it (wrangler.toml [triggers]; test/scheduled.test.ts). */
export function cronJob(cron: string): Job | "backup" | "skill" | "runtiming" | "dfo-retry" | "mapguard" | "synopsis" | "stocking" | "riffle" {
  if (cron.startsWith("25 ")) return "backup";   // + the report purge
  if (cron.startsWith("50 ")) return "dfo-retry"; // (T851) hourly: a failed DFO run's regions again, only when one is due
  if (cron.startsWith("55 ")) return "skill";
  if (cron.startsWith("40 ")) return "runtiming";
  if (cron.startsWith("10 ")) return "synopsis"; // (T1166) daily: the weekly synopsis check's result read, this week's started
  if (cron.startsWith("30 ")) return "stocking"; // (T200) daily: GoFishBC's stocking list, when STOCKING_LIVE is "on"
  if (cron.startsWith("12 ")) return "riffle";   // (T2174) hourly: our own river forecast, when RIFFLE_RUN is "on"
  if (cron.startsWith("20 ")) return "mapguard"; // (T1386) hourly: the month's Mapbox phone users counted, the marks told
  return cron.startsWith("15 ") ? "dfo" : cron.startsWith("45 ") ? "inseason" : "gauges";
}

/** (T1478) the one robots rule for this host: nothing here is a page; no crawler indexes or follows it. */
export const ROBOTS_TXT = "User-agent: *\nDisallow: /\n";
export const NOINDEX = "noindex, nofollow";
/** (T1478) `res` with X-Robots-Tag added and nothing else changed (every answer here is built in this worker: its headers can be set). */
function noindex(res: Response): Response { res.headers.set("X-Robots-Tag", NOINDEX); return res; }

async function route(req: Request, env: Env): Promise<Response> {
    setDeployId(env.CF_VERSION_METADATA?.id);
    const url = new URL(req.url);
    // (T249) every route is rate-limited per IP before anything else runs (the token routes more tightly)
    const cls = routeClass(url.pathname);
    const slow = await limited(cls === "auth" ? env.RL_AUTH : env.RL_PUBLIC, req, cls);
    if (slow) return slow;
    // (T237) problem reports from the app: public POST (validated, rate-limited, stored private), authed GET for review
    if (url.pathname === "/report") {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: REPORT_CORS });
      if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { ...REPORT_CORS, Allow: "POST, OPTIONS" } });
      return handleReport(req, env);
    }
    // (T2171) how clear the water is, from a reader at it: public POST (validated, rate-limited, stored private), authed GET
    if (url.pathname === "/clarity") {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: REPORT_CORS });
      if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { ...REPORT_CORS, Allow: "POST, OPTIONS" } });
      return handleClarity(req, env);
    }
    if (url.pathname === "/clarity/list" && req.method === "GET") {
      if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
      const since = url.searchParams.get("since") ?? new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
      if (!realDay(since)) return new Response("since must be a real day, YYYY-MM-DD", { status: 400 });
      const before = url.searchParams.get("before");
      if (before !== null && !isPage(before)) return new Response("before must be the `next` of a page, YYYY-MM-DD/<id>", { status: 400 });
      return Response.json(await listClarity(env.BUCKET, since, before), { headers: { "Cache-Control": "no-store" } });
    }
    const photo = /^\/clarity\/photo\/(.+)$/.exec(url.pathname)?.[1];
    if (photo !== undefined && req.method === "GET") {
      if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
      return isPage(photo) ? clarityPhoto(env.BUCKET as unknown as ClarityPhotos, photo) : new Response("the photo is <day>/<id>", { status: 400 });
    }
    // (T242) app error reports: public POST (validated, rate-limited, folded into one object per error kind), authed GET
    if (url.pathname === "/crash") {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: REPORT_CORS });
      if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { ...REPORT_CORS, Allow: "POST, OPTIONS" } });
      return handleCrash(req, env);
    }
    // (T739) a phone's push token: public POST (validated, rate-limited per address, stored private), nothing else kept
    if (url.pathname === "/push/register" || url.pathname === "/push/unregister") {
      if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
      return handlePush(req, env, url.pathname === "/push/register" ? "register" : "unregister");
    }
    // (T1386) the Mapbox usage guard: a phone's map start (public, rate-limited, stored private) and the owner's switch
    if (url.pathname === "/map/start") {
      if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
      return handleMapStart(req, env);
    }
    if (url.pathname === "/run/mapguard" && req.method === "POST") {
      if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
      try { return await runMapGuard(env.BUCKET, url); } catch (e) { return Response.json({ ok: false, error: String((e as Error)?.message ?? e) }, { status: 500 }); }
    }
    if (url.pathname === "/run/push" && req.method === "POST") {
      // (T739) one wake to every registered phone now (a test after the secrets are set); the result as /status shows it
      if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
      const reason = (url.searchParams.get("reason") ?? "by hand").slice(0, 40);
      const at = new Date();
      try {
        const r = await sendWake(env, (u, i) => fetch(u, i), at, reason);
        return Response.json(r, { status: r.ok ? 200 : 502 });
      } catch (e) {
        const error = String((e as Error)?.message ?? e);
        // (M2) kept on /status too; a status that cannot be written is said in the answer
        let statusError: string | null = null;
        try { await writePushFailure(env.BUCKET, at, reason, error); } catch (w) { statusError = String((w as Error)?.message ?? w); }
        return Response.json({ ok: false, error, ...(statusError ? { statusError } : {}) }, { status: 500 });
      }
    }
    if (url.pathname === "/crashes" && req.method === "GET") {
      if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
      const since = url.searchParams.get("since") ?? new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
      if (!realDay(since)) return new Response("since must be a real day, YYYY-MM-DD", { status: 400 });
      // (T595) the defects unless `?class=all` / `?class=network,expected`; `counts` says what the default left out
      const classes = parseClasses(url.searchParams.get("class"));
      if (!classes) return new Response("class must be all, or a list of defect, network, expected", { status: 400 });
      return Response.json(await listCrashesCounted(env.BUCKET, since, 500, url.searchParams.get("test") === "1", url.searchParams.get("background") === "1", classes), { headers: { "Cache-Control": "no-store" } });
    }
    if (url.pathname === "/reports" && req.method === "GET") {
      if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
      const since = url.searchParams.get("since") ?? new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
      if (!realDay(since)) return new Response("since must be a real day, YYYY-MM-DD", { status: 400 });
      // (T609 W10) `truncated` / `skipped`: a cut or partly unreadable list says so
      return Response.json(await listReportsCounted(env.BUCKET, since, new Date(), 500, url.searchParams.get("test") === "1"), { headers: { "Cache-Control": "no-store" } });
    }
    if (req.method === "GET" && (url.pathname === "/status" || url.pathname === "/status.json")) {
      const now = new Date();
      // (T558) a status that cannot be read is a 503 naming why, never "every feed: never run" with a 200
      let st: Awaited<ReturnType<typeof readStatus>>;
      try {
        st = refresh(await readStatus(r2Store(env.BUCKET, STATUS_PREFIX)), now);
      } catch (e) {
        const error = `the feeds' status could not be read: ${e instanceof Error ? e.message : String(e)}`;
        console.error(JSON.stringify({ job: "status", error }));
        return url.pathname === "/status.json"
          ? Response.json({ ok: false, error, inputs: INPUT_FORMATS, dfo: SHAPE }, { status: 503, headers: { "Cache-Control": "no-store" } })
          : new Response(error, { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
      }
      // (T246) the last backup run beside the feeds (null: none yet)
      // (T609 W12) a daily job's file that cannot be read says so, never "not run yet"; served errors are first lines only
      const side = async (key: string) => { try { return publicErrors(await readStored<Record<string, unknown>>(r2Store(env.BUCKET, ""), key)); } catch (e) { return { unreadable: firstLine(String((e as Error)?.message ?? e)) }; } };
      const bk = await side(BACKUP_STATUS_KEY);
      // (T271) the last report purge: when, and how many reports it deleted
      const rt = await side(RETENTION_STATUS_KEY);
      // (T178) the last monthly model score
      const sk = await side(SKILL_STATUS_KEY);
      // (T739) the push wake-ups: which platform cannot send (a secret missing: said, never a silent skip) and the last send
      const push = { missing: pushMissing(env), last: await side(PUSH_STATUS_KEY) };
      publicStatus(st);
      // (T558) how owner messages go out: "log" means nobody is told
      const nc = notifyConfig(env);
      const notifyInfo = { channel: channelOf(nc), digest: !!nc.digest };
      if (url.pathname === "/status.json") return Response.json({ ...servedStatus(st, now), notify: notifyInfo, backup: bk, reportRetention: rt, skill: sk, push, inputs: INPUT_FORMATS, dfo: SHAPE,
                                                                       dfoIssues: st.feeds.dfo?.dfoIssues ?? null }, { headers: { "Cache-Control": "no-store", ...SAFE_HEADERS } });
      return new Response(statusHtml(st, now, sk, notifyInfo, { backup: bk, purge: rt, push }), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...SAFE_HEADERS,
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" } });
    }
    if (url.pathname === "/notify/test" && req.method === "POST") {
      if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
      const lines: string[] = [];
      // {"sample": "dfo"}: the real template on a recorded DFO payload (marked TEST)
      const body = (await req.json().catch(() => ({}))) as { sample?: string };
      const sample = body.sample === "dfo" ? sampleDfoEvents() : [];
      const via = await sendTest(notifyConfig(env), fetch, new Date(), env.FEEDS_ENV || "staging", (s) => lines.push(s), sample);
      return Response.json({ via, log: lines }, { status: via ? 200 : 502 });
    }
    if (url.pathname === "/notify/apk" && req.method === "POST") {
      // (owner 2026-10-29) deploy/staging/build-apk.sh: a new dev APK is up — one urgent email, at once
      if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
      const a = parseApk(await req.json().catch(() => null));
      if (!a) return new Response("Bad Request", { status: 400 });
      const lines: string[] = [];
      const via = await sendApk(notifyConfig(env), fetch, new Date(), a, (s) => lines.push(s));
      return Response.json({ via, log: lines }, { status: via ? 200 : 502 });
    }
    if (url.pathname === "/notify/preview" && req.method === "POST") {
      // what the owner would get: the queued digest (if any) — nothing sent, nothing recorded
      if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
      const s = await readState(r2Store(env.BUCKET, STATUS_PREFIX));
      const c = notifyConfig(env);
      return Response.json({ channel: channelOf(c), digest: !!c.digest, pending: s.pending.length, told: Object.keys(s.told).length, lastDigest: s.lastDigest, messages: compose(s.pending, true, c.ctx) });
    }
    if (url.pathname === "/run/purge-reports" && req.method === "POST") {
      if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
      const r = await purge(env);
      return Response.json(r, { status: r.ok ? 200 : 500 });
    }
    if (url.pathname === "/run/skill" && req.method === "POST") {
      // (T178) the monthly model score by hand; ?month=YYYY-MM scores that archive month
      if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
      const month = url.searchParams.get("month") ?? undefined;
      if (month !== undefined && !/^\d{4}-\d{2}$/.test(month)) return new Response("month must be YYYY-MM", { status: 400 });
      const r = await skill(env, new Date(), month);
      return Response.json(r, { status: r.ok ? 200 : 500 });
    }
    if (url.pathname === "/run/check-github" && req.method === "POST") {
      // (T413) is the dispatch token good? a read with it; starts nothing
      if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
      const r = await checkToken(env, (u, i) => fetch(u, i));
      return Response.json(r, { status: r.ok ? 200 : 500 });
    }
    if (url.pathname === "/run/runtiming" && req.method === "POST") {
      // (T412) the weekly run-timing source check by hand
      if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
      const r = await runTimingCheck(env);
      return Response.json(r, { status: r.ok ? 200 : 500 });
    }
    if (url.pathname === "/run/synopsis" && req.method === "POST") {
      // (T1166) the daily synopsis look by hand
      if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
      const r = await synopsisCheck(env);
      return Response.json(r, { status: r.ok ? 200 : 500 });
    }
    if (url.pathname === "/run/stocking" && req.method === "POST") {
      // (T200) the stocking list by hand; ?accept=1 takes a list the job stopped at, ?whole=1 reads every year
      if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
      const r = await stockingCheck(env, new Date(), { accept: url.searchParams.get("accept") === "1", whole: url.searchParams.get("whole") === "1" });
      return Response.json(r, { status: r.ok ? 200 : 502 });
    }
    if (url.pathname === "/run/riffle" && req.method === "POST") {
      // (T2174) the same look by hand
      if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
      const r = await riffleCheck(env);
      return Response.json(r, { status: r.ok ? 200 : 500 });
    }
    if (url.pathname === "/run/forget-report" && req.method === "POST") {
      // (T559) a report deleted on request (privacy page: "within 30 days"): the live object and every backup copy
      if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
      const id = url.searchParams.get("id") ?? "";
      if (!/^[0-9a-f]{16}$/.test(id)) return new Response("id must be the report's 16 hex characters", { status: 400 });
      if (!env.BACKUP) return Response.json({ ok: false, error: "no BACKUP binding: the backup copies were not deleted" }, { status: 500 });
      try {
        const r = await forgetReport(env.BUCKET as unknown as SrcBucket & { delete(k: string): Promise<void> }, env.BACKUP, id, new Date(),
                                     r2Store(env.BUCKET, STATUS_PREFIX));
        return Response.json({ ok: true, id, ...r });
      } catch (e) {
        return Response.json({ ok: false, id, error: String((e as Error)?.message ?? e) }, { status: 500 });
      }
    }
    if (url.pathname === "/run/backup" && req.method === "POST") {
      if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
      const r = await backup(env);
      return Response.json(r, { status: r.ok ? 200 : 500 });
    }
    const job = url.pathname.match(/^\/run\/(gauges|dfo|inseason)$/)?.[1] as Job | undefined;
    if (!job || req.method !== "POST") return new Response("Not Found", { status: 404 });
    if (!authed(req, env)) return new Response("Forbidden", { status: 403 });
    const regions = url.searchParams.get("regions")?.split(",").filter(Boolean);
    const limit = Number(url.searchParams.get("limit")) || undefined;
    const r = await run(job, env, { regions, limit, dryNotify: url.searchParams.has("dryNotify") });
    return Response.json(r, { status: r.ok ? 200 : 500 });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (new URL(req.url).pathname === "/robots.txt" && (req.method === "GET" || req.method === "HEAD"))
      return noindex(new Response(req.method === "HEAD" ? null : ROBOTS_TXT, { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } }));
    return noindex(await route(req, env));
  },
  async scheduled(ev: { cron: string }, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }): Promise<void> {
    setDeployId(env.CF_VERSION_METADATA?.id);
    // cron strings are in wrangler.toml [triggers]: the minute field names the job
    //   "15 …" DFO, "45 …" in-season, "25 …" the daily backup (T246) + report purge (T271), "55 …" the monthly model
    //   score (T178), "40 …" the weekly run-timing source check (T412), "10 …" the daily synopsis look (T1166),
    //   "30 …" the daily stocking list (T200), "12 …" our own river forecast (T2174), anything else the gauges
    const job = cronJob(ev.cron);
    if (job === "backup") { ctx.waitUntil(Promise.allSettled([backup(env), purge(env)])); return; }
    if (job === "skill") { ctx.waitUntil(skill(env)); return; }
    if (job === "runtiming") { ctx.waitUntil(runTimingCheck(env)); return; }
    if (job === "synopsis") { ctx.waitUntil(synopsisCheck(env)); return; }
    if (job === "stocking") { ctx.waitUntil(stockingCheck(env)); return; }
    if (job === "riffle") { ctx.waitUntil(riffleCheck(env)); return; }
    if (job === "mapguard") { ctx.waitUntil(mapGuard(env)); return; }
    if (job === "dfo-retry") {
      ctx.waitUntil(dfoRetry(env).then((r) => console.log(JSON.stringify({ job: "dfo-retry", ...r })),
                                     (e) => console.error(JSON.stringify({ job: "dfo-retry", error: String((e as Error)?.stack ?? e).slice(0, 500) }))));
      return;
    }
    // (T558 W8) a failed run prints its error and the tail of its log (the step errors were printed as they happened)
    ctx.waitUntil(run(job, env).then((r) => {
      console.log(JSON.stringify({ job, ok: r.ok, wallMs: r.wallMs, meter: r.meter, stepErrors: r.stepErrors.length }));
      if (!r.ok) console.error(JSON.stringify({ job, error: r.error, log: r.log.slice(-10) }));
    }));
  },
};
export { JOBS };
