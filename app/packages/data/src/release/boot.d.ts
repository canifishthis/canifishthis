/**
 * START-UP (P11): manifest → (native: install / update) → paint → ready. What App.tsx runs before it draws the Shell,
 * platform-free: the platform half (`@app/data/release/platform`) is passed in, so a test runs the same function the
 * app does over fakes.
 *
 *   web      manifest (network) → the loader over Cache Storage + sql.js → paint decoded. Nothing else is fetched
 *            before the first coloured map; every other file waits for the first question that needs it.
 *   native   the HELD set first (`release/current`): a launch needs no network. First run: the manifest is required
 *            and `install` downloads every file (progress). Every launch with a network: the manifest (5 s) is compared
 *            with the held set — its data files, tiles, mask, basemap and map assets — and only what changed is
 *            downloaded, in the background; the pointer swaps when it is all verified and the swap is USED at the next
 *            launch, when the set it replaced is pruned — never before the new one has opened, decoded its paint and
 *            paired. A new set that will not open ROLLS BACK to the set it replaced (still on disk: nothing is pruned
 *            before success), and the reader is told (`Booted.rolledBack`). Only a VERIFIED defect — bytes that fail
 *            their sha, a format or handles mismatch, a decode failure of verified bytes (`provenDefect`) — refuses
 *            it for good: the pointer goes back, the set is deleted and not installed again until the manifest names
 *            another. Anything else (an IO or opener failure) is rolled back for THIS launch only: the pointer, the
 *            set and the set it replaced all stay, and the next launch tries it again.
 *            (T403) A held set THIS app cannot read (`readsRelease`: kept from an older app, say 0.4.0's after an update
 *            to 0.5.0) is never opened: the manifest's set is installed over it before the map, like a first run, and
 *            with no manifest the start fails and says so. No set this app cannot read is installed, opened or rolled
 *            back to.
 */
import { type AppVersion, type Paint } from "@app/core";
import { type Net } from "../net";
import { type Held, type Manifest, type StageOutcome } from "../manifest";
import { type TileKeysMap } from "../tileKeys";
import type { WaterSource } from "../index";
import type { SourceOptions } from "./source";
import { type LookBytes, type Progress, type ReleaseFs } from "./install";
import type { Rebuild } from "./patch";
import type { BackgroundNative, BgItem, BgJob } from "./bgDownload";
import { type SalmonFeedSource } from "../feed/salmon";
import { type DbName, type Opener, type ReleaseLoader, type ReleaseSource } from "./loader";
import type { Region } from "../pack.generated";
/** What `@app/data/release/platform` exports (structurally; a test passes fakes). */
export interface ReleasePlatform {
    releaseOpener(at: {
        wasmBase: string;
        installed: (name: DbName) => {
            dir: string;
            file: string;
        } | null;
        net?: Net | null;
    }): Opener;
    releaseCache(name?: string): Promise<{
        readonly kind: string;
        get(url: string): Promise<Uint8Array | null>;
        put(url: string, bytes: Uint8Array): Promise<void>;
    }>;
    releaseSource(m: Manifest, at: {
        base: string;
        cache: Awaited<ReturnType<ReleasePlatform["releaseCache"]>>;
        held: Held | null;
        fetch?: typeof fetch;
        net?: Net | null;
    }): ReleaseSource;
    device(fetchImpl?: typeof fetch, bg?: BackgroundNative | null): {
        fs: ReleaseFs;
        download: (url: string, expect: {
            bytes: number;
            sha256: string;
        }) => Promise<Uint8Array>;
        toDisk: (url: string, path: string, expect: {
            bytes: number;
            sha256: string;
        }, onBytes?: (n: number) => void) => Promise<void>;
        dirUri(path: string): string;
        fileUri(path: string): string;
        background?: {
            queue(items: BgItem[], metered: boolean): Promise<void>;
        };
        /** (T738) what the device holds of each big file now: the bar counts them from the first moment (`tally.ts`) */
        look?: LookBytes;
        space?: DeviceSpace;
        /** (T1447) rebuild an update's tiles from the held archive and a patch (`patch.ts`) */
        rebuild?: Rebuild;
    } | null;
}
/** (T722 F9) The phone's free bytes (NaN: it would not say) and the bytes a file under the install root holds (0: none). */
export interface DeviceSpace {
    free(): Promise<number>;
    size(path: string): Promise<number>;
}
/** (T298) "wifi": a first install held for Wi-Fi by the reader's mobile-data choice. */
/** (T746) "apply": the set opening is one this device has not opened before (downloaded earlier, put in use now). */
export type BootStage = "manifest" | "wifi" | "install" | "paint" | "apply";
/**
 * (T298) THE FIRST INSTALL'S MOBILE-DATA GATE, the app's (it asks the reader and keeps the answer as the setting).
 */
