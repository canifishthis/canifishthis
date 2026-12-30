/**
 * (T234) THE BACKGROUND CHECK — what the phone runs when the system wakes the app (Android WorkManager through
 * expo-background-task, ~15 min at best; iOS when it chooses). Platform-free: the app hands in how to read the feed and
 * the manifest (the SAME reads the open app makes: `fetchObs`, the release manifest), how to raise a notification, and
 * the settings file. Nothing here is shown on a screen; the run is logged in the settings (`runs`).
 *
 *   gauges    only when an alert is on: the feed-wide newest rows (`obs.json`), each alert against its gauge's newest
 *             reading through `@app/core` `evaluateAlerts` (T527: once per crossing of a value or of a percentile's line
 *             for the reading's day, re-armed past a small margin, (T2089) also by a held reading since the last check; stale, missing, a day with no line, or a level on another zero than the record (T1694) = nothing).
 *             (T554 item 1) a skip is kept on the alert with since-when (its row says "gauge not reporting since …"),
 *             the run line counts the silent ones, and a gauge silent for ALERT_SILENT_TELL_MS is told once.
 *   release   only when "new data ready" is on: the manifest's data release against the one in use (noted by the app
 *             on every open); a release this app is too old to apply is not announced (the app-update prompt says
 *             that, T390). Once per release (`toldRelease`).
 *   stocking  (T200) only when a stocked lake alert is on: the stocking list (one small file, a 304 when unchanged) against what
 *             each alert already knew (core `checkStockAlerts`); one notice for all a check finds. No file: nothing is said.
 *   app       (v1.1) only when "new app version" is on: the version file our server publishes for this build's channel
 *             (`latest.json` beside the staging APK page, `play.json` for a Play build — deploy/staging/build-apk.sh),
 *             newer than this install → once per version (`appVersionToTell`). Play's own in-app update check needs
 *             the app in the foreground (an Activity), so the background check never asks Play.
 *
 * OFFLINE IS SILENT: no notification, nothing reported, the run logged "offline". Any other failure (an HTTP status, a
 * file that is not the feed's) is reported (`reportFailure`) and logged; the next run tries again. A notification that
 * cannot be raised is reported, and the rule's state is not advanced, so the next run raises it.
 *
 * (T1694) ONE CHECK AT A TIME: a push wake-up during the periodic check waits for it, so it sees what was already told.
 * NOTIFICATIONS BLOCKED in the phone's settings: nothing is raised; a release or an app version is not marked as told, and
 * a gauge crossing passes untold (owner 2026-11-05); (T2041) the same for one kind turned off there (`kindsOff`). A PHONE WITH NO FREE SPACE still rings: the reading in hand is used,
 * and when what was told cannot be saved, the kept copies are dropped to make room (`makeRoom`), else this runtime
 * remembers it. (T200) Not a stocking: it is kept before it is told, so with no room even then it waits for a later check.
 */
import {
  alertNotification, alertSilentNotification, APP_VERSION_NOTE, appVersionToTell, checkStockAlerts, evaluateAlerts, feedStoodSince, isEnvironment, isFeedTooNew, alertReading, heldReadings, newestReading,
  NOTIFY_WORDS, releaseAllowed, reportFailure, stockNotice, UPDATE_DOWNLOAD_NOTE, UPDATE_READY_NOTE, type AppVersion, type StockAlert, type StockingFeed,
} from "@app/core";
import type { Manifest } from "../manifest";
import type { ObsFile } from "../feed/history";
import { noteRun, type NotifySettings, type NotifyState } from "./settings";
import type { AlertRuleState } from "@app/core";

/** What a notification carries for its tap. */
export type NotifyData =
  | { kind: "gauge"; rule: string; station: string; item: string | null }
  | { kind: "update"; release: string }
  | { kind: "app"; version: string }
  /** the lake; null: several at once */
  | { kind: "stocking"; item: string | null };

/** The kinds of notification the phone can turn off one by one (Android's channels). */
export type NotifyKind = "gauges" | "updates" | "app" | "stocking";

export interface Notice { channel: NotifyKind; title: string; body: string; data: NotifyData }

