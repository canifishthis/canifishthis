/**
 * (T234) THE BACKGROUND CHECK — what the phone runs when the system wakes the app (Android WorkManager through
 * expo-background-task, ~15 min at best; iOS when it chooses). Platform-free: the app hands in how to read the feed and
 * the manifest (the SAME reads the open app makes: `fetchObs`, the release manifest), how to raise a notification, and
 * the settings file. Nothing here is shown on a screen; the run is logged in the settings (`runs`).
 *
 *   gauges    only when an alert is on: the feed-wide newest rows (`obs.json`), each alert against its gauge's newest
 *             reading through `@app/core` `evaluateAlerts` (T527: once per crossing of a value or of a percentile's line
 *             for the reading's day, re-armed past a small margin; stale, missing or a day with no line = nothing).
 *             (T554 item 1) a skip is kept on the alert with since-when (its row says "gauge not reporting since …"),
 *             the run line counts the silent ones, and a gauge silent for ALERT_SILENT_TELL_MS is told once.
 *   release   only when "new data ready" is on: the manifest's data release against the one in use (noted by the app
 *             on every open); a release this app is too old to apply is not announced (the app-update prompt says
 *             that, T390). Once per release (`toldRelease`).
 *   app       (v1.1) only when "new app version" is on: the version file our server publishes for this build's channel
 *             (`latest.json` beside the staging APK page, `play.json` for a Play build — deploy/staging/build-apk.sh),
 *             newer than this install → once per version (`appVersionToTell`). Play's own in-app update check needs
 *             the app in the foreground (an Activity), so the background check never asks Play.
 *
 * OFFLINE IS SILENT: no notification, nothing reported, the run logged "offline". Any other failure (an HTTP status, a
 * file that is not the feed's) is reported (`reportFailure`) and logged; the next run tries again. A notification that
 * cannot be raised is reported, and the rule's state is not advanced, so the next run raises it.
 */
import { type AppVersion } from "@app/core";
import type { Manifest } from "../manifest";
import type { ObsFile } from "../feed/history";
import { type NotifySettings, type NotifyState } from "./settings";
/** What a notification carries for its tap. */
export type NotifyData = {
    kind: "gauge";
    rule: string;
    station: string;
    item: string | null;
} | {
    kind: "update";
    release: string;
} | {
    kind: "app";
    version: string;
};
export interface Notice {
    channel: "gauges" | "updates" | "app";
    title: string;
    body: string;
    data: NotifyData;
}
export interface CheckDeps {
    settings: NotifySettings;
    /** the feed-wide newest rows (`fetchObs` over the app's feed base, with the feed gate); throws offline, and (T676
     *  item 2) the gate's `FeedNeedsNewerApp` when the feed asks for a newer app */
    obs(): Promise<ObsFile>;
    /** the release manifest (the update service's url); throws offline */
    manifest(): Promise<Manifest>;
    /** (v1.1) the version file our server publishes for this build (`latest.json` / `play.json`); absent: no channel */
    latestApp?: (() => Promise<unknown>) | null;
    /** raise a local notification */
    notify(n: Notice): Promise<void>;
    /** this app's version: a release asking for a newer one is not announced; null: no gate */
    appVersion?: AppVersion | null;
    now(): number;
    /** (T739) this run was woken by our server's push (`runWake`); `downloading`: the release whose download it started */
    woke?: {
        readonly downloading: string | null;
    };
}
/**
 * Should "new data ready" be told for `m`? Only when the switch is on, the app has noted a release in use, `m`'s data
 * release differs from it, this app can apply it, and it was not told before.
 */
export declare function updateReadyFor(s: Pick<NotifyState, "on" | "updateReady" | "held" | "toldRelease">, m: Manifest, appVersion: AppVersion | null | undefined): boolean;
export declare function runBackgroundCheck(d: CheckDeps): Promise<BgResult>;
export interface BgResult {
    readonly fired: number;
    readonly told: boolean;
    readonly offline: boolean;
    readonly failed: readonly string[];
    /** the run in words, as logged */
    readonly line: string;
}
