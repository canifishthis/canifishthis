/**
 * ALWAYS OFFLINE ON NATIVE (P11, MINIMAL-PACKAGING §5): install a release, update it, swap atomically. Platform-free over
 * an injected file system (install.native.ts adapts expo-file-system), so a test can crash it anywhere.
 *
 *   layout     release/data/<sha256>                the data files, raw (sha-verified), KEPT ONCE BY CONTENT (T1590): every
 *                                                   set that holds those bytes names the one file (`Held.shared`)
 *              release/tiles/<tile version>/…       the tiles, mask and map assets (only when the version moves)
 *              release/<data_release>/manifest-<sha12>.json   the manifest a set was installed from (one per set)
 *              release/current                      THE POINTER: {release, files: {name: sha}, tiles, assets, basemap,
 *                                                   manifest, shared}
 *              (an older app's set, 0.12.0 and before, has no `shared`: its data files are in release/<data_release>/)
 *   install    every manifest file → release/data/<sha256>, each written to `.part`, verified, then renamed; a file
 *              already there with the right sha is kept (resume at file granularity).
 *   update     diff (manifest.ts) against the held pointer: changed files are downloaded; unchanged ones are ALREADY in the
 *              store (nothing copied, T1590) — or, held by an older app's set, copied from its folder once (never
 *              re-downloaded); everything verified; then the pointer is replaced by ONE rename. A crash or a failed sha
 *              before that rename leaves the old pointer — the old set — in force. A release whose data is unchanged (a
 *              tile-only release) is an update too: its tiles, mask, basemap or assets moved.
 *   prune      after the new set has opened and paired, everything of the old set no held set names is deleted (never
 *              before): its store files that neither the new set nor a record on disk (`release/current`,
 *              `release/previous`) names, its release folder (or its own manifest), and its tile version folder, mask,
 *              basemap, assets.
 */
import { type Held, type Manifest } from "../manifest";
import { type RawFetch } from "./assets";
import { type Look } from "./tally";
import type { Rebuild } from "./patch";
export interface ReleaseFs {
    exists(path: string): Promise<boolean>;
    read(path: string): Promise<Uint8Array>;
    write(path: string, bytes: Uint8Array): Promise<void>;
    /** Move `from` onto `to`, replacing it (the one atomic step). */
    rename(from: string, to: string): Promise<void>;
    remove(path: string): Promise<void>;
    /** (T1590) The names in a folder (none when it is absent), for the store's sweep (`sweepStore`). Without it, no sweep. */
    list?(path: string): Promise<string[]>;
}
/** Fetch the RAW bytes of a release file and verify them (fetchVerified), or throw. */
export type Download = (url: string, expect: {
    bytes: number;
    sha256: string;
}) => Promise<Uint8Array>;
/**
 * Stream a file too big to hold (the tiles: 531 MB, the basemap 918 MB) straight to `path`: written to `${path}.part`
 * (resumed when one is there), verified off disk chunk by chunk (`Sha256`), then renamed onto `path`. Throws, leaving
 * the `.part` for the next attempt, when the bytes are not the manifest's. `install.native.ts` is the phone's.
 */
export type DownloadTo = (url: string, path: string, expect: {
    bytes: number;
    sha256: string;
}, onBytes?: (n: number) => void, onHashed?: (n: number) => void) => Promise<void>;
/** What `rangedDownload` needs of a file system: a `.part` it can grow, and read back a bounded chunk at a time. */
export interface PartFs {
    /** Bytes already in `path` (0 when it is absent). */
    size(path: string): Promise<number>;
    append(path: string, bytes: Uint8Array): Promise<void>;
    /** Feed the whole file to `each`, a bounded chunk at a time (never the whole file in memory). */
    chunks(path: string, each: (bytes: Uint8Array) => void): Promise<void>;
    /**
     * (T272) `length` bytes of `path` from `offset` (fewer at its end). With it, `partDownload` hashes the `.part` WHILE it
     * downloads; without it, the whole file is hashed once it is down.
     */
    readAt?(path: string, offset: number, length: number): Promise<Uint8Array>;
    /**
     * (T298) The sha256 (hex) of a whole file, computed natively (Android: ~1 s for the 274 MB basemap). With it, a
     * `.part` is not followed while it downloads (the system's download manager writes it elsewhere) and is hashed once whole.
     */
    hash?(path: string): Promise<string>;
    rename(from: string, to: string): Promise<void>;
    remove(path: string): Promise<void>;
}
/**
 * Fill `part` up to `total` bytes, resuming after the `have` it already holds (bytes it already holds are kept), calling
 * `onBytes` with the length so far. A transport: `rangedFill` (JS fetch, by ranges) or the phone's native downloader.
 */
export type PartFill = (url: string, part: string, have: number, total: number, onBytes?: (n: number) => void, onRewrite?: () => void) => Promise<void>;
export declare function partDownload(fs: PartFs, fill: PartFill): DownloadTo;
/**
 * The JS transport: HTTP Range requests of `chunk` bytes appended to the `.part`. A server that answers a range with
 * anything but 206 is refused: a 200 is the whole file, which a phone must not take into memory. NOT the Android one
 * (T262): each body passes through expo's fetch as a Java-heap buffer that outlives its use until a JS GC, and a
 * 500 MB first install filled the 192 MB heap — Android downloads natively (`install.native.ts`).
 */