export interface CheckDeps {
  settings: NotifySettings;
  /** the feed-wide newest rows (`fetchObs` over the app's feed base, with the feed gate); throws offline, and (T676
   *  item 2) the gate's `FeedNeedsNewerApp` when the feed asks for a newer app */
  obs(): Promise<ObsFile>;
  /** (T200) the stocking list, held to the feed gate as `obs`; null: no file. Throws offline */
  stocking(): Promise<StockingFeed | null>;
  /** the release manifest (the update service's url); throws offline */
  manifest(): Promise<Manifest>;
  /** (v1.1) the version file our server publishes for this build (`latest.json` / `play.json`); absent: no channel */
  latestApp?: (() => Promise<unknown>) | null;
  /** raise a local notification */
  notify(n: Notice): Promise<void>;
  /** this app's version: a release asking for a newer one is not announced; null: no gate */
  appVersion?: AppVersion | null;
  now(): number;
  /** (T1694) does the phone let the app notify now? Absent: not asked (as before) */
  allowed?: () => Promise<boolean>;
  /** (T2041) the kinds turned off in the phone's settings while the app itself may notify: each is held as if the app were blocked */
  kindsOff?: () => Promise<readonly NotifyKind[]>;
  /** (T1694) drop what the check can read again (its kept copies), when the settings file cannot be written */
  makeRoom?: () => void;
  /** (T739) this run was woken by our server's push (`runWake`); `downloading`: the release being downloaded now, which
   *  is not told yet */
  woke?: { readonly downloading: string | null; /** (T1694) the release downloaded and waiting to be used */ readonly ready?: string | null;
           /** (T1694) the update service answered: what it does not name as downloading is not */ readonly seen?: boolean };
}

/** (T1694) How long a release found downloading is left untold by the checks that cannot see how its download went (the
 *  phone's own periodic one): past it, the download stopped or waits, and the reader is told. */
export const DOWNLOAD_QUIET_MS = 6 * 3_600_000;

/**
 * Should "new data ready" be told for `m`? Only when the switch is on, the app has noted a release in use, `m`'s data
 * release differs from it, this app can apply it, and it was not told before.
 */
export function updateReadyFor(s: Pick<NotifyState, "on" | "updateReady" | "held" | "toldRelease">, m: Manifest,
                               appVersion: AppVersion | null | undefined): boolean {
  if (!s.on || !s.updateReady || s.held === null) return false;
  if (m.data_release === s.held || m.data_release === s.toldRelease) return false;
  return appVersion ? releaseAllowed(m.minAppVersion, appVersion).ok : true;
}

const said = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** (T1694) the check under way over each settings file: the next one starts when it ends */
const underWay = new WeakMap<NotifySettings, Promise<unknown>>();
/** (T1694) alert states that could not be saved, each with the saved state it replaces: used while that still stands */
const unsaved = new WeakMap<NotifySettings, Record<string, { over: string; state: AlertRuleState }>>();

export function runBackgroundCheck(d: CheckDeps): Promise<BgResult> {
  const before = underWay.get(d.settings) ?? Promise.resolve();
  const mine = (async () => {
    try { await before; } catch (e) { reportFailure(e); }
    return check(d);
  })();
  underWay.set(d.settings, mine);
  return mine;
}

