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
 *            (T2091) NO SIGNAL, BUT A DOWNLOAD FINISHED with the app closed: its manifest was kept when the files were
 *            handed over (`release/coming`), so when every file is on the phone the set is installed from them and opened,
 *            as an update or a first install. A file that is missing or not its sha leaves the held set in force.
 *            (T1658) DAMAGE ON THE DEVICE never stops every launch. A pointer that will not read: the set this device
 *            opened last is used (`release/opened`), else the one an update replaced, else a first install, which keeps
 *            every file already in place. A held set with a verified defect and nothing to roll back to: the manifest's
 *            set is installed beside what is still sound of it, so only the damaged files are downloaded, and opened.
 */
import { LAUNCH_SLICE_MS, PaintError, releaseAllowed, reportFailure, spaceLine, StatusIndexError, UPDATE_WORDS, type AppVersion, type Paint,
         now as clockNow } from "@app/core";
import { VerifyError } from "../fetchVerified";
import { fetchResilient, NetError, type Net } from "../net";
import { compatible, loadManifest, ManifestError, parseManifestText, readsRelease, type Held, type Manifest, type StageOutcome } from "../manifest";
import { sha256Hex } from "../sha256";
import { tilesPaired, TILE_KEYS_FILE, type TileKeysMap } from "../tileKeys";
import type { WaterSource } from "../index";
import type { SourceOptions } from "./source";
import { allHere, bigFiles, dataFiles, dropComing, dropSpentPack, hasComing, heldFrom, heldManifest, heldManifestPath, heldPath, install, installBytes, keepComing, pointerFor, POINTER as POINTER_PATH, PREVIOUS, prune, readComing, readHeld, REFUSED, roomBytes, sameSet, soundPart, sweepMaps, sweepStore,
         synopsisPath, writeHeld, type Download, type DownloadTo, type LookBytes, type Progress, type ReleaseFs } from "./install";
import { assetsDir, rawFetch } from "./assets";
import type { Rebuild } from "./patch";
import type { Background, BackgroundNative, BgItem, BgJob } from "./bgDownload";
import type { RiverFeed } from "../feed/rivers";
import { withLiveSalmon, type SalmonFeedSource } from "../feed/salmon";
import { releaseLoader, ReleaseError, type DbName, type Opener, type ReleaseLoader,
         type ReleaseSource } from "./loader";
import { makeReleaseSource } from "./source";
import type { Region } from "../pack.generated";

/** (T1109) The download screen's two buttons: start what stopped over, and use mobile data for what waits for Wi-Fi (this time only). */
export interface DownloadControls { tryNow(online: boolean): Promise<void>; useMobileData(): Promise<void> }

/** What `@app/data/release/platform` exports (structurally; a test passes fakes). */
export interface ReleasePlatform {
  releaseOpener(at: { wasmBase: string; installed: (name: DbName) => { dir: string; file: string } | null; net?: Net | null }): Opener;
  releaseCache(name?: string): Promise<{ readonly kind: string; get(url: string): Promise<Uint8Array | null>;
                                         put(url: string, bytes: Uint8Array): Promise<void>;
                                         has?(url: string): Promise<boolean>;
                                         keepOnly?(urls: readonly string[]): Promise<void> }>;
  releaseSource(m: Manifest, at: { base: string; cache: Awaited<ReturnType<ReleasePlatform["releaseCache"]>>;
                                   held: Held | null; fetch?: typeof fetch; net?: Net | null }): ReleaseSource;
  device(fetchImpl?: typeof fetch, bg?: BackgroundNative | null): {
    fs: ReleaseFs;
    download: (url: string, expect: { bytes: number; sha256: string }) => Promise<Uint8Array>;
    toDisk: (url: string, path: string, expect: { bytes: number; sha256: string },
             onBytes?: (n: number) => void) => Promise<void>;
    dirUri(path: string): string;
    fileUri(path: string): string;
    background?: { queue(items: BgItem[], metered: boolean, fresh?: boolean): Promise<void>; forget?(): Promise<void>;
                   state?: Background["state"]; tryNow?: Background["tryNow"] };
    /** (T2091) `download` and `toDisk` from what the system's downloader finished, and nothing else */
    finished?: { download: Download; toDisk: DownloadTo };
    /** (T738) what the device holds of each big file now: the bar counts them from the first moment (`tally.ts`) */
    look?: LookBytes;
    space?: DeviceSpace;
    /** (T1447) rebuild an update's tiles from the held archive and a patch (`patch.ts`) */
    rebuild?: Rebuild;
  } | null;
}

/** (T722 F9) The phone's free bytes (NaN: it would not say) and the bytes a file under the install root holds (0: none). */
export interface DeviceSpace { free(): Promise<number>; size(path: string): Promise<number> }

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
  /** (T2165) the river lists the gauge feed gave this device, laid over the release's */
  rivers?: Pick<RiverFeed, "lists">;
  fetch?: typeof fetch;
  /** (T254) the app's bad-connection kit: the web source's fetches take their turn, survive cuts, say how far they got */
  net?: Net | null;
  /** `release`: (T746) with "apply", the id of the release being put in use (its line is picked by it, core `applyLine`) */
  onStage?: (s: BootStage, release?: string | null) => void;
  onProgress?: (p: Progress) => void;
  /** (T1109) what the reader can do about the install before the map; null once it is over */
  onControls?: (c: DownloadControls | null) => void;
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
  /** (T1980) Web: the page itself shows a water's rules, built into it, until the app takes over: no kept, maybe older, ones go over them. */
  rulesOnPage?: boolean;
  /** (T1980) Web: `KEPT_AFTER_MS`, or a test's own. */
  keptAfterMs?: number;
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
  applied: { from: string | null } | null;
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
  /**
   * (T2119) The server names the release in use: a newer one whose files were on their way was taken back. Its kept manifest and its downloads
   * go, or the next start with no signal would put it in use. Called at each check with that answer; nothing while a stage is on.
   */
  takenBack?(): Promise<void>;
  /** (T231) The manifest this launch read from the server (the web's is `manifest`), or null (offline): the update
   *  service's first check (`seedRelease`), so a launch asks for the manifest once. */
  latest: Manifest | null;
  /**
   * (T1980) Web: THE RULES THIS BROWSER KEPT were opened, because the server did not say in time which are the newest: `at` = when it last did
   * (ms), `fresh` = its answer, still asked for (rejected: it failed, and was reported). Null: the newest ones are open. A phone's is null: it
   * always opens the set it holds.
   */
  kept: { readonly at: number; readonly fresh: Promise<Manifest> } | null;
  /** (T1980) Web: the next start waits for the server's answer, however slow, and opens nothing kept (the kept set's files are gone from it). */
  forgetKept?(): Promise<void>;
}

