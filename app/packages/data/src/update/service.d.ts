/**
 * (T231) THE UPDATE SERVICE — the app's one way to learn that the data origin (R2 behind the data worker) holds something
 * newer, and to fetch it. Platform-free (web and phone run this same code); what differs is injected: how a release is
 * staged (a phone installs a whole set beside the one in use, the web warms its Cache Storage), where the small state is
 * kept, the network's word on being online and metered, and when the app comes back to the foreground.
 *
 *   FEEDS      gauges (`feeds/live`), DFO salmon (`feeds/dfo`), in-season changes (`feeds/inseason`): one
 *              `index.json` each, small. Checked on start, on return to the foreground, every `feedEveryMs` while open
 *              and on the sync button. A conditional GET (`checkObject`: ETag, then sha256) — an unchanged feed costs a
 *              304. A changed one is handed WHOLE to its loader (`apply`), which swaps its reference in one step or
 *              throws (then nothing of it is kept, and the error is said). Always downloaded: they are small.
 *   RELEASE    `release/manifest.json` (app-manifest/2): checked on start, every `releaseEveryMs`, on foreground when it
 *              is due, and on the button. A release is NEW when its `data_release`, tiles, basemap or map assets moved
 *              against the set in use. New → STAGED by the platform (`ReleaseSpec.stage`: verified downloads, written
 *              beside the set in use, which keeps working; nothing in use is swapped). A large download on a metered
 *              connection waits for Wi-Fi unless the reader allowed it (`allowMetered`): (T1310) on a phone it is STAGED AT
 *              ONCE as Wi-Fi-only system downloads (`metered: false`), which start by themselves on Wi-Fi with the app
 *              open, minimized or closed; `phase: "waiting-wifi"` while the phone is on mobile data. Opting in (Download
 *              now, Always) hands them to the system again with mobile data allowed (`ReleaseSpec.remeter`). Only a slow
 *              line that is not mobile data still HOLDS it (T254). Staged → `phase: "ready"`; the
 *              app applies it by restarting (T1330: "Apply now", or a return from the background) and the launch
 *              that opens it says so (`applied`). One pending release at a time: a newer
 *              one is staged after the pending one is applied.
 *   FAILURE    never thrown. Each source keeps its error, when it last failed, and when it last succeeded. Offline is
 *              not an error the reader is shown unless they asked (a manual check); the last good data stays in use and
 *              the next try is backed off (`retryMs` doubling to `maxRetryMs`), and made at once when the network
 *              comes back.
 *
 * `snapshot()` is a new object on every change (for `useSyncExternalStore`); `subscribe` is told after each.
 */
import { type AppVersion, type FeedGate, type MobileDataSetting, type UpdateEvent } from "@app/core";
import { type Held, type Manifest, type StageOutcome } from "../manifest";
export type FeedId = "gauges" | "dfo" | "inseason";
export type SourceId = FeedId | "release";
export interface FeedSpec {
    id: FeedId;
    /** The feed's index (`…/index.json`). */
    url: string;
    /** Hand a changed index to its loader, whole (its text, and its bytes); throw to refuse it (not a feed): nothing of
     *  it is kept. */
    apply?(text: string, bytes: Uint8Array): void | Promise<void>;
}
export interface ReleaseSpec {
    manifestUrl: string;
    /** The set in use, or null (not booted yet: no release check). */
    held(): Held | null;
    /**
     * Download and verify what `m` needs, beside the set in use. Throws on failure; otherwise says what it came to
     * (`StageOutcome`, T555): only `staged` and `waiting` (already installed for the next boot) are "ready" — a release
     * this device refused, one already in use, or one this app does not read is never reported as ready.
     * (T912) `metered`: may its download use mobile data — this service's own rule (`maybeStage`: a download of up to
     * `bigBytes`, or the reader's "Always"). A phone's system downloader carries it on after the app is closed, so the rule
     * must travel with it: false, its jobs wait for Wi-Fi rather than go on over mobile data once the reader leaves Wi-Fi.
     */
    stage(m: Manifest, onProgress: (bytes: number, of: number) => void, o: {
        metered: boolean;
    }): Promise<StageOutcome>;
    /**
     * (T1310) The reader opted in to mobile data while a stage waits on Wi-Fi-only jobs: hand its files to the system's
     * downloader again with `metered` (a phone's `Booted.remeter`). Absent: nothing was queued (the web).
     */
    remeter?(metered: boolean): Promise<void>;
    /**
     * (T1310) Are this stage's downloads the system's (a phone with the system downloader: Wi-Fi-only jobs wait for Wi-Fi by
     * themselves)? Only then is a big update on mobile data staged at once; otherwise it is held, as before (an in-app
     * download would go over mobile data). Absent: false.
     */
    system?(): boolean;
    /** The bytes this device would fetch for `m` (default: `installBytes`, the install's own count — changed files, tiles, mask,
     *  basemap AND the rule book; T555: one function for the mobile-data gate and the first install's). */
    need?(m: Manifest, held: Held): number;
}
/** The small state kept across launches: what was seen of each feed, when, and the metered setting. */
export interface UpdateStore {
    read(): string | null;
    write(text: string): void;
}
export interface NetworkLike {
    online(): boolean;
    /** A metered connection (cellular, a hotspot) — (T254) or a slow line; absent: never metered (the web). */
    metered?(): boolean;
    /**
     * (T1310) The device's own word alone: mobile data or a hotspot, NOT a slow line. A big update is staged at once on it
     * as Wi-Fi-only system downloads; a slow line that is not mobile data still holds it (T254). Absent: `metered`.
     */
    expensive?(): boolean;
    subscribe?(on: (online: boolean) => void): () => void;
}
/** What `phoneNetwork` reads of the device (`@app/ui-native` `connectivity`) and of the app's `Net` (its slow-line mode). */
export interface PhoneConnectivity {
    online(): boolean;
    metered?(): boolean;
    subscribe(on: (online: boolean) => void): () => void;
    watchMetered?(on: (metered: boolean) => void): () => void;
}
export interface ModeSource {
    mode(): {
        low: boolean;
        why?: string | null;
    };
    subscribeMode(on: (m: {
        low: boolean;
        why?: string | null;
    }) => void): () => void;
}
/**
 * The update service's network on a phone: metered on mobile data, and (T254) on a slow line unless the reader's setting
 * chose the low mode. Told when the device comes online, when it leaves a metered connection, and (T265) when the slow
 * mode clears: NetInfo's Wi-Fi event lands a render BEFORE `useNetMode` clears the low mode, so at that instant a big
 * update was still held — and nothing asked again until the next foreground return.
 */