async function check(d: CheckDeps): Promise<BgResult> {
  const started = d.now();
  const s0 = d.settings.read();
  const parts: string[] = [];
  let offline = false;
  const failed: string[] = [];
  /** logged; `reportFailure` (at the catch) says nothing of the environment's */
  const fail = (e: unknown) => {
    if (isEnvironment(e)) offline = true;
    else failed.push(said(e));
  };
  let fired = 0;
  let silent = 0;
  let told = false;
  let tooOld = false;

  let allowed = true;
  if (s0.on && d.allowed) try { allowed = await d.allowed(); } catch (e) { reportFailure(e); }
  let off: readonly NotifyKind[] = [];
  if (s0.on && allowed && d.kindsOff) try { off = await d.kindsOff(); } catch (e) { reportFailure(e); }
  const may = (k: NotifyKind) => allowed && !off.includes(k);

  const live = s0.on ? s0.rules.filter((r) => r.on) : [];
  if (live.length) {
    try {
      const obs = await d.obs();
      // (T1694) the switches as they are NOW: one turned off while the gauges were read rings nothing
      const cur = d.settings.read();
      const wanted = live.filter((r) => cur.on && cur.rules.some((x) => x.id === r.id && x.on));
      const mem = unsaved.get(d.settings) ?? {};
      const base = (id: string) => JSON.stringify(cur.ruleState[id] ?? null);
      const stateNow = { ...cur.ruleState, ...Object.fromEntries(Object.entries(mem).filter(([id, m]) => m.over === base(id)).map(([id, m]) => [id, m.state])) };
      const e = evaluateAlerts(wanted, stateNow, (r) => alertReading(obs, r.station, r.quantity), d.now(),
                               (r) => r.quantity === "level" && !!obs.offRecord?.includes(r.station),
                               (r) => newestReading(obs.stations[r.station], r.quantity === "level" ? "discharge" : "level"),
                               (r) => heldReadings(obs.stations[r.station], r.quantity), feedStoodSince(obs.stations, d.now(), stateNow));
      const states = { ...e.states };
      for (const f of e.fire) {
        if (!may("gauges")) {
          const { firedAt = null, rang = null } = stateNow[f.rule.id] ?? {};   // nothing rang: no quiet hours start
          states[f.rule.id] = { ...states[f.rule.id]!, firedAt, rang };
          continue;
        }
        try {
          await d.notify({ channel: "gauges", ...alertNotification(f.rule, f.reading),
                           data: { kind: "gauge", rule: f.rule.id, station: f.rule.station, item: f.rule.water?.item ?? null } });
          fired++;
        } catch (err) {
          // not raised: its state stays where it was, so the next run raises it
          reportFailure(err);
          failed.push(said(err));
          const prev = stateNow[f.rule.id];
          if (prev) states[f.rule.id] = prev; else delete states[f.rule.id];
        }
      }
      // (T554 item 1) a gauge silent for a day: told once; not raised, it is told on the next run
      const untell = (id: string) => {
        const all = states[id]!.still !== undefined;                       // (T2138) it spoke for every alert
        for (const [k, s] of Object.entries(states)) if (k === id || (all && s.still !== undefined)) states[k] = { ...s, silentTold: null };
      };
      for (const r of e.silent) {
        if (!may("gauges")) { untell(r.id); continue; }
        try {
          await d.notify({ channel: "gauges", ...alertSilentNotification(r, states[r.id]!),
                           data: { kind: "gauge", rule: r.id, station: r.station, item: r.water?.item ?? null } });
        } catch (err) {
          reportFailure(err);
          failed.push(said(err));
          untell(r.id);
        }
      }
      silent = e.skipped.filter((k) => k === "missing" || k === "stale").length;
      // only the alerts still there (one deleted while the check ran stays deleted)
      const save = () => d.settings.update((s) => ({ ...s, ruleState: { ...s.ruleState,
        ...Object.fromEntries(Object.entries(states).filter(([id]) => s.rules.some((r) => r.id === id))) } }));
      const kept = Object.fromEntries(Object.entries(states).map(([id, state]) => [id, { over: base(id), state }]));
      try { save(); unsaved.delete(d.settings); } catch (err) {
        if (!d.makeRoom) { unsaved.set(d.settings, kept); throw err; }
        reportFailure(err);
        d.makeRoom();
        try { save(); unsaved.delete(d.settings); } catch (again) { unsaved.set(d.settings, kept); throw again; }
      }
    } catch (e) {
      // (T676 item 2) the gauge feed asks for a newer app: a known state, said in the run line, never reported (the
      // alerts' states stand; the open app shows the update prompt)
      if (isFeedTooNew(e)) tooOld = true;
      else { reportFailure(e); fail(e); }
    }
  }

  // (T200) not while the phone blocks notifications: nothing is marked as told, so it is told once they are allowed again
  const lakes = s0.on ? s0.stocking.filter((a) => a.on) : [];
  let stockingTooOld = false;
  if (may("stocking") && lakes.length) {
    try {
      const feed = await d.stocking();
      const was = d.settings.read(), wanted = was.on ? was.stocking.filter((a) => a.on) : [];   // as the switches are NOW
      if (feed && wanted.length) {
        const r = checkStockAlerts(wanted, feed, d.now());
        // SAVED BEFORE IT IS TOLD: one that cannot be kept would be told again every 15 minutes. Not raised: put back
        const save = (from: readonly StockAlert[], to: readonly StockAlert[]) => d.settings.update((s) => ({ ...s, stocking: s.stocking.map((a) => {
          const i = from.findIndex((x) => x.item === a.item && x.since === a.since && x.on === a.on);
          return i < 0 ? a : to[i]!;
        }) }));
        if (JSON.stringify(r.alerts) !== JSON.stringify(wanted)) try { save(wanted, r.alerts); } catch (err) {
          if (!d.makeRoom) throw err;
          reportFailure(err);
          d.makeRoom();
          save(wanted, r.alerts);
        }
        if (r.news.length) try {
          await d.notify({ channel: "stocking", ...stockNotice(r.news), data: { kind: "stocking", item: r.news.length === 1 ? r.news[0]!.item : null } });
          fired++;
        } catch (err) {
          save(r.alerts, wanted);
          throw err;
        }
      }
    } catch (e) {
      if (isFeedTooNew(e)) stockingTooOld = true;
      else { reportFailure(e); fail(e); }
    }
  }

  if (may("updates") && s0.on && s0.updateReady && s0.held !== null) {
    try {
      const m = await d.manifest();
      // (T1694) one downloading now is not told, and not marked as told: a later check tells it
      const now = d.now(), kept = d.settings.read().downloading;
      const downloading = d.woke?.downloading === m.data_release
        || (!d.woke?.seen && kept?.release === m.data_release && now - kept.at < DOWNLOAD_QUIET_MS);
      if (d.woke?.downloading === m.data_release) d.settings.update((s) => ({ ...s, downloading: { release: m.data_release, at: now } }));
      if (!downloading && updateReadyFor(d.settings.read(), m, d.appVersion)) {
        // (T739) a push wake says it is to download (the wake already tried and could not start it); one already
        // downloaded, and the periodic check, say it is ready
        const note = d.woke && d.woke.ready !== m.data_release ? UPDATE_DOWNLOAD_NOTE : UPDATE_READY_NOTE;
        await d.notify({ channel: "updates", title: note.title, body: note.body,
                         data: { kind: "update", release: m.data_release } });
        d.settings.update((s) => ({ ...s, toldRelease: m.data_release }));
        told = true;
      }
    } catch (e) { reportFailure(e); fail(e); }
  }

  let toldApp = false;
  if (may("app") && s0.on && s0.appVersion && d.latestApp && d.appVersion) {
    try {
      const latest = await d.latestApp();
      const key = appVersionToTell(d.settings.read(), latest, d.appVersion);
      if (key) {
        const v = key.split("+")[0]!;
        await d.notify({ channel: "app", title: APP_VERSION_NOTE.title, body: APP_VERSION_NOTE.body(v),
                         data: { kind: "app", version: v } });
        d.settings.update((s) => ({ ...s, toldAppVersion: key }));
        toldApp = true;
      }
    } catch (e) { reportFailure(e); fail(e); }
  }

  const W = NOTIFY_WORDS.run;
  if (d.woke) parts.push(W.woke);
  if (d.woke?.downloading) parts.push(W.downloading);
  if (!s0.on || (!live.length && !lakes.length && !s0.updateReady && !s0.appVersion)) parts.push(W.noRules);
  if (!allowed) parts.push(NOTIFY_WORDS.permission.denied);
  const asked: Record<NotifyKind, boolean> = { gauges: live.length > 0, stocking: lakes.length > 0, updates: s0.updateReady, app: s0.appVersion };
  for (const k of off) if (asked[k]) parts.push(NOTIFY_WORDS.kindOff[k].replace(/\.$/, ""));
  if (fired) parts.push(W.fired(fired));
  if (silent) parts.push(W.silent(silent));
  if (tooOld) parts.push(W.appTooOld);
  if (stockingTooOld) parts.push(W.stockingTooOld);
  if (told) parts.push(W.updateReady);
  if (toldApp) parts.push(W.appVersion);
  if (offline) parts.push(W.offline);
  for (const f of failed) parts.push(W.failed(f));
  if (parts.length === (d.woke ? 1 : 0)) parts.push(W.quiet);
  const result: BgResult = { fired, told, offline, failed, line: parts.join(", ") };
  try {
    d.settings.update(noteRun({ at: started, ms: d.now() - started, result: result.line }));
  } catch (e) { reportFailure(e); }
  return result;
}

export interface BgResult {
  readonly fired: number;
  readonly told: boolean;
  readonly offline: boolean;
  readonly failed: readonly string[];
  /** the run in words, as logged */
  readonly line: string;
}