export interface MobileDataGate {
    /** May a download of `bytes` use mobile data: "go", or "wifi" (it waits for Wi-Fi). Asks when the setting says Ask. */
    decide(bytes: number): Promise<"go" | "wifi">;
    /** After "wifi": resolves "wifi" once an unmetered line is up (at once if it is), or "now" if the reader chose to go. */
    untilAllowed(): Promise<"wifi" | "now">;
}
export interface BootOptions {
    /** `ENDPOINTS.manifest`. */
    manifestUrl: string;
    /** `ENDPOINTS.release`: every manifest url is relative to it. */
    releaseBase: string;
    /** Where sql.js finds its wasm (web). */
    wasmBase: string;
    platform: ReleasePlatform;
    feed?: SourceOptions["feed"];
    /** (T211) the live DFO salmon feed (last capture kept): laid over the release's salmon file (`withLiveSalmon`) */
    salmonFeed?: SalmonFeedSource;
    fetch?: typeof fetch;
    /** (T254) the app's bad-connection kit: the web source's fetches take their turn, survive cuts, say how far they got */
    net?: Net | null;
    /** `release`: (T746) with "apply", the id of the release being put in use (its line is picked by it, core `applyLine`) */
    onStage?: (s: BootStage, release?: string | null) => void;
    onProgress?: (p: Progress) => void;
    /** (T298) a phone's system downloader (Android's DownloadManager): the first install's big files go on with the app closed */
    background?: BackgroundNative | null;
    /**
     * (T298) Before the first install's big files go to the system's downloader: the app asks to notify where the system
     * needs it (Android 13+: its download notification shows only then). Never throws; absent: nothing is asked.
     */
    beforeBackground?: () => Promise<void>;
    /** (T298) a phone's first install asks before a large download on mobile data (absent: it just goes) */
    mobileData?: MobileDataGate | null;
    /**
     * (T256) The web waits for paint before the Shell draws (default). False: a start that opens a Regulations page first
     * (`?regs=`, a water's own page) draws it without paint — the map's status asks for paint when it is shown. Native
     * ignores it (paint is on disk).
     */
    paintFirst?: boolean;
    /**
     * (T304) The region the start is about (a water's own page names its region, `cift:region`): the web loader is
     * focused on it BEFORE anything reads core or water, so a landing reads `core-<r>` / `water-<r>` (T256) instead of the
     * whole files — what a tap in that region of the map reads. A slice answers only what it covers (`focus.ts`), so a
     * wrong region costs bytes, never a different answer. Native ignores it (a phone holds no slices).
     */
    focus?: Region | null;
    /** How long a launch waits for the manifest before going on with the held set (native). */
    manifestTimeoutMs?: number;
    /**
     * (T231) Leave the background update to the update service (`Booted.stage`, called by `@app/data` `createUpdateService`
     * when its policy allows: Wi-Fi for a large set): the launch starts no install of its own. Absent/false: the launch
     * installs a newer set in the background, as before.
     */
    deferUpdate?: boolean;
    /**
     * (T251) THE RELEASE GATE on a phone: a manifest whose `minAppVersion` is newer than this app is never installed — a
     * first run says "Update the app to get new regulations" (there is nothing older to keep); a later launch keeps the
     * held set. The web passes it too (T1465): its data can be ahead of its site, and a release for a newer app is not opened.
     */
    appVersion?: AppVersion | null;
    /**
     * (T722 F6) Mark a file or folder (its file:// uri) as not for the device's backup: iOS (`isExcludedFromBackup`, the
     * iOS half of `modules/bg-download`). Absent (Android, the web): nothing is marked.
     */
    noBackup?: ((uri: string) => Promise<void>) | null;
}
export interface Booted {
    manifest: Manifest;
    /** The installed set (native) or what the web holds (the manifest's tiles, nothing on disk). */
    held: Held;
    loader: ReleaseLoader;
    /** Paint, decoded — null on a web start that did not wait for it (`paintFirst: false`; `loader.paint()` has it). */
    paint: Paint | null;
    /**
     * (T1446) The tiles' key map (`tile-keys`), read and checked while the set opens, so the map never draws keyed tiles
     * without it: null when the release ships none (the tiles' ids are its handles). A file that does not decode fails
     * the open, as a release that cannot be paired does.
     */
    tileKeys: TileKeysMap | null;
    source: WaterSource;
    /** Where the map reads a release-relative path from: a local file on native, the release root on the web. */
    locate(path: string): string;
    /** Native: the background update, resolving to the set installed for the NEXT launch (null: nothing to do). */
    update: Promise<Held | null>;
    /** Native: the new set would not open, so this launch went back to the one it replaced (null: it did not). */
    rolledBack: RolledBack | null;
    /**
     * (T585 F12) Native: THIS BOOT IS THE FIRST TO OPEN THIS SET, which replaced the set `from` — a set staged earlier
     * (this session, or one that ended before it was applied) is APPLIED by the boot that opens it: a cold start, or
     * (T1330) the launch after the app's restart for an update. Null: the set opened is the one last opened (nothing was applied), a first install,
     * or a rollback. The app tells the update service and the reader the same way whichever boot it was
     * (`bootSaid`): a cold start that moved the phone to a newer release no longer does it without a word. Null on the web
     * (it holds no set between visits; the restart that applied a release is known by the set its resume note kept, T1330).
     */
    applied: {
        from: string | null;
    } | null;
    /**
     * (T231) Fetch what a newer manifest needs BESIDE the set in use, verified, and never under it: on a phone the whole
     * set is installed and the pointer swapped (`install`; the set in use stays on disk and open until the next boot, which
     * opens the new one and prunes the old); on the web the changed files this session has opened are fetched into the
     * release cache (immutable urls), so the boot that applies it reads them from there. Resolves when the next boot can
     * use it, as an outcome (`StageOutcome`: staged, already waiting, already in use, refused, or a format this app does not
     * read) — never a bare "nothing", which the update service would take for ready (T555).
     */
    stage(m: Manifest, onProgress?: (p: Progress) => void, o?: StageOptions): Promise<StageOutcome>;
    /**
     * (T1310) Native: hand the files of the stage in flight to the system's downloader again under another mobile-data rule
     * (the reader opted in while it waited for Wi-Fi). Present only on a phone with the system's downloader (its presence
     * is that answer, `ReleaseSpec.system`); a no-op with nothing in flight.
     */
    remeter?(metered: boolean): Promise<void>;
    /** (T231) The manifest this launch read from the server (the web's is `manifest`), or null (offline): the update
     *  service's first check (`seedRelease`), so a launch asks for the manifest once. */
    latest: Manifest | null;
}
/** (T912) How an update is downloaded on a phone. */
export interface StageOptions {
    /**
     * May the system's downloader use mobile data for it (the update service's own rule: a small update, or the reader's
     * "Always"); false: its jobs wait for Wi-Fi, also after the app is closed. Absent: true (it was allowed to start).
     */
    metered?: boolean;
}
/**
 * (T912) EVERY FILE AN INSTALL DOWNLOADS, FOR THE SYSTEM'S DOWNLOADER — one list for the first install (`held` null: every
 * file) and an update (what changed beside `held`): the data files (first: they are small and the install reads them
 * first) and the big files. Queued before the install starts, so an app closed a second later still downloads all of it;
 * the next open claims what finished. (T298 queued the first install's big files only, and an update downloaded its data
 * files in the app and queued each big file only when the install reached it.)
 */