/** (T1980) How long the website waits for the server to say which rules are the newest, before it opens the ones it kept. */
export const KEPT_AFTER_MS = 5000;
/** What the map starts with. (T2008) `age-closed`: the paint waits for it (`loader.paint`). */
const START_FILES = ["paint", TILE_KEYS_FILE, "age-closed"] as const;
/** The kept manifest's name beside the kept files (nothing is served there). */
const keptAt = (base: string) => `${base}kept-manifest.json`;
type WebCache = Awaited<ReturnType<ReleasePlatform["releaseCache"]>>;
const keepManifest = (cache: WebCache, base: string, m: Manifest): Promise<void> =>
  cache.put(keptAt(base), new TextEncoder().encode(JSON.stringify({ at: clockNow(), manifest: m })));
/** The release this browser opened last, when this app reads it and what the map starts with is still in the browser; else null. */
async function keptRelease(cache: WebCache, base: string, reads: (m: Manifest) => boolean): Promise<{ m: Manifest; at: number } | null> {
  const raw = await cache.get(keptAt(base));
  if (!raw) return null;
  const k = JSON.parse(new TextDecoder().decode(raw)) as { at: number; manifest: unknown } | null;
  if (!k) return null;   // `forgetKept`
  const m = parseManifestText(JSON.stringify(k.manifest));
  if (!reads(m)) return null;
  for (const name of START_FILES) {
    const spec = m.files[name];
    if (spec && !await cache.has?.(`${base}${spec.url}`)) return null;
  }
  return { m, at: k.at };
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
export function queueItems(m: Manifest, held: Held | null, base: string): BgItem[] {
  return [
    ...dataFiles(m, held).map((f) => ({ url: `${base}${f.url}`, file: "data", bytes: f.e.bytes, path: f.path, whole: true })),
    // (T1447) the tiles' patch in place of the archive when one rebuilds it from the held tiles
    ...bigFiles(m, held).map((b) => { const q = b.patch ?? b; return { url: `${base}${q.url}`, file: b.file, bytes: q.e.bytes, path: q.path,
      ...(b.patch ? { instead: `${base}${b.url}` } : {}) }; }),
  ];
}

/**
 * Which set was refused, which one is used instead, and why (the error the new set opened with). `retry`: the failure
 * proved nothing wrong with the set (IO, the opener), so it stays the pointer's and the next launch tries it again;
 * false: a verified defect, refused for good.
 */
export interface RolledBack { refused: string | null; using: string | null; reason: string; retry: boolean }

export class BootError extends Error {
  constructor(message: string, readonly firstRunOffline = false) { super(message); }
}

/** (T251) The manifest asks for a newer app than this one, and nothing is held to open: `needsApp` is the version it asks
 *  for (T1175: the boot screen offers Update only for a store build that reaches it). */
export class AppTooOldError extends BootError {
  constructor(readonly needsApp: string) { super(UPDATE_WORDS.row.appTooOld); }
}

/** (T722 F9) A release download that will not fit on the phone: its message is the reader's words (`spaceLine`). */
export class SpaceError extends BootError {}

/**
 * (T845) The manifest names a release this app cannot read (`readsRelease`) and nothing this app reads is held: the
 * start stops. Its message is the developer's (which format, which file: the log); the screen says
 * `INSTALL_WORDS.unreadable` (useReleaseBoot's `said`), not "the map data could not be loaded".
 */
export class UnreadableError extends BootError {}

/**
 * (T722 F9) WILL THE DOWNLOAD FIT? Before a release download (the first install, an update), on both platforms: what
 * installing `m` beside `held` holds at its peak (`roomBytes`: the downloads, T919 c the folder an assets pack unpacks
 * into, T1590 an older app's data files copied once, a tiles patch beside its rebuild, a chunk per claim) less what of
 * its big files is on disk
 * already (a `.part` or the finished file at its path, or on Android the bytes its system download holds) and the data
 * files an update stopped part way finished (T1763: the start's sweep keeps them, so they are not asked for twice), against the
 * phone's free bytes. Too little: a `SpaceError` naming both, before anything is queued or downloaded (shown by the boot
 * screen or as the update's error, reported by both). A phone that will not say its free space is reported, and the
 * download goes on (a full disk then fails the write).
 */
export async function checkRoom(m: Manifest, held: Held | null, space: DeviceSpace | undefined,
                                jobs: readonly BgJob[] = []): Promise<void> {
  if (!space) return;
  let have = 0;
  for (const b of bigFiles(m, held)) {
    const job = jobs.find((j) => j.url.endsWith(`/${b.url}`));
    const on = Math.max(await space.size(b.path), await space.size(`${b.path}.part`), job?.bytes ?? 0);
    have += Math.min(b.e.bytes, Math.max(0, on));
  }
  // an older app's set (no `shared`) also has its unchanged files copied into the store: all of the release's files count
  for (const [path, bytes] of new Map(dataFiles(m, held?.shared ? held : null).map((d) => [d.path, d.e.bytes])))
    if (await space.size(path) === bytes) have += bytes;
  const need = roomBytes(m, held) - have;     // (T919 c) with the folder a pack unpacks into
  const free = await space.free();
  if (typeof free !== "number" || !Number.isFinite(free) || free < 0) {
    reportFailure(new Error(`[space] the phone did not say its free space (${String(free)}); ${need} bytes needed`));
    return;
  }
  console.info(`[space] ${need} bytes needed (downloads, copies and claims at the peak), ${free} free`);
  if (free < need) throw new SpaceError(spaceLine(need, free));
}

/** (T722 F9) The system downloader's jobs (Android, iOS), for what of a big file it holds already; none without one. */
const jobsOf = async (bg: BackgroundNative | null | undefined): Promise<BgJob[]> => (bg ? bg.jobs() : []);

/**
 * (T722 F6) THE RELEASE OUT OF THE DEVICE'S BACKUP (iOS `isExcludedFromBackup`, a flag per item, so it is set again after
 * each install and at each boot: a folder made again loses it). `release/` holds every set, tile folder and pointer; the
 * rule book sits beside it at the document root (`synopsisPath`). Saved spots and their photos (`spots/`), the settings
 * (`settings/`) and the run-timing cache (`feeds/`) are outside both and stay in the backup. A failure is reported and
 * the boot goes on.
 */
async function outOfBackup(noBackup: BootOptions["noBackup"], dev: NonNullable<ReturnType<ReleasePlatform["device"]>>,
                           m: Manifest): Promise<void> {
  if (!noBackup) return;
  const book = m.synopsis?.sha256 ? synopsisPath(m.synopsis.sha256) : null;
  const uris = [dev.dirUri("release"), ...(book && await dev.fs.exists(book) ? [dev.fileUri(book)] : [])];
  for (const uri of uris) await noBackup(uri).catch((e: unknown) => { reportFailure(e); });
}

/** (T585 F12) The set the last successful boot opened: a boot that opens another one is the boot that APPLIED it. */
const OPENED = "release/opened";

/** (T254) The manifest through `fetchResilient` (timeouts, retries, waiting out an offline spell); an HTTP refusal stays a
 *  `ManifestError`. */
async function resilientManifest(url: string, f: typeof fetch, net: Net): Promise<Manifest> {
  const body = await fetchResilient(url, { fetchImpl: f, wireBytes: 8000, isOnline: net.online, waitOnline: net.waitOnline })
    .catch((e: unknown) => {
      if (e instanceof NetError && e.kind === "http") throw new ManifestError(`manifest: HTTP ${e.status} for ${url}`);
      throw e;
    });
  return parseManifestText(new TextDecoder().decode(body));
}

function timeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((ok, fail) => {
    const t = setTimeout(() => fail(new Error(`manifest: no answer in ${ms} ms`)), ms);
    p.then((v) => { clearTimeout(t); ok(v); }, (e: unknown) => { clearTimeout(t); fail(e); });
  });
}