export declare function rangedFill(fs: PartFs, fetchImpl?: typeof fetch, chunk?: number): PartFill;
/** The resumable download by JS Range requests (tests, and any platform without a native downloader). */
export declare function rangedDownload(fs: PartFs, fetchImpl?: typeof fetch, chunk?: number): DownloadTo;
/**
 * (T272) THE SECOND STAGE of a first install, after the last byte is down: `verify` the big files' sha256 (`done`/`of` in
 * bytes hashed), `assets` the map's glyphs and sprites (files), `open` the set (steps: manifest, paint, core).
 */
export interface SetupProgress {
    step: "verify" | "assets" | "open";
    done: number;
    of: number;
}
/**
 * `done`/`total` count files; `bytes`/`of` count what is fetched (copies from the held set cost nothing): (T738) the bytes
 * had of EVERY file being downloaded, the big files' too before their turn (`tally.ts`), never above `of` and never back
 * within one install. `setup`: set once everything is downloaded and what is left is setting it up on the device (T272).
 */
export interface Progress {
    done: number;
    total: number;
    file: string;
    bytes: number;
    of: number;
    setup?: SetupProgress;
    /** (T738 with T760) the bytes had as they are now: `bytes` is held up for the bar, this is not, so it goes back when a
     *  stuck file is queued again from zero (T760). What the "not moving" line watches (`useDownloadStill`): a re-download
     *  catching up moves this while the bar's figure holds. Absent: `bytes` is the same thing. */
    had?: number;
}
export declare const POINTER = "release/current";
/**
 * (T738) What the device holds of each big file right now (`Look`: the finished file, its `.part`, its system download),
 * one per `files` entry, in order. The phone's is `install.native.ts`; without one a big file counts from its turn.
 */
export type LookBytes = (files: readonly {
    url: string;
    path: string;
    bytes: number;
}[]) => Promise<Look[]>;
export declare function heldFrom(fs: ReleaseFs): Promise<Held | null>;
/** (T1590) The shared store: each data file once, named by its sha256 (whatever release or name holds it). */
export declare const STORE = "release/data";
export declare const storePath: (sha256: string) => string;
/** The set an update replaced, kept until the new one has opened and paired (written just before the swap). */
export declare const PREVIOUS = "release/previous";
/** A set that would not open and was rolled back: not installed again until the manifest names another. */
export declare const REFUSED = "release/refused";
/** The pointer a set installed from `m` is held by. */
export declare function pointerFor(m: Manifest, manifest?: string): Held;
/** Are two pointers the same set: the same data files, tiles, basemap and map assets (where the manifest is kept aside)? */
export declare function sameSet(a: Held, b: Held): boolean;
/** Read a pointer-shaped record (the pointer, `release/previous`, `release/refused`), or null when there is none. */
export declare function readHeld(fs: ReleaseFs, path: string): Promise<Held | null>;
/** Write a pointer-shaped record whole (to `.part`, then one rename). */
export declare function writeHeld(fs: ReleaseFs, path: string, h: Held): Promise<void>;
/** (T298) One of the big files a set needs: streamed to disk, never held (`DownloadTo`). `url` is release-relative.
 *  (T919 c) `assets`: the map assets' pack, unpacked into their folder once it is down. */
export interface BigFile {
    file: "tiles" | "mask" | "basemap" | "synopsis" | "assets";
    url: string;
    path: string;
    e: {
        bytes: number;
        sha256: string;
    };
    /** (T1447) the tiles as a patch over the held archive: `tiles.patches` names one from the
     *  held tile version. Downloaded in place of the archive and rebuilt beside the old one
     *  (`patch.ts`); any failure downloads the archive itself. */
    patch?: {
        from: string;
        url: string;
        path: string;
        e: {
            bytes: number;
            sha256: string;
        };
    };
}
/**
 * The big files `m` needs beside `held` (all of them when `held` is null): the tiles and their mask, the basemap and
 * (owner 2026-10-29) THE RULE BOOK, which is part of the first download so it opens offline from the start — kept where
 * the book opens it (`synopsisPath`) and fetched again only when a release names other bytes. (T919 c) And THE MAP
 * ASSETS' PACK when the manifest names one and the assets id moves (a first install: always): one file in place of ~780
 * requests. When only the tiles move, the held folder's files are copied instead (`installAssets`), as before.
 */
export declare function bigFiles(m: Manifest, held: Held | null): BigFile[];
/** (T1590) Where a data file is installed: the shared store, by its sha256. */
export declare const dataPath: (e: {
    sha256: string;
}) => string;
/**
 * (T912) The data files installing `m` beside `held` downloads (all of them when `held` is null): the ones whose bytes
 * moved; the rest are copied from the held set. `url` is release-relative, `path` where `install` puts it.
 */