export declare function queueItems(m: Manifest, held: Held | null, base: string): BgItem[];
/**
 * Which set was refused, which one is used instead, and why (the error the new set opened with). `retry`: the failure
 * proved nothing wrong with the set (IO, the opener), so it stays the pointer's and the next launch tries it again;
 * false: a verified defect, refused for good.
 */
export interface RolledBack {
    refused: string | null;
    using: string | null;
    reason: string;
    retry: boolean;
}
export declare class BootError extends Error {
    readonly firstRunOffline: boolean;
    constructor(message: string, firstRunOffline?: boolean);
}
/** (T251) The manifest asks for a newer app than this one, and nothing is held to open: `needsApp` is the version it asks
 *  for (T1175: the boot screen offers Update only for a store build that reaches it). */
export declare class AppTooOldError extends BootError {
    readonly needsApp: string;
    constructor(needsApp: string);
}
/** (T722 F9) A release download that will not fit on the phone: its message is the reader's words (`spaceLine`). */
export declare class SpaceError extends BootError {
}
/**
 * (T845) The manifest names a release this app cannot read (`readsRelease`) and nothing this app reads is held: the
 * start stops. Its message is the developer's (which format, which file: the log); the screen says
 * `INSTALL_WORDS.unreadable` (useReleaseBoot's `said`), not "the map data could not be loaded".
 */