export declare function phoneNetwork(c: PhoneConnectivity, net: ModeSource, extra?: {
    offline?: () => boolean;
}): NetworkLike;
export interface UpdatePolicy {
    feedEveryMs: number;
    releaseEveryMs: number;
    /** A foreground return re-checks a group only when it was last checked longer ago than this. */
    foregroundAfterMs: {
        feeds: number;
        release: number;
    };
    retryMs: number;
    maxRetryMs: number;
    /** A release download larger than this waits for Wi-Fi on a metered connection. */
    bigBytes: number;
}
export declare const UPDATE_POLICY: UpdatePolicy;
export interface Timers {
    set(fn: () => void, ms: number): unknown;
    clear(h: unknown): void;
}
export interface UpdateOptions {
    feeds: readonly FeedSpec[];
    release?: ReleaseSpec | null;
    store?: UpdateStore;
    fetch?: typeof fetch;
    now?: () => number;
    timers?: Timers;
    network?: NetworkLike;
    /** Told when the app returns to the foreground (visible again). */
    lifecycle?: {
        subscribe(on: () => void): () => void;
    };
    policy?: Partial<UpdatePolicy>;
    /** (T251) Told of every check and step, for the Updates log (`createUpdateLog`); a throw is ignored. */
    onEvent?: (e: UpdateEvent) => void;
    /**
     * (T251) THE RELEASE GATE: this app's version. A manifest whose `minAppVersion` is newer is not staged — the data in
     * use is kept and the release reads `phase: "app-too-old"` ("Update the app to get new regulations"). Omitted: no
     * gate. Every app passes its version: a store build can lag, and so can a web tab left open across a site deploy
     * (T1064 item 2).
     */
    appVersion?: AppVersion | null;
    /**
     * (T237) The report outbox: what the reader sent while offline goes out with this service's own retry — on every check
     * the device is online for, and the moment the network comes back. A failure here never fails a check.
     */
    outbox?: {
        pending(): number;
        flush(): Promise<unknown>;
    } | null;
    /**
     * (T676 item 2) THE FEED GATE every feed reader was given (core `createFeedGate`, this app's version): a feed whose
     * loader refused it as newer than this app (`FeedNeedsNewerApp`) is not a failure — not reported, not "seen", the
     * loader's last capture stays in use — and the snapshot's `needsApp` says the version needed, which raises the release
     * gate's update prompt. The gate also hears the readers' own fetches (run timing's, read on its own), so `needsApp`
     * is the gate's word, whoever asked.
     */
    feedGate?: FeedGate | null;
}
export interface SourceStatus {
    readonly id: SourceId;
    /** When the origin last answered a check (a 304 or a 200), by this device's clock; null: never. */
    readonly checkedAt: number | null;
    /** When new content from it was last put in use; null: never on this device. */
    readonly updatedAt: number | null;
    /** The last failure, cleared by the next success. */
    readonly error: string | null;
    readonly failedAt: number | null;
    /** The last failure was the network (offline), not the origin or the bytes. */
    readonly offline: boolean;
    readonly failures: number;
    /** (T676 item 2) a feed's last index asked for a newer app (the version), so its capture stays in use; null: none */
    readonly needsApp?: string | null;
}
export type ReleasePhase = "current" | "waiting-wifi" | "downloading" | "ready" | "app-too-old";
export interface ReleaseStatus extends SourceStatus {
    readonly phase: ReleasePhase;
    /** The release pending (waiting, downloading or ready), or refused for an old app (`app-too-old`), or null. */
    readonly target: string | null;
    /** The newest source date the pending manifest states (ISO day), for "Updated to <date>"; null: none stated. */
    readonly targetDate: string | null;
    /** (T555) The release this device REFUSED (it proved defective here: bytes that fail their sha, a format or a decode
     *  failure) and went back to the set it had — a named state, kept until another release is staged; null: none. */
    readonly refused: string | null;
    readonly progress: {
        readonly bytes: number;
        readonly of: number;
    } | null;
    /** (T1310 review) `waiting-wifi`: true when its files are queued with the system's downloader (they start on Wi-Fi
     *  by themselves, the app open or not); false or absent: HELD in the app (a slow line, or no system downloader) */
    readonly queued?: boolean;
    /** (T251) `app-too-old`: the app version the release asks for */
    readonly needsApp?: string | null;
}
export interface UpdateSnapshot {
    /** A check is under way (the cheap metadata step; a release download is `release.phase`). */
    readonly checking: boolean;
    /** The last check the reader asked for: when it finished and whether everything answered. */
    readonly manual: {
        readonly at: number;
        readonly ok: boolean;
    } | null;
    readonly feeds: readonly SourceStatus[];
    readonly release: ReleaseStatus | null;
    readonly allowMetered: boolean;
    /** (T298) the reader's mobile-data setting: Always / Ask / Wi-Fi only (`allowMetered` is "always") */
    readonly mobileData: MobileDataSetting;
    /** (T298) the setting was never answered (still the default "ask"): the first prompt's answer is kept */
    readonly mobileDataAnswered: boolean;
    /** (T676 item 2) a live feed this app is too old for asks for this version (the feed gate's highest), or null: the
     *  same update prompt as a release's `app-too-old` */
    readonly needsApp?: string | null;
}
export interface UpdateService {
    start(): void;
    stop(): void;
    /** Check now. `manual`: the reader asked (the button), so a failure is shown. Resolves when the metadata step is done. */
    check(o?: {
        manual?: boolean;
        feeds?: boolean;
        release?: boolean;
    }): Promise<void>;
    snapshot(): UpdateSnapshot;
    subscribe(on: () => void): () => void;
    /** The boot read this manifest an instant ago (the web, T129): the first release check is not due before the interval. */
    seedRelease(m: Manifest): void;
    /** The pending release was put in use (the app re-booted onto it). (T251) `from`, `ms`: for the Updates log. */
    applied(release: string, info?: {
        from?: string | null;
        ms?: number;
    }): void;
    /**
     * (T555) The apply's boot went back to the set it had (`Booted.rolledBack`): the release is NOT in use. The service stays
     * "current" and names the refused release; no "applied", no "Updated to" (boot already reported the rollback).
     */
    notApplied(refused: string, why: string): void;
    /** (T251) Forget every validator (ETag, sha) and the manifest last read: the next check downloads each object whole. */
    forget(): void;
    /** Large release downloads over a metered connection: on is the setting's "always", off its "wifi". */
    allowMetered(on: boolean): void;
    /** (T298) The mobile-data setting (More → Data, or the first install's prompt). Large updates go on mobile data only on "always". */
    setMobileData(s: MobileDataSetting): void;
    /** Feed changes, by id: what re-asks its readers (the map's colouring) keys on it. */
    onFeedChange(on: (id: FeedId) => void): () => void;
}
/** The newest date a manifest's sources state, or null. */
export declare function manifestDate(m: Manifest): string | null;
/**
 * Is `m` a different set than the one held? (T555) ONE definition, the install's own (`sameSet` over `pointerFor`): the data
 * release, every file's sha, the tiles, basemap, map assets and the rule book. Boot's `stage` asks the same question, so the
 * service never calls a set new that boot would call "in use" (or the other way round).
 */
export declare function releaseMoved(held: Held, m: Manifest): boolean;
export declare function createUpdateService(o: UpdateOptions): UpdateService;