export declare function dataFiles(m: Manifest, held: Held | null): {
    name: string;
    url: string;
    path: string;
    e: {
        bytes: number;
        sha256: string;
    };
}[];
/** (T298) What installing `m` beside `held` downloads, in bytes (copies from the held set cost nothing). */
export declare function installBytes(m: Manifest, held: Held | null): number;
/**
 * (T1590) How much of a big file a claim out of the system's download folder holds twice at once: Android's claim moves a
 * file across file systems a chunk at a time from its end (`BgDownloadModule.kt` `moveTailFirst`), so the source shrinks as
 * the copy grows. The same figure as the module's CHUNK.
 */
export declare const CLAIM_CHUNK: number;
/**
 * (T919 c, T1590) THE ROOM installing `m` beside `held` takes on disk at its peak (`checkRoom`), every byte it holds beside
 * the held set until the swap:
 *   - what it downloads (`installBytes`): the changed data files and the big files;
 *   - (T1590) an older app's set (no `shared`): its unchanged data files COPIED once into the store (the held copies stay
 *     until the new set has opened);
 *   - (T1590) a tiles patch: the patch and the archive rebuilt from it are on disk together (`installBytes` counts the
 *     archive only);
 *   - (T1590) each big file's claim out of the system's download folder: one chunk held twice (`CLAIM_CHUNK`);
 *   - (T919 c) when the map assets come in their pack, the folder it is unpacked into (`pack.unpacked`: the pack itself is
 *     kept until THE SWAP, so both are on disk at once). A pack that names no unpacked size is reported and counted as none.
 */
export declare function roomBytes(m: Manifest, held: Held | null): number;
/**
 * (T919 c) A PACK LEFT OVER by an install killed between THE SWAP and its remove: the held set's map assets are in their
 * folder (the pointer names them only once they are), so the pack beside it, or a `.part` of it, is never read again.
 * Removed at the boot that opens the set (`bootRelease`); a failed remove is the caller's to report.
 */
export declare function dropSpentPack(fs: ReleaseFs, h: Held, m: Manifest): Promise<void>;
/**
 * Download what `m` needs beside `held` (everything when `held` is null) and swap the pointer. `toDisk` streams the
 * tiles and their mask (a test or the web may leave it out: they are then fetched whole through `dl`). `beforeSwap`
 * runs once everything is verified, just before THE SWAP (boot records the set being replaced there, so a launch killed
 * right after the swap still knows what to prune). `raw` fetches the map assets (`assets.ts`: held to the manifest's
 * `files_sha256`, then each file to its sha); a manifest that names assets needs it.
 */
export declare function install(m: Manifest, fs: ReleaseFs, dl: Download, base: string, held?: Held | null, onProgress?: (p: Progress) => void, toDisk?: DownloadTo, beforeSwap?: () => Promise<void>, raw?: RawFetch, look?: LookBytes, rebuild?: Rebuild): Promise<Held>;
/**
 * (owner 2026-10-29) Where the installed rule book is: under the document directory, named by its content — the file
 * `synopsisPdf.native.ts` (T285) opens (`synopsis-<sha16>.pdf`), so the book opens offline from the first install.
 */
export declare const synopsisPath: (sha256: string) => string;
/**
 * After the new set has opened and paired: delete everything of the set it replaced that no held set names — (T1590) its
 * store files that neither `now` nor a record on disk (`release/current`, `release/previous`, read here, never trusted to
 * the caller) names; its release folder when no held set's release is that folder (else its own manifest, and, for an
 * older app's set, its data files one by one); and its tiles, mask, basemap and map assets with the tile version folder
 * they came in. `oldM`/`nowM` are the two sets' manifests (`oldM` null: unreadable — the tile version folder is still
 * found by its id). A record that cannot be read is reported and NO store file is deleted (what it names is not known).
 */
export declare function prune(fs: ReleaseFs, old: Held | null, oldM: Manifest | null, now: Held, nowM: Manifest): Promise<void>;
/**
 * (T1590) THE STORE'S SWEEP, at each boot before any stage starts (`bootRelease`): every entry of `release/data/` that no
 * record names is deleted — what a stage stopped part way and never resumed left (its verified files, a `.part`, a
 * `<sha>.dl` a kill left behind). A claim under way (`*.claim`, `*.claim.src`) is kept: the native claim resumes it. The records are `release/current`, `release/previous` and `release/refused`;
 * a stage in progress has none, and none can be in progress here (the boot starts its stage after this, and this runs in
 * the install queue). A record that cannot be read: reported, and NOTHING deleted (what it names is not known). An entry
 * name that is not one plain segment is refused and reported. Without `fs.list`: no sweep.
 */
export declare function sweepStore(fs: ReleaseFs): Promise<void>;
/** The manifest the held set was installed from (written by `install`), so a launch with no network can open it. */
export declare function heldManifest(fs: ReleaseFs, h: Held): Promise<Manifest>;
/** The on-disk path of a held file (`spec`: its entry in the held set's manifest): (T1590) the store for a `shared` set,
 *  else (an older app's set) its release folder. */
export declare function heldPath(h: Held, spec: {
    url: string;
    sha256: string;
}): string;