/**
 * Is `e`, the error a held set `h` opened with, a VERIFIED defect of the set (refuse it for good) rather than a failure
 * of this launch (IO, the opener: try it again next launch)? The checkers' own errors are (a sha, a format or handles
 * mismatch, a decode failure of verified bytes); any other error is proven only when the set's bytes on disk no longer
 * are the ones installed (a file gone, or not its sha) or its manifest no longer reads. A read that fails proves nothing.
 */
export async function provenDefect(e: unknown, fs: ReleaseFs, h: Held): Promise<boolean> {
  if (e instanceof VerifyError || e instanceof ManifestError || e instanceof ReleaseError || e instanceof PaintError
      || e instanceof StatusIndexError) return true;
  try {
    if (!(await fs.exists(heldManifestPath(h)))) return true;
    const m = await heldManifest(fs, h).catch((err: unknown) => {
      if (err instanceof SyntaxError || err instanceof ManifestError) throw new VerifyError("manifest unreadable");
      throw err;
    });
    for (const [name, sha] of Object.entries(h.files)) {
      const spec = m.files[name];
      if (!spec) return true;
      const path = heldPath(h, spec);
      if (!(await fs.exists(path))) return true;
      if (sha256Hex(await fs.read(path)) !== sha) return true;
    }
    return false;
  } catch (err) {
    return err instanceof VerifyError;
  }
}

