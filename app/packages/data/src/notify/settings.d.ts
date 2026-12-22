/**
 * (T234) THE NOTIFICATION SETTINGS, KEPT ON THE PHONE (one small file of the app's own, never inside a release, never
 * sent anywhere): the global switch, the "new data ready" switch, the reader's gauge alerts, what the background check
 * remembers between runs (each rule's side of its line, the release in use and the last release told), and the last
 * background runs (to measure how late the phone runs them).
 *
 * EVERYTHING OPT-IN: a fresh install has every switch off and no rule. The background check is wanted only while
 * `active` says so.
 *
 * Every change re-reads the file first and writes it whole: the background check (a headless start, or the same runtime
 * with the app in the background) and the settings page write the same file, and neither may undo the other's change.
 * A write that fails throws to whoever asked (the page shows it).
 *
 * (T527) THE FILE IS `v: 3`: one alert model, stock-style (a gauge crossing above / below a value or a percentile for
 * the day, once per crossing). A v1 or v2 file reads into v3 through the one reader (`migrateAlertRule`): above / below a
 * value is kept with its switch and state; a ±% in 24 h alert (v1.1) cannot become a crossing, so it is REFUSED — kept in
 * `refused` with its words, shown on More → Notifications until the reader dismisses it, and reported. Nothing is dropped
 * quietly.
 */
import { type AlertRuleState, type GaugeAlertRule, type RefusedAlert } from "@app/core";
export interface BgRun {
    /** when it started (epoch ms, this device's clock) */
    readonly at: number;
    readonly ms: number;
    /** what it found, in words (`NOTIFY_WORDS.run`) */
    readonly result: string;
}
export interface NotifyState {
    readonly v: 3;
    /** the global switch */
    readonly on: boolean;
    /** tell me when newer regulations data is ready */
    readonly updateReady: boolean;
    /** (v1.1) tell me when a newer app version is out */
    readonly appVersion: boolean;
    readonly rules: readonly GaugeAlertRule[];
    readonly ruleState: Readonly<Record<string, AlertRuleState>>;
    /** (T527) saved alerts this version could not keep, said on the page until dismissed */
    readonly refused: readonly RefusedAlert[];
    /** the data release in use (the app notes it on every open), null before the first */
    readonly held: string | null;
    /** the newest release already told (once per release) */
    readonly toldRelease: string | null;
    /** (v1.1) the newest app version already told ("0.6.0+14"), once per version */
    readonly toldAppVersion: string | null;
    /** the last background runs, oldest first */
    readonly runs: readonly BgRun[];
}
export declare const NOTIFY_DEFAULT: NotifyState;
/** How many background runs the log keeps. */
export declare const RUNS_KEPT = 20;
/**
 * The settings file as whole text. (T554 item 2) `write` is atomic (a temp file moved over it, store.native.ts);
 * `keepAside` copies a file that cannot be read beside it (`notify.json.corrupt-<ms>`) before anything overwrites it —
 * a store without it refuses to overwrite an unreadable file (the reader's alerts are never lost unkept).
 */
export interface NotifyText {
    read(): string | null;
    write(text: string): void;
    keepAside?(text: string): void;
}
/** Is there anything for the background check to do? */
export declare function notifyActive(s: Pick<NotifyState, "on" | "updateReady" | "appVersion" | "rules">): boolean;
export interface NotifySettings {
    /** the state as the file holds it now */
    read(): NotifyState;
    /** read, change, write whole; throws when the write fails. Listeners are told. */
    update(fn: (s: NotifyState) => NotifyState): NotifyState;
    subscribe(on: () => void): () => void;
}
export declare function createNotifySettings(store: NotifyText): NotifySettings;
export declare const setNotifyOn: (on: boolean) => (s: NotifyState) => NotifyState;
export declare const setUpdateReady: (on: boolean) => (s: NotifyState) => NotifyState;
export declare const setAppVersionNotice: (on: boolean) => (s: NotifyState) => NotifyState;
/** Add an alert; adding one turns notifications on — that is what the reader asked. Its side is read on the next check. */
export declare const putRule: (r: GaugeAlertRule) => (s: NotifyState) => NotifyState;
/** One alert's own switch; on again, it starts again (its side read on the next check, when it last fired kept). */
export declare const setRuleOn: (id: string, on: boolean) => (s: NotifyState) => NotifyState;
export declare const removeRule: (id: string) => (s: NotifyState) => NotifyState;
/** (T527) The reader has read the note on the alerts that were not kept. */
export declare const dismissRefused: (s: NotifyState) => NotifyState;
/** The app opened on this data release: the release in use. */
export declare const noteHeld: (release: string) => (s: NotifyState) => NotifyState;
export declare const noteRun: (r: BgRun) => (s: NotifyState) => NotifyState;
/** (T563) The percentile alerts' lines worked out again from the record the phone holds now (one write, only when one moved). */
export declare const setRuleLines: (rules: readonly GaugeAlertRule[]) => (s: NotifyState) => NotifyState;