export declare class UnreadableError extends BootError {
}
/**
 * (T722 F9) WILL THE DOWNLOAD FIT? Before a release download (the first install, an update), on both platforms: what
 * installing `m` beside `held` holds at its peak (`roomBytes`: the downloads, T919 c the folder an assets pack unpacks
 * into, T1590 an older app's data files copied once, a tiles patch beside its rebuild, a chunk per claim) less what of
 * its big files is on disk
 * already (a `.part` or the finished file at its path, or on Android the bytes its system download holds), against the
 * phone's free bytes. Too little: a `SpaceError` naming both, before anything is queued or downloaded (shown by the boot
 * screen or as the update's error, reported by both). A phone that will not say its free space is reported, and the
 * download goes on (a full disk then fails the write).
 */
export declare function checkRoom(m: Manifest, held: Held | null, space: DeviceSpace | undefined, jobs?: readonly BgJob[]): Promise<void>;
/**
 * Is `e`, the error a held set `h` opened with, a VERIFIED defect of the set (refuse it for good) rather than a failure
 * of this launch (IO, the opener: try it again next launch)? The checkers' own errors are (a sha, a format or handles
 * mismatch, a decode failure of verified bytes); any other error is proven only when the set's bytes on disk no longer
 * are the ones installed (a file gone, or not its sha) or its manifest no longer reads. A read that fails proves nothing.
 */
export declare function provenDefect(e: unknown, fs: ReleaseFs, h: Held): Promise<boolean>;
export declare function bootRelease(o: BootOptions): Promise<Booted>;
/**
 * (T555 item 1, T585 F12, T1330) WHAT A FINISHED BOOT MEANS FOR THE UPDATE SERVICE AND THE READER — one rule for every
 * launch. An update is applied by restarting the app (`apps/mobile` `restartForUpdate`), which keeps the set in use in
 * its resume note (`before`, `@app/ui` `resume.ts`); a launch with no note was not asked to apply anything.
 *   applied       a set that replaced another was opened for the first time: the service is told (`applied`) and the
 *                 reader is ("Updated to …"). Native: the boot's own word (`Booted.applied`), whichever launch it was.
 *                 The web holds no set between visits: it counts when the set it opens is not the one its note kept.
 *   not-applied   the launch went back to the set it had (`rolledBack`), after a restart for an update or not: the
 *                 service names the refused release and (T1330 review) offers it to no restart again this session — a
 *                 set kept to be tried again would otherwise be "ready" at once, and every return restart onto it.
 *   nothing       an ordinary start; a restart onto the set already in use — never "Updated to".
 */
export type BootSaid = {
    kind: "applied";
    release: string;
    from: string | null;
} | {
    kind: "not-applied";
    refused: string;
    reason: string;
} | {
    kind: "nothing";
};
export declare function bootSaid(i: {
    booted: Pick<Booted, "manifest" | "held" | "rolledBack" | "applied">;
    /** the set in use when the restart for an update was asked (its resume note's); null: none */
    before: Held | null;
}): BootSaid;
/**
 * The map's three files from the release when the manifest names them, else the development endpoints (`ENDPOINTS.tiles`)
 * — until the human-run tile rebuild writes a tile version folder (P18), the release names no tiles and no mask.
 * N2: and the map ASSETS folder (glyphs + sprites) when the manifest names one, so labels come from the release — the
 * installed `file://` folder on a phone — and not from a CDN. Absent, the environment's own data host (`dev.assets`) — never a CDN.
 * (T404) `dev.assets` is REQUIRED: the caller passes its environment's folder (`ENDPOINTS.tiles.assets`), so the map can
 * never fall back to some other environment's host.
 */
export declare function releaseTiles(b: Pick<Booted, "manifest" | "locate"> & Partial<Pick<Booted, "tileKeys">>, dev: {
    atlas: string;
    basemap: string;
    outside: string;
    assets: string;
}): {
    atlas: string;
    basemap: string;
    outside: string;
    assets: string;
    keys: TileKeysMap | null;
};