export async function bootRelease(o: BootOptions): Promise<Booted> {
  const f = o.fetch ?? fetch;
  const gate = (m: Manifest) => (o.appVersion ? releaseAllowed(m.minAppVersion, o.appVersion) : { ok: true as const });
  const refuseIfTooOld = (m: Manifest) => { const g = gate(m); if (!g.ok) throw new AppTooOldError(g.need); };
  const dev = o.platform.device(f, o.background ?? null);
  o.onStage?.("manifest");

  if (!dev) {
    // THE WEB: online by definition; the manifest is required, and only paint is fetched before the map
    // (T254) on a bad line the manifest is a resilient download: a stalled request is cut and tried again, and while
    // the device is offline the boot waits for it to come back rather than failing
    const asked = o.net ? resilientManifest(o.manifestUrl, f, o.net) : loadManifest(o.manifestUrl, undefined, f);
    const opening = o.platform.releaseCache();
    // (T1980, Dawson 2026-12-25 on q-words-118 "Yes, and say how old they are") no answer after a few seconds, or a failed one: the rules this
    // browser kept, when it has them. A water's own page has its rules on screen already (`rulesOnPage`), and waits
    const reads = (x: Manifest) => gate(x).ok && readsRelease(x, "web").ok;
    let kept: Awaited<ReturnType<typeof keptRelease>> = null;
    if (!o.rulesOnPage) {
      let clock: ReturnType<typeof setTimeout> | undefined;
      const answered = await Promise.race([asked.then(() => true, () => false),
                                           new Promise<boolean>((ok) => { clock = setTimeout(() => ok(false), o.keptAfterMs ?? KEPT_AFTER_MS); })]);
      clearTimeout(clock);
      if (!answered) kept = await opening.then((c) => keptRelease(c, o.releaseBase, reads)).catch((e: unknown) => { reportFailure(e); return null; });
      if (kept) asked.catch(reportFailure);
    }
    const m = kept ? kept.m : await asked;
    const cache = await opening;
    // (T1465) the data can be ahead of the site (a data release lands before the site deploy): a release that asks for
    // a newer app than this page is never opened, and the page says so (the same words as a phone's)
    refuseIfTooOld(m);
    const readable = readsRelease(m, "web");
    if (!readable.ok) throw new UnreadableError(readable.reason);
    const loader = withLiveSalmon(
      releaseLoader(m, o.platform.releaseSource(m, { base: o.releaseBase, cache, held: null, fetch: f, net: o.net ?? null }),
                    o.platform.releaseOpener({ wasmBase: o.wasmBase, installed: () => null, net: o.net ?? null }), { rivers: o.rivers }), o.salmonFeed);
    // (T304) the start's region, before the first read of core / water (none happens before this returns)
    if (o.focus) loader.focus(o.focus);
    // (T256) a Regulations-first start draws its page before paint: the map asks for it when it is shown
    let paint: Paint | null = null;
    const keys = loader.tileKeys();               // (T1446) a few kB, fetched beside paint; the map needs it to draw
    keys.catch(() => {});
    if (o.paintFirst !== false) {
      o.onStage?.("paint");
      paint = await loader.paint();
    }
    const tileKeys = await keys;
    // (T1706) the release opened: the files of the ones before it go (each release is its own urls, up to 65 MB, and none was
    // ever deleted). Not waited for. A tab still open on an older release downloads again what it needs
    // (T1980) and its manifest is kept, with the day the server gave it (again when its late answer is the same release)
    if (!kept) void keepManifest(cache, o.releaseBase, m).catch(reportFailure);
    else void asked.then((x) => (sameSet(pointerFor(x), pointerFor(m)) ? keepManifest(cache, o.releaseBase, x) : undefined)).catch(() => {});
    void cache.keepOnly?.([keptAt(o.releaseBase), ...Object.values(m.files).flatMap((x) => (x ? [`${o.releaseBase}${x.url}`] : []))]).catch(reportFailure);
    // (T1692) the whole set, as the install names one: with its files left out, the release in use read as a new one
    const held = pointerFor(m);
    const stage = async (next: Manifest, onProgress?: (p: Progress) => void): Promise<StageOutcome> => {
      if (sameSet(pointerFor(next), pointerFor(m))) return { kind: "in-use" };
      const r = readsRelease(next, "web");
      if (!r.ok) return { kind: "unreadable", reason: r.reason };
      // the files this session has opened that the new release changed: warmed in the release cache, verified
      // (T1980) and what every start needs, changed or not (it is asked by the new release's own address): the restart may open it from here
      const names = [...new Set([...loader.opened().filter((n) => next.files[n]?.sha256 !== m.files[n]?.sha256), ...START_FILES])].filter((n) => next.files[n]);
      const ahead = releaseLoader(next, o.platform.releaseSource(next, { base: o.releaseBase, cache, held: null, fetch: f, net: o.net ?? null }),
                                  o.platform.releaseOpener({ wasmBase: o.wasmBase, installed: () => null, net: o.net ?? null }));
      const of = names.reduce((n, k) => n + next.files[k]!.bytes, 0);
      let done = 0, bytes = 0;
      for (const n of names) {
        await ahead.prefetch(n);
        bytes += next.files[n]!.bytes;
        onProgress?.({ done: ++done, total: names.length, file: n, bytes, of });
      }
      // (T1980) kept from now on: on a slow line the restart that applies it opens it, never the older one again
      await keepManifest(cache, o.releaseBase, next).catch(reportFailure);
      return { kind: "staged", held: pointerFor(next) };
    };
    return { manifest: m, held, loader, paint, tileKeys, source: makeReleaseSource(loader, { feed: o.feed }),
             locate: (path) => `${o.releaseBase}${path}`, update: Promise.resolve(null), rolledBack: null, applied: null,
             stage, latest: kept ? null : m, kept: kept && { at: kept.at, fresh: asked },
             forgetKept: () => cache.put(keptAt(o.releaseBase), new TextEncoder().encode("null")) };
  }

  // THE PHONE: the held set first; the network only to install it once and to look for a newer one
  let held = await heldFrom(dev.fs).catch(async (e: unknown): Promise<Held | null> => {
    // (T1658) THE POINTER WILL NOT READ (a write cut short by a dead battery): the set opened last is whole on disk (one is
    // pruned only after another opened), and so is one an update replaced; the pointer is written again to name it
    reportFailure(e);
    for (const path of [OPENED, PREVIOUS]) {
      const h = await readHeld(dev.fs, path).catch((err: unknown) => { reportFailure(err); return null; });
      if (h) { await writeHeld(dev.fs, POINTER_PATH, h); return h; }
    }
    return null;
  });
  /**
   * (T912) THE ONE WAY A PHONE'S INSTALL STARTS ITS DOWNLOADS — the first install, an older app's set installed over, an
   * update: every file it downloads (`queueItems`) handed to the system's downloader first. (T1310) A queue that fails
   * fails the install with its words (shown and reported by the caller): the install never goes on in the app, whose
   * downloads stop when the app is minimized or closed.
   */
  const handOver = async (m: Manifest, from: Held | null, metered: boolean) => {
    // (T1109) read before `keepComing` writes it
    const fresh = !!dev.background && !(await hasComing(dev.fs).catch((e: unknown) => { reportFailure(e); return true; }));
    // (T2091) before the first file is asked for; not kept, only a start with no signal cannot use the download
    if (dev.background) await keepComing(dev.fs, m).catch((e: unknown) => { reportFailure(e); });
    try { await dev.background?.queue(queueItems(m, from, o.releaseBase), metered, fresh); }
    catch (e) {
      console.warn(`[download] queue failed: ${e instanceof Error ? e.message : String(e)}`);
      throw new Error(`the system's downloader would not take the download: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  /** (T1109) An install the reader waits for: `work`, with the screen's buttons for as long as it runs. */
  const withControls = async (m: Manifest, from: Held | null, work: () => Promise<Held>): Promise<Held> => {
    const bg = dev.background;
    if (bg?.tryNow) o.onControls?.({ tryNow: (online) => bg.tryNow!(online), useMobileData: async () => { await handOver(m, from, true); await bg.tryNow!(true); } });
    try { return await work(); } finally { o.onControls?.(null); }
  };
  /** (T272) A first run's last install progress, and its second stage's open steps (none on a later launch). */
  let last: Progress | null = null;
  let openStep: (done: number) => void = () => {};
  // no manifest is normal offline (the held set opens), but WHY is kept: a first run says it, a later one logs it
  let unread = null as string | null;
  const latest = await timeout(loadManifest(o.manifestUrl, undefined, f), o.manifestTimeoutMs ?? 5000)
    .catch((e: unknown) => { unread = e instanceof Error ? e.message : String(e); return null; });
  if (unread) console.warn(`[boot] the manifest could not be read: ${unread}`);
  /** (T403) Can this app read the set `h` holds? (a manifest that will not read is openSet's to refuse) */
  const heldReads = async (h: Held) => {
    const hm = await heldManifest(dev.fs, h).catch(() => null);
    return hm ? readsRelease(hm, "phone") : { ok: true as const };
  };
  /** Install `m` beside `old` before the map opens: the room, the reader's mobile-data choice, the hand-over, the install. */
  const installOver = async (m: Manifest, old: Held, beforeSwap?: () => Promise<void>): Promise<Held> => {
    await checkRoom(m, old, dev.space, await jobsOf(o.background));
    let metered = true;
    if (o.mobileData && await o.mobileData.decide(installBytes(m, old)) === "wifi") {
      o.onStage?.("wifi");
      metered = await o.mobileData.untilAllowed() === "now";   // Wi-Fi came: the jobs keep to Wi-Fi, as the reader chose
    }
    await handOver(m, old, metered);
    o.onStage?.("install");
    return withControls(m, old, () => install(m, dev.fs, dev.download, o.releaseBase, old, (p) => o.onProgress?.(p), dev.toDisk, beforeSwap,
                                              rawFetch(f), dev.look, dev.rebuild, dev.background?.state));
  };
  /**
   * (T2091) THE DOWNLOAD THAT FINISHED WITH THE APP CLOSED, installed beside `old` from the phone alone; null: none, or it is
   * not whole here (the next start with a signal goes on with it). Only for a start that could not read the manifest.
   */
  const finishComing = async (old: Held | null): Promise<Held | null> => {
    const here = dev.finished, look = dev.look;
    if (latest || !here || !look) return null;
    try {
      const m = await readComing(dev.fs);
      if (!m || !gate(m).ok || !readsRelease(m, "phone").ok) return null;
      const set = pointerFor(m), bad = await readHeld(dev.fs, REFUSED);
      if ((old && sameSet(set, old)) || (bad && sameSet(set, bad)) || !await allHere(m, old, o.releaseBase, look)) return null;
      await checkRoom(m, old, dev.space, await jobsOf(o.background));
      console.info(`[boot] ${m.data_release}: every file is on this device; installing it with no signal`);
      o.onStage?.(old ? "apply" : "install", m.data_release);
      // the assets' list, when only the tiles moved: the held folder's own (the install holds it to the manifest's digest)
      const mine = old ? (await heldManifest(dev.fs, old)).tiles.assets ?? null : null;
      const raw = async (url: string) => {
        if (mine && url.endsWith("/assets.json")) return dev.fs.read(`${assetsDir(mine)}assets.json`);
        throw new Error(`${url}: not on this device, and there is no signal`);
      };
      return await install(m, dev.fs, here.download, o.releaseBase, old, (p) => { if (old) return; last = p; o.onProgress?.(p); },
                           here.toDisk, old ? () => writeHeld(dev.fs, PREVIOUS, old) : undefined, raw, look, dev.rebuild);
    } catch (e) {
      if (!old && e instanceof SpaceError) throw e;   // a first start says it itself
      reportFailure(e);
      return null;
    }
  };
  let stale = held ? await heldReads(held) : null;
  if (!latest) {
    // beside a set that has opened only: one not opened yet still has the set it replaced to go back to
    const opened = held && stale?.ok ? await readHeld(dev.fs, OPENED).catch((e: unknown) => { reportFailure(e); return null; }) : null;
    if (!held || !stale?.ok || (opened && sameSet(opened, held))) {
      const done = await finishComing(held);
      if (done) { held = done; stale = { ok: true }; }
    }
  }
  if (held && stale && !stale.ok) {
    // (T403) THE HELD SET IS AN OLDER APP'S: installed over before anything opens it (it is kept until the new one has
    // opened, then pruned, as an update's); without a manifest this app reads, the start fails and says why
    console.warn(`[boot] ${stale.reason}: the manifest's set is installed before the map opens`);
    if (!latest) throw new BootError(`${stale.reason}, and the manifest could not be read (${unread ?? "no answer"})`, true);
    refuseIfTooOld(latest);
    const fresh = readsRelease(latest, "phone");
    if (!fresh.ok) throw new UnreadableError(`${stale.reason}; and the manifest's ${fresh.reason}`);
    const old = held;
    held = await installOver(latest, old, () => writeHeld(dev.fs, PREVIOUS, old));
  }
  if (!held) {
    if (!latest) throw new BootError(`first run: the manifest could not be read (${unread ?? "no answer"})`, true);
    refuseIfTooOld(latest);
    const fresh = readsRelease(latest, "phone");
    if (!fresh.ok) throw new UnreadableError(fresh.reason);
    // (T722 F9) before anything is queued or downloaded: a download that will not fit says so
    await checkRoom(latest, null, dev.space, await jobsOf(o.background));
    // (T298, T912) every file handed to the system's downloader BEFORE anything downloads, so closing the app a moment
    // later still fetches all of them (the data files too, T912: one path with an update's); on mobile data the reader's
    // setting decides first (ask / go / wait for Wi-Fi)
    const queue = (metered: boolean) => handOver(latest, null, metered);
    let metered = true;
    const choice = o.mobileData ? await o.mobileData.decide(installBytes(latest, null)) : "go";
    // (T1603) after the reader's answer (a download now, or on Wi-Fi): the leave to notify is about its progress
    if (dev.background) await o.beforeBackground?.().catch(() => {});
    console.info(`[download] mobile data: ${choice} (${installBytes(latest, null)} bytes)`);
    if (choice === "wifi" && o.mobileData) {
      metered = false;
      await queue(false);                      // they start on Wi-Fi by themselves, the app open or not
      o.onStage?.("wifi");
      if (await o.mobileData.untilAllowed() === "now") metered = true;
    }
    await queue(metered);
    o.onStage?.("install");
    const t0 = clockNow();
    let downAt = 0;
    held = await withControls(latest, null, () => install(latest, dev.fs, dev.download, o.releaseBase, null, (p) => {
      if (!downAt && p.of > 0 && p.bytes >= p.of) { downAt = clockNow(); console.info(`[setup] downloaded in ${downAt - t0} ms`); }
      last = p;
      o.onProgress?.(p);
    }, dev.toDisk, undefined, rawFetch(f), dev.look, dev.rebuild, dev.background?.state));
    console.info(`[setup] installed ${clockNow() - (downAt || t0)} ms after the last byte`);
    // (T272) THE SECOND STAGE goes on through opening the set: the manifest, paint, core (the steps below)
  }
  const p = last as Progress | null;      // set by a first install's callback above
  if (p) openStep = (done) => o.onProgress?.({ ...p, setup: { step: "open", done, of: 3 } });
  /** Open a held set: its manifest, paint decoded against its handles, core opened and checked, its tiles paired. */
  const cache = await o.platform.releaseCache();
  // (T585 F12) the set this device opened last — read BEFORE opening, so (T746) a start that applies a set downloaded
  // earlier says so while it opens ("apply"); unreadable, it is reported and the boot goes on (worst case a later launch
  // says "Updated to" again)
  const openedBefore = await readHeld(dev.fs, OPENED).catch((e: unknown) => { reportFailure(e); return null; });
  const firstOpen = (h: Held) => openedBefore !== null && !sameSet(openedBefore, h);
  const openSet = async (h: Held) => {
    const t0 = clockNow();
    openStep(0);
    const m = await heldManifest(dev.fs, h);
    const r = readsRelease(m, "phone");
    if (!r.ok) throw new ReleaseError(r.reason);              // (T403) never opened: its readers would throw later
    openStep(1);
    const t = m.tiles.current;
    if (t && !(t.id && compatible(m.tiles.compatible, t.id)))
      throw new ReleaseError(`release ${m.data_release}: tiles ${t.id ?? "(no id)"} are not in ${m.tiles.compatible}`);
    const unpaired = t?.id ? tilesPaired(m, t.id) : null;      // (T1446) keyed tiles: by its own tile-keys, exactly
    if (unpaired) throw new ReleaseError(unpaired);
    const loader = releaseLoader(m,
      o.platform.releaseSource(m, { base: o.releaseBase, cache, held: h, fetch: f, net: o.net ?? null }),
      o.platform.releaseOpener({
        wasmBase: o.wasmBase,
        installed: (name) => {
          const spec = m.files[name];
          if (!spec) return null;
          // (T1590) the store for a set this app installed, the release folder for an older app's
          const path = heldPath(h, spec), cut = path.lastIndexOf("/");
          return { dir: dev.dirUri(path.slice(0, cut)), file: path.slice(cut + 1) };
        },
      }), { rivers: o.rivers });
    if (firstOpen(h)) o.onStage?.("apply", h.release ?? null); else o.onStage?.("paint");
    // (T741) a launch decodes paint in long slices: the boot screen is all there is (T1330: every open is a launch)
    const paint = await loader.paint({ sliceMs: LAUNCH_SLICE_MS });
    openStep(2);
    const tPaint = clockNow();
    await loader.db("core");                      // opened in place on a phone: the first file any question needs
    const keys = await loader.tileKeys();         // (T1446) the tiles' key map: a few kB, checked against the handles
    openStep(3);
    console.info(`[setup] opened ${h.release}: manifest + paint ${tPaint - t0} ms, core ${clockNow() - tPaint} ms`);
    return { m, loader, paint, keys };
  };

  let set: Awaited<ReturnType<typeof openSet>>;
  let rolledBack: RolledBack | null = null;
  /** A set rolled back for this launch only (not proven defective): kept, and tried again at the next launch. */
  let retrying: { h: Held; m: Manifest | null } | null = null;
  // (T994 finding 22) a helper pointer that cannot be read is reported and treated as absent: the main pointer is fine
  let previous = await readHeld(dev.fs, PREVIOUS).catch((e: unknown) => { reportFailure(e); return null; });
  try {
    set = await openSet(held);
  } catch (e) {
    // ROLLBACK: the set this one replaced is still on disk (nothing is pruned before success); open it instead
    // (T403) never back to a set this app cannot read (an older app's, just installed over): the failure stands
    const bad = held, badM = await heldManifest(dev.fs, bad).catch(() => null);
    const defect = await provenDefect(e, dev.fs, bad);
    if (!previous || sameSet(previous, bad) || !(await heldReads(previous)).ok) {
      // (T1658) NOTHING TO GO BACK TO and the set is damaged on disk: the manifest's set is installed beside its sound part
      // (only what is damaged or new is downloaded) and opened. With no manifest this app may open, the failure stands: the
      // next launch with a network repairs it
      if (!defect || !latest || !gate(latest).ok || !readsRelease(latest, "phone").ok) throw e;
      reportFailure(e);
      console.warn(`[boot] ${bad.release}: damaged on the device (${e instanceof Error ? e.message : String(e)}); installing the manifest's set over it`);
      const other = !sameSet(pointerFor(latest), bad);
      held = await installOver(latest, await soundPart(dev.fs, bad, badM), other ? () => writeHeld(dev.fs, PREVIOUS, bad) : undefined);
      if (other) previous = bad;       // another set than the damaged one: that is pruned once the new one has opened
      set = await openSet(held);
    } else {
      reportFailure(e);   // (T368) shown (`rolledBackLine`) and reported
      if (defect) {
        await writeHeld(dev.fs, REFUSED, bad);
        await writeHeld(dev.fs, POINTER_PATH, previous);
      }
      held = previous;
      set = await openSet(held);
      rolledBack = { refused: bad.release ?? null, using: held.release ?? null,
                     reason: e instanceof Error ? e.message : String(e), retry: !defect };
      if (defect) {
        await prune(dev.fs, bad, badM, held, set.m);
        await dev.fs.remove(PREVIOUS);
      } else {
        retrying = { h: bad, m: badM };
      }
    }
  }

  // the set this one replaced is deleted only now: the new one has opened, decoded its paint and paired (T1330: a
  // launch, so nothing on screen still draws the old one)
  if (!rolledBack && previous) {
    if (!sameSet(previous, held))
      await prune(dev.fs, previous, await heldManifest(dev.fs, previous).catch(() => null), held, set.m);
    await dev.fs.remove(PREVIOUS);
  }

  // (T1590) what a stage stopped part way left in the store, that no record and not the newest release names: deleted before any stage starts (a
  // record that cannot be read deletes nothing, said); a failure is reported and the boot goes on
  await sweepStore(dev.fs, latest).catch((e: unknown) => { reportFailure(e); });
  // (T1697) and the map files of an update a newer release overtook
  await sweepMaps(dev.fs, latest).catch((e: unknown) => { reportFailure(e); });

  const now = held;
  // (T2091) the kept manifest goes once its set is in use, or the server names another; one that will not read goes too
  const coming = await readComing(dev.fs).then((m) => m && pointerFor(m), (e: unknown) => { reportFailure(e); return "unreadable" as const; });
  if (coming && (coming === "unreadable" || sameSet(coming, now) || (latest && !sameSet(coming, pointerFor(latest)))))
    await dropComing(dev.fs).catch((e: unknown) => { reportFailure(e); });
  // (T919 c) a pack an install killed after its swap left behind: spent, removed (a failure is reported, the boot goes on)
  await dropSpentPack(dev.fs, now, set.m).catch((e: unknown) => { reportFailure(e); });
  // (T722 F6) at every boot, so a set an older app installed is covered too (a first install's is this call)
  await outOfBackup(o.noBackup, dev, set.m);
  // (T585 F12) is this the boot that APPLIES the set (the first to open it)? The record (read above) is this device's own
  // small file; unwritable, it is reported and the boot goes on
  const applied = openedBefore && !sameSet(openedBefore, now) ? { from: openedBefore.release ?? null } : null;
  if (!openedBefore || applied) await writeHeld(dev.fs, OPENED, now).catch((e: unknown) => { reportFailure(e); });
  const refused = await readHeld(dev.fs, REFUSED).catch((e: unknown) => { reportFailure(e); return null; });
  /** (T231) The set installed for the next boot by this session (one at a time: a newer one waits for that boot). */
  let staged: Held | null = null;
  let staging: Promise<Held> | null = null;
  // an update whenever ANY part of the set moved — data files, tiles, mask, basemap, assets — unless it was refused, or
  // is the set this launch rolled back from and will retry (already installed, still the pointer's)
  /** (T1310) the manifest the stage in flight downloads, once its files are handed over (`remeter` hands them over
   *  again), or null */
  let stagingOf: Manifest | null = null;
  /** (T1310) an opt-in that came before the stage's own hand-over: that hand-over uses it */
  let remetered: boolean | null = null;
  const stage = async (next: Manifest, onProgress: (p: Progress) => void = () => {}, so: StageOptions = {}): Promise<StageOutcome> => {
    if (staging) return { kind: "staged", held: await staging };
    const target = pointerFor(next);
    if (sameSet(target, now)) return { kind: "in-use" };
    if (refused && sameSet(target, refused)) return { kind: "refused", release: refused.release ?? null };
    // already installed: the set being retried (the pointer names it), or one this session staged (one at a time)
    if (staged || (retrying && sameSet(target, retrying.h))) return { kind: "waiting" };
    // (T403) a set this app cannot read is never installed: a named state (the app is to be updated), not a failure
    const r = readsRelease(next, "phone");
    if (!r.ok) return { kind: "unreadable", reason: r.reason };
    staging = (async () => {
      // a newer set replaces the one being retried: what of it the held set does not name goes first
      if (retrying) { await prune(dev.fs, retrying.h, retrying.m, now, set.m); retrying = null; }
      await checkRoom(next, now, dev.space, await jobsOf(o.background));
      // (T912) everything it downloads handed to the system's downloader first: closing the app no longer stops it
      let rule = remetered ?? so.metered ?? true;
      await handOver(next, now, rule);
      // (T1310 review) an opt-in that came WHILE that hand-over ran (`stagingOf` not yet set, so `remeter` only noted it):
      // handed over again under it, never left on Wi-Fi-only jobs while the reader was told it downloads
      while (remetered !== null && remetered !== rule) { rule = remetered; await handOver(next, now, rule); }
      stagingOf = next;
      const h = await install(next, dev.fs, dev.download, o.releaseBase, now, onProgress, dev.toDisk,
                              () => writeHeld(dev.fs, PREVIOUS, now), rawFetch(f), dev.look, dev.rebuild);
      // (T722 F6) after each install: what it made (a new tile folder, the new rule book) is marked with the rest
      await outOfBackup(o.noBackup, dev, next);
      staged = h;
      return h;
    })();
    const over = () => { staging = null; stagingOf = null; remetered = null; };
    staging.then(over, over);
    return { kind: "staged", held: await staging };
  };
  /**
   * (T1310) The reader opted in to mobile data (Download now, or Always) while the stage in flight waits on Wi-Fi-only
   * jobs: its files are handed to the system again under the new rule (`queue` keeps a job that serves it, queues the
   * rest again; `fill` / `fetch` switch a kept Wi-Fi-only job that still waits, T756). Nothing in flight: nothing to do.
   */
  const remeter = async (metered: boolean) => {
    if (stagingOf) await handOver(stagingOf, now, metered);
    else if (staging) remetered = metered;           // its own hand-over has not run yet: it takes this rule
  };
  const takenBack = async () => {
    if (staging) return;
    // one that will not read goes too; the downloads go whether or not a manifest is there (the boot drops it by itself once the server
    // answered it, and a removal that failed is tried again here)
    await dropComing(dev.fs);
    await dev.background?.forget?.();
  };
  /** the launch's own update: the set installed for the next launch; an unreadable release is its failure, as before */
  const heldOf = (r: StageOutcome): Held | null => {
    if (r.kind === "unreadable") throw new ReleaseError(r.reason);
    return r.kind === "staged" ? r.held : null;
  };
  const update = latest && !o.deferUpdate && gate(latest).ok ? stage(latest).then(heldOf) : Promise.resolve(null);
  update.catch(() => {});        // a failed update leaves the held set in force (install never swapped)

  const loader = withLiveSalmon(set.loader, o.salmonFeed);
  return { manifest: set.m, held: now, loader, paint: set.paint, tileKeys: set.keys,
           source: makeReleaseSource(loader, { feed: o.feed }),
           locate: (path) => dev.fileUri(`release/${path}`), update, rolledBack, applied, stage, kept: null,
           ...(dev.background ? { remeter, takenBack } : {}), latest };
}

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
export type BootSaid =
  | { kind: "applied"; release: string; from: string | null }
  | { kind: "not-applied"; refused: string; reason: string }
  | { kind: "nothing" };
export function bootSaid(i: { booted: Pick<Booted, "manifest" | "held" | "rolledBack" | "applied">;
                              /** the set in use when the restart for an update was asked (its resume note's); null: none */
                              before: Held | null }): BootSaid {
  const b = i.booted;
  if (b.rolledBack) return { kind: "not-applied", refused: b.rolledBack.refused ?? "unknown", reason: b.rolledBack.reason };
  if (b.applied) return { kind: "applied", release: b.manifest.data_release, from: b.applied.from };
  // the web's restart: the set it opens is not the one it held (the install's own `sameSet`)
  if (i.before !== null && !sameSet(i.before, b.held))
    return { kind: "applied", release: b.manifest.data_release, from: i.before.release ?? null };
  return { kind: "nothing" };
}

/** (T1446) Keyed tiles whose map was not read: no feature resolves to a section, no section's state reaches a feature. */
const UNREAD_KEYS: TileKeysMap = { id: "unread", handle: () => null, key: () => null };

/**
 * The map's three files from the release when the manifest names them, else the development endpoints (`ENDPOINTS.tiles`)
 * — until the human-run tile rebuild writes a tile version folder (P18), the release names no tiles and no mask.
 * N2: and the map ASSETS folder (glyphs + sprites) when the manifest names one, so labels come from the release — the
 * installed `file://` folder on a phone — and not from a CDN. Absent, the environment's own data host (`dev.assets`) — never a CDN.
 * (T404) `dev.assets` is REQUIRED: the caller passes its environment's folder (`ENDPOINTS.tiles.assets`), so the map can
 * never fall back to some other environment's host.
 */
export function releaseTiles(b: Pick<Booted, "manifest" | "locate"> & Partial<Pick<Booted, "tileKeys">>,
                             dev: { atlas: string; basemap: string; outside: string; assets: string }):
    { atlas: string; basemap: string; outside: string; assets: string; keys: TileKeysMap | null } {
  const t = b.manifest.tiles;
  const assets = t.assets ? b.locate(t.assets.url).replace(/\/?$/, "/") : null;
  return {
    // (T1446) the key map of KEYED tiles (the release ships `tile-keys`), handed with the atlas it belongs to. Null: the
    // tiles' ids are the release's handles. Keyed tiles with no map read resolve NOTHING (never a key read as a handle).
    keys: b.manifest.files[TILE_KEYS_FILE] ? (b.tileKeys ?? UNREAD_KEYS) : null,
    atlas: t.current ? b.locate(t.current.url) : dev.atlas,
    basemap: b.manifest.basemap ? b.locate(b.manifest.basemap.url) : dev.basemap,
    outside: t.mask ? b.locate(t.mask.url) : dev.outside,
    // the glyphs and sprites: the installed folder on a phone, the release url on the web (the style's CDN otherwise)
    assets: assets ?? dev.assets,
  };
}
