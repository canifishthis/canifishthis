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
import { diff, parseManifestText, withoutSlices, type Held, type Manifest } from "../manifest";
// Hermes has no TextDecoder (regs/blob.ts); TextEncoder it has
import { utf8 } from "../regs/blob";
import { Sha256, sha256Hex, sha256HexAsync } from "../sha256";
import { VerifyError } from "../fetchVerified";
import { assetsDir, installAssets, unpackAssets, type RawFetch } from "./assets";
import { now as clockNow, reportFailure, reportOnce, type DownloadPart } from "@app/core";
import { waitOf, type FileState } from "./bgDownload";
import { downloadTally, lookHad, type Look } from "./tally";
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
export type Download = (url: string, expect: { bytes: number; sha256: string }) => Promise<Uint8Array>;
/**
 * Stream a file too big to hold (the tiles: 531 MB, the basemap 918 MB) straight to `path`: written to `${path}.part`
 * (resumed when one is there), verified off disk chunk by chunk (`Sha256`), then renamed onto `path`. Throws, leaving
 * the `.part` for the next attempt, when the bytes are not the manifest's. `install.native.ts` is the phone's.
 */
export type DownloadTo = (url: string, path: string, expect: { bytes: number; sha256: string },
                          onBytes?: (n: number) => void, onHashed?: (n: number) => void) => Promise<void>;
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
export type PartFill = (url: string, part: string, have: number, total: number,
                        onBytes?: (n: number) => void, onRewrite?: () => void) => Promise<void>;

/** (T272) How much of a growing `.part` the follower reads and hashes at a time. */
const FOLLOW_CHUNK = 1 << 20;
const nextTick = () => new Promise<void>((r) => setTimeout(r, 0));

/**
 * THE RESUMABLE DOWNLOAD (MINIMAL-PACKAGING §5): `fill` grows `${path}.part`. The `.part` IS the resume state — a crash
 * or a dropped connection leaves it, and the next attempt asks for the bytes after its length — so nothing else has to
 * be saved. When it is whole it is hashed off disk (`Sha256`, chunk by chunk) and renamed onto `path`; bytes that are not
 * the manifest's drop the `.part`.
 */
/**
 * (T272) The sha256 of a whole file off disk. With `readAt`, a megabyte at a time with a turn for the screen between
 * (its progress is drawn); without, `chunks` in one go.
 */
async function hashFile(fs: PartFs, path: string, onHashed?: (n: number) => void): Promise<string> {
  if (fs.hash) {
    const hex = await fs.hash(path);
    onHashed?.(await fs.size(path));
    return hex;
  }
  const h = new Sha256();
  if (!fs.readAt) {
    let n = 0;
    await fs.chunks(path, (b) => { h.update(b); n += b.length; onHashed?.(n); });
    return h.hex();
  }
  const size = await fs.size(path);
  for (let at = 0; at < size;) {
    const b = await fs.readAt(path, at, Math.min(FOLLOW_CHUNK, size - at));
    if (!b.length) break;
    h.update(b); at += b.length; onHashed?.(at);
    await nextTick();
  }
  return h.hex();
}

export function partDownload(fs: PartFs, fill: PartFill): DownloadTo {
  return async (url, path, e, onBytes, onHashed) => {
    const part = `${path}.part`;
    // already in place from a stage that failed after it (the file is named by its content): kept when it verifies
    if (await fs.size(path) === e.bytes) {
      // (T272) its bytes are down: the bar says so, and the re-check is the second stage's (~40 s for both map files)
      onBytes?.(e.bytes);
      if (await hashFile(fs, path, onHashed) === e.sha256) { onHashed?.(e.bytes); return; }
    }
    let have = await fs.size(part);
    if (have > e.bytes) { await fs.remove(part); have = 0; }
    // (T272) THE FOLLOWER: the `.part` is hashed while it downloads, a megabyte behind the writer, so the wait after the
    // last byte is what the hash has left, not the whole file (on the emulator 274 MB took 23 s to hash AFTER the
    // download). Only bytes on disk are hashed, in order; it is trusted only for ONE clean fill — the writer only ever
    // appended. A fill that rewrote the `.part` (a retry, a server that sent it whole) says so (`onRewrite`) and the file
    // is hashed again off disk, as before.
    // (T298) a native hash: nothing to follow (the system's downloader fills the file elsewhere), hashed once whole
    const readAt = fs.hash ? undefined : fs.readAt?.bind(fs);
    let rewritten = false, filling = true;
    const fh = new Sha256();
    let hashed = 0;
    const follow = async () => {
      if (!readAt) return;
      for (;;) {
        if (rewritten) return;
        const size = await fs.size(part);
        if (size < hashed) { rewritten = true; return; }
        if (size > hashed) {
          const b = await readAt(part, hashed, Math.min(FOLLOW_CHUNK, size - hashed));
          if (rewritten) return;
          fh.update(b); hashed += b.length; onHashed?.(hashed);
          await nextTick();                       // the download's progress and the screen get their turn
          continue;
        }
        if (!filling) return;
        await new Promise<void>((r) => setTimeout(r, 100));
      }
    };
    const following = follow().catch(() => { rewritten = true; });     // a read that failed: hashed off disk
    const t0 = clockNow();
    try {
      if (have < e.bytes) await fill(url, part, have, e.bytes, onBytes, () => { rewritten = true; });
    } finally {
      filling = false;
    }
    const tFill = clockNow();
    await following;
    const got = await fs.size(part);
    if (got !== e.bytes) {
      if (got > e.bytes) await fs.remove(part);
      throw new VerifyError(`${url}: ${got} bytes on disk, the manifest says ${e.bytes}`);
    }
    let sha = !rewritten && hashed === got ? fh.hex() : null;
    const tail = clockNow() - tFill;
    // not followed (no readAt, a rewrite), or a follower hash that does not match: the whole file, off disk, decides
    if (sha !== e.sha256) sha = await hashFile(fs, part, onHashed);
    console.info(`[download] ${url}: sha256 of ${got} bytes — ${clockNow() - tFill} ms after the download ` +
                 `(${hashed === got && !rewritten ? `followed, ${tail} ms to catch up` : "hashed off disk"}; fill ${tFill - t0} ms)`);
    if (sha !== e.sha256) {
      await fs.remove(part);
      throw new VerifyError(`${url}: sha256 ${sha.slice(0, 12)}…, the manifest says ${e.sha256.slice(0, 12)}…`);
    }
    await fs.rename(part, path);
  };
}

/**
 * The JS transport: HTTP Range requests of `chunk` bytes appended to the `.part`. A server that answers a range with
 * anything but 206 is refused: a 200 is the whole file, which a phone must not take into memory. NOT the Android one
 * (T262): each body passes through expo's fetch as a Java-heap buffer that outlives its use until a JS GC, and a
 * 500 MB first install filled the 192 MB heap — Android downloads natively (`install.native.ts`).
 */
export function rangedFill(fs: PartFs, fetchImpl: typeof fetch = fetch, chunk = 8 * 1024 * 1024): PartFill {
  return async (url, part, have, total, onBytes) => {
    while (have < total) {
      const end = Math.min(have + chunk, total) - 1;
      const res = await fetchImpl(url, { headers: { Range: `bytes=${have}-${end}` } });
      if (res.status !== 206) {
        await fs.remove(part);
        throw new VerifyError(`${url}: HTTP ${res.status} to a range request (a resumable download needs 206)`);
      }
      const b = new Uint8Array(await res.arrayBuffer());
      if (b.length !== end - have + 1) throw new VerifyError(`${url}: ${b.length} bytes for a ${end - have + 1}-byte range`);
      await fs.append(part, b);
      have += b.length;
      onBytes?.(have);
    }
  };
}

/** The resumable download by JS Range requests (tests, and any platform without a native downloader). */
export function rangedDownload(fs: PartFs, fetchImpl: typeof fetch = fetch, chunk = 8 * 1024 * 1024): DownloadTo {
  return partDownload(fs, rangedFill(fs, fetchImpl, chunk));
}

/**
 * (T272) THE SECOND STAGE of a first install, after the last byte is down: `verify` the big files' sha256 (`done`/`of` in
 * bytes hashed), `assets` the map's glyphs and sprites (files), `open` the set (steps: manifest, paint, core).
 */
export interface SetupProgress { step: "verify" | "assets" | "open"; done: number; of: number }

/**
 * `done`/`total` count files; `bytes`/`of` count what is fetched (copies from the held set cost nothing): (T738) the bytes
 * had of EVERY file being downloaded, the big files' too before their turn (`tally.ts`), never above `of` and never back
 * within one install. `setup`: set once everything is downloaded and what is left is setting it up on the device (T272).
 */
/** (T1109) One of the four parts of a download the reader is shown (core `DownloadPart`): the map's outline and icons count with the map. */
const PART_OF = { tiles: "tiles", mask: "tiles", assets: "tiles", basemap: "basemap", synopsis: "synopsis" } as const;

export interface Progress { done: number; total: number; file: string; bytes: number; of: number; setup?: SetupProgress;
  /** (T738 with T760) the bytes had as they are now: `bytes` is held up for the bar, this is not, so it goes back when a
   *  stuck file is queued again from zero (T760). What the "not moving" line watches (`useDownloadStill`): a re-download
   *  catching up moves this while the bar's figure holds. Absent: `bytes` is the same thing. */
  had?: number;
  /** (T1109) the same bytes by part, each with why it waits or that it began again (`had` is their sum) */
  parts?: DownloadPart[] }

export const POINTER = "release/current";

/**
 * (T738) What the device holds of each big file right now (`Look`: the finished file, its `.part`, its system download),
 * one per `files` entry, in order. The phone's is `install.native.ts`; without one a big file counts from its turn.
 */
export type LookBytes = (files: readonly { url: string; path: string; bytes: number }[]) => Promise<Look[]>;

/** (T738) How often the big files are looked at while the data files download (the system downloader's own poll). */
const LOOK_MS = 500;

/**
 * (T738) Look at the big files now and every LOOK_MS until stopped; `seen` gets each answer. A look that fails is
 * reported (once per run: the condition holds) and the next one tried; the figure then holds where it was. Stopping
 * waits for a look in flight, and nothing it finds after that is passed on.
 */
function lookAt(look: LookBytes | undefined, files: { url: string; path: string; bytes: number }[],
                seen: (ls: Look[]) => void): () => Promise<void> {
  if (!look || !files.length) return async () => {};
  let on = true, timer: ReturnType<typeof setTimeout> | null = null, inFlight: Promise<void> = Promise.resolve();
  const once = () => {
    timer = null;
    inFlight = look(files).then((ls) => {
      if (!on) return;
      if (ls.length !== files.length) throw new Error(`[download] a look answered ${ls.length} files for ${files.length}`);
      seen(ls);
    }).catch((e: unknown) => { reportOnce("install-look", e); })
      .then(() => { if (on) timer = setTimeout(once, LOOK_MS); });
  };
  once();
  return async () => {
    on = false;
    if (timer) clearTimeout(timer);
    await inFlight;
  };
}

/**
 * The set in force. (T1697) The swap's rename deletes `release/current` and then moves `release/current.part` onto it (a
 * phone's file system has no replace): killed between the two, the phone holds a whole set and no record of it, and with no
 * signal the app asked for a first download. So with no `current` the swap is FINISHED: the new record (`current.part`,
 * whole before `current` is ever deleted) is moved into place, or else the set before it (`release/previous`). A
 * `current.part` that does not read is a first install stopped while writing it: not a set.
 */
export async function heldFrom(fs: ReleaseFs): Promise<Held | null> {
  const held = await readHeld(fs, POINTER);
  if (held) return held;
  for (const path of [`${POINTER}.part`, PREVIOUS]) {
    let h: Held | null;
    try { h = await readHeld(fs, path); } catch (e) { reportFailure(e); continue; }
    if (!h) continue;
    console.warn(`[boot] no ${POINTER}: a swap was stopped; ${path} takes its place`);
    await fs.rename(path, POINTER);
    return h;
  }
  return null;
}

const dirOf = (release: string) => `release/${release}`;

/** (T1590) The shared store: each data file once, named by its sha256 (whatever release or name holds it). */
export const STORE = "release/data";
export const storePath = (sha256: string): string => `${STORE}/${sha256}`;
/** (T912) A data file taken from the system's downloader and not yet checked and installed at `path` (T2119: kept until it is). */
export const claimedPath = (path: string): string => `${path}.dl`;
/** (T1590) An older app's set (no `shared`): its data files are in its own release folder, under the url's last segment. */
const legacyPath = (release: string, url: string): string => `${dirOf(release)}/${url.split("/").pop()!.replace(/\.gz$/, "")}`;
/** The set an update replaced, kept until the new one has opened and paired (written just before the swap). */
export const PREVIOUS = "release/previous";
/** A set that would not open and was rolled back: not installed again until the manifest names another. */
export const REFUSED = "release/refused";
/**
 * (T2091) The manifest whose files were last handed to the system's downloader: they finish with the app closed, and a start
 * with no signal then knows what they are (`bootRelease`).
 */
const COMING = "release/coming";
export const keepComing = (fs: ReleaseFs, m: Manifest): Promise<void> => place(fs, COMING, new TextEncoder().encode(JSON.stringify(m)));
export const readComing = async (fs: ReleaseFs): Promise<Manifest | null> =>
  await fs.exists(COMING) ? parseManifestText(utf8(await fs.read(COMING))) : null;
/** (T1109) Does this phone's storage know of a download handed over? None: the first one, or the app's storage was cleared. */
export const hasComing = (fs: ReleaseFs): Promise<boolean> => fs.exists(COMING);
export const dropComing = (fs: ReleaseFs): Promise<void> => fs.remove(COMING);

/**
 * (T2091) Is every file installing `m` beside `held` needs on this phone: in place, whole beside its place, or a finished
 * download of the system's? By size only; the install holds each to its sha256.
 */
export async function allHere(m: Manifest, held: Held | null, base: string, look: LookBytes): Promise<boolean> {
  const big = bigFiles(m, held);
  // map assets that moved and come in no pack: some 780 files nothing downloads with the app closed
  if (m.tiles.assets && !big.some((b) => b.file === "assets") && (!held || diff(held, m).assets)) return false;
  const here = async (f: { url: string; path: string; e: { bytes: number } }, whole = false) => {
    const [l] = await look([{ url: `${base}${f.url}`, path: f.path, bytes: f.e.bytes }]);
    if (!l) throw new Error(`[download] a look answered nothing for ${f.url}`);
    const done = l.job?.status === "done" && l.job.present !== false;
    // (T2119) a data file taken from the system and not yet installed when the app ended: here
    if (whole && l.file !== f.e.bytes && !done) return ((await look([{ url: `${base}${f.url}`, path: claimedPath(f.path), bytes: f.e.bytes }]))[0]?.file ?? 0) > 0;
    // a data file's download may be its gzip body: its size says nothing
    return l.file === f.e.bytes || (whole ? done : l.part === f.e.bytes || (done && l.job!.bytes === f.e.bytes));
  };
  for (const f of dataFiles(m, held)) if (!await here(f, true)) return false;
  for (const b of big) if (!await here(b) && !(b.patch && await here(b.patch))) return false;
  return true;
}

/**
 * (T1590) WHAT A DELETE MAY TOUCH. Every path a prune or the sweep removes is built from a record or a manifest, so each is
 * held to its shape first and refused (reported) otherwise: a store name is a sha256 (64 hex), a release id or tile version
 * is one path segment, and the path, with its `..` resolved, stays under `release/` — or is the rule book at the root
 * (`synopsis-<sha16>.pdf`), or (the test channel's `../test/release/…` urls, T1590 step 1) under `test/release/`. Never
 * spots, photos, settings or feeds.
 */
const SHA256 = /^[0-9a-f]{64}$/;
const segment = (s: string | null | undefined): s is string =>
  !!s && !/[\\/]/.test(s) && s !== "." && s !== "..";
function resolved(p: string): string | null {
  if (p.startsWith("/") || p.includes("\\")) return null;
  const out: string[] = [];
  for (const part of p.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") { if (!out.length) return null; out.pop(); } else out.push(part);
  }
  return out.join("/");
}
const deletable = (p: string | null): boolean =>
  !!p && (p.startsWith("release/") || p.startsWith("test/release/") || /^synopsis-[0-9a-f]{16}\.pdf$/.test(p));
/** Remove `path` when it is one a prune may touch (`deletable`); else refused and reported, nothing removed. */
async function removeChecked(fs: ReleaseFs, path: string, what: string): Promise<void> {
  const r = resolved(path);
  if (r === null || !deletable(r)) {
    reportFailure(new Error(`[prune] refused to delete ${JSON.stringify(path)} (${what}): not a release path`));
    return;
  }
  await fs.remove(path);            // as written (the file system resolves it the same way)
}
/** A store file by a record's sha, only when it is one (else refused and reported). */
async function removeStored(fs: ReleaseFs, sha: string, what: string): Promise<void> {
  if (!SHA256.test(sha)) {
    reportFailure(new Error(`[prune] refused to delete the store entry ${JSON.stringify(sha)} (${what}): not a sha256`));
    return;
  }
  await fs.remove(storePath(sha));
}

async function place(fs: ReleaseFs, path: string, bytes: Uint8Array): Promise<void> {
  await fs.write(`${path}.part`, bytes);
  await fs.rename(`${path}.part`, path);
}

async function fetchInto(fs: ReleaseFs, dl: Download, url: string, path: string,
                         expect: { bytes: number; sha256: string }): Promise<void> {
  if (await fs.exists(path) && await sha256HexAsync(await fs.read(path)) === expect.sha256) return;     // resumed: already there
  await place(fs, path, await dl(url, expect));
  // (T2119) in place: only now may the system download it came from go
  if (await fs.exists(claimedPath(path))) await fs.remove(claimedPath(path));
}

/** Where a manifest is kept with its set: named by its own bytes, so two sets sharing a data folder keep two. */
const manifestPath = (m: Manifest, bytes: Uint8Array) => `${dirOf(m.data_release)}/manifest-${sha256Hex(bytes).slice(0, 12)}.json`;

/** The pointer a set installed from `m` is held by. */
export function pointerFor(m: Manifest, manifest?: string): Held {
  m = withoutSlices(m);
  return { release: m.data_release, tiles: m.tiles.current?.id ?? null, basemap: m.basemap?.id ?? null,
           assets: m.tiles.assets?.id ?? null, synopsis: m.synopsis?.sha256 ?? null,
           files: Object.fromEntries(Object.entries(m.files).map(([k, v]) => [k, v.sha256])),
           ...(manifest ? { manifest } : {}) };
}

/** Are two pointers the same set: the same data files, tiles, basemap and map assets (where the manifest is kept aside)? */
export function sameSet(a: Held, b: Held): boolean {
  const fa = Object.keys(a.files).sort(), fb = Object.keys(b.files).sort();
  return (a.release ?? null) === (b.release ?? null) && (a.tiles ?? null) === (b.tiles ?? null)
    && (a.basemap ?? null) === (b.basemap ?? null) && (a.assets ?? null) === (b.assets ?? null)
    && (a.synopsis ?? null) === (b.synopsis ?? null)
    && fa.length === fb.length && fa.every((k, i) => k === fb[i] && a.files[k] === b.files[k]);
}

/** Read a pointer-shaped record (the pointer, `release/previous`, `release/refused`), or null when there is none. */
export async function readHeld(fs: ReleaseFs, path: string): Promise<Held | null> {
  if (!(await fs.exists(path))) return null;
  const h: unknown = JSON.parse(utf8(await fs.read(path)));
  // (T994 finding 22) `sameSet` and `pointerFor` dereference `files`: a record without a files map is named here
  const f = (h as { files?: unknown } | null)?.files;
  if (!h || typeof h !== "object" || !f || typeof f !== "object" || Array.isArray(f)
      || !Object.values(f).every((v) => typeof v === "string"))
    throw new Error(`${path}: not a pointer (no files map of sha256s)`);
  return h as Held;
}

/** Write a pointer-shaped record whole (to `.part`, then one rename). */
export async function writeHeld(fs: ReleaseFs, path: string, h: Held): Promise<void> {
  await place(fs, path, new TextEncoder().encode(JSON.stringify(h)));
}

/** (T298) One of the big files a set needs: streamed to disk, never held (`DownloadTo`). `url` is release-relative.
 *  (T919 c) `assets`: the map assets' pack, unpacked into their folder once it is down. */
export interface BigFile { file: "tiles" | "mask" | "basemap" | "synopsis" | "assets"; url: string; path: string;
                           e: { bytes: number; sha256: string };
                           /** (T1447) the tiles as a patch over the held archive: `tiles.patches` names one from the
                            *  held tile version. Downloaded in place of the archive and rebuilt beside the old one
                            *  (`patch.ts`); any failure downloads the archive itself. */
                           patch?: { from: string; url: string; path: string; e: { bytes: number; sha256: string } } }

/**
 * The big files `m` needs beside `held` (all of them when `held` is null): the tiles and their mask, the basemap and
 * (owner 2026-10-29) THE RULE BOOK, which is part of the first download so it opens offline from the start — kept where
 * the book opens it (`synopsisPath`) and fetched again only when a release names other bytes. (T919 c) And THE MAP
 * ASSETS' PACK when the manifest names one and the assets id moves (a first install: always): one file in place of ~780
 * requests. When only the tiles move, the held folder's files are copied instead (`installAssets`), as before.
 */
export function bigFiles(m: Manifest, held: Held | null): BigFile[] {
  m = withoutSlices(m);
  const d = held ? diff(held, m) : { tiles: true, basemap: true, synopsis: true, assets: true };
  const big: BigFile[] = [];
  const t = m.tiles.current, mask = m.tiles.mask, bm = m.basemap, book = m.synopsis, pack = m.tiles.assets?.pack;
  if (d.tiles && t?.sha256 && t.bytes) {
    const p = held?.tiles ? m.tiles.patches?.find((x) => x.from === held.tiles && x.bytes > 0 && !!x.sha256) : undefined;
    big.push({ file: "tiles", url: t.url, path: `release/${t.url}`, e: { bytes: t.bytes, sha256: t.sha256 },
               ...(p ? { patch: { from: p.from, url: p.url, path: `release/${p.url}`, e: { bytes: p.bytes, sha256: p.sha256 } } } : {}) });
  }
  if (d.tiles && mask?.sha256 && mask.bytes)
    big.push({ file: "mask", url: mask.url, path: `release/${mask.url}`, e: { bytes: mask.bytes, sha256: mask.sha256 } });
  if (d.basemap && bm?.sha256 && bm.bytes)
    big.push({ file: "basemap", url: bm.url, path: `release/${bm.url}`, e: { bytes: bm.bytes, sha256: bm.sha256 } });
  if (d.synopsis && book?.sha256 && book.bytes)
    big.push({ file: "synopsis", url: book.url, path: synopsisPath(book.sha256), e: { bytes: book.bytes, sha256: book.sha256 } });
  if (d.assets && pack?.sha256 && pack.bytes)
    big.push({ file: "assets", url: pack.url, path: `release/${pack.url}`, e: { bytes: pack.bytes, sha256: pack.sha256 } });
  return big;
}

/** (T1590) Where a data file is installed: the shared store, by its sha256. */
export const dataPath = (e: { sha256: string }): string => storePath(e.sha256);

/**
 * (T912) The data files installing `m` beside `held` downloads (all of them when `held` is null): the ones whose bytes
 * moved; the rest are copied from the held set. `url` is release-relative, `path` where `install` puts it.
 */
export function dataFiles(m: Manifest, held: Held | null): { name: string; url: string; path: string; e: { bytes: number; sha256: string } }[] {
  const w = withoutSlices(m);
  const names = held ? diff(held, w).files : Object.keys(w.files).sort();
  return names.filter((k) => w.files[k]).map((k) => {
    const e = w.files[k]!;
    return { name: k, url: e.url, path: dataPath(e), e: { bytes: e.bytes, sha256: e.sha256 } };
  });
}

/** (T298) What installing `m` beside `held` downloads, in bytes (copies from the held set cost nothing). */
export function installBytes(m: Manifest, held: Held | null): number {
  const w = withoutSlices(m);
  const files = held ? diff(held, w).files : Object.keys(w.files);
  return files.reduce((n, k) => n + (w.files[k]?.bytes ?? 0), 0) + bigFiles(w, held).reduce((n, b) => n + b.e.bytes, 0);
}

/**
 * (T1590) How much of a big file a claim out of the system's download folder holds twice at once: Android's claim moves a
 * file across file systems a chunk at a time from its end (`BgDownloadModule.kt` `moveTailFirst`), so the source shrinks as
 * the copy grows. The same figure as the module's CHUNK.
 */
export const CLAIM_CHUNK = 4 * 1024 * 1024;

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
export function roomBytes(m: Manifest, held: Held | null): number {
  const w = withoutSlices(m);
  const big = bigFiles(w, held);
  const pack = big.some((b) => b.file === "assets") ? w.tiles.assets?.pack ?? null : null;
  let unpacked = 0;
  if (pack) {
    if (typeof pack.unpacked === "number" && Number.isFinite(pack.unpacked) && pack.unpacked >= 0) unpacked = pack.unpacked;
    else reportFailure(new Error(`[space] the assets pack ${pack.url} names no unpacked size (${String(pack.unpacked)})`));
  }
  const changed = new Set(held ? diff(held, w).files : Object.keys(w.files));
  const copied = held && !held.shared
    ? Object.keys(w.files).filter((k) => !changed.has(k)).reduce((n, k) => n + w.files[k]!.bytes, 0) : 0;
  const patches = big.reduce((n, b) => n + (b.patch?.e.bytes ?? 0), 0);
  return installBytes(w, held) + copied + patches + big.length * CLAIM_CHUNK + unpacked;
}

/**
 * (T919 c) A PACK LEFT OVER by an install killed between THE SWAP and its remove: the held set's map assets are in their
 * folder (the pointer names them only once they are), so the pack beside it, or a `.part` of it, is never read again.
 * Removed at the boot that opens the set (`bootRelease`); a failed remove is the caller's to report.
 */
export function dropSpentPack(fs: ReleaseFs, h: Held, m: Manifest): Promise<void> {
  return exclusively(async () => {
    const a = m.tiles.assets, pack = a?.pack;
    if (!a || !pack || h.assets !== a.id) return;
    for (const p of [`release/${pack.url}`, `release/${pack.url}.part`]) if (await fs.exists(p)) await fs.remove(p);
  });
}

/**
 * Download what `m` needs beside `held` (everything when `held` is null) and swap the pointer. `toDisk` streams the
 * tiles and their mask (a test or the web may leave it out: they are then fetched whole through `dl`). `beforeSwap`
 * runs once everything is verified, just before THE SWAP (boot records the set being replaced there, so a launch killed
 * right after the swap still knows what to prune). `raw` fetches the map assets (`assets.ts`: held to the manifest's
 * `files_sha256`, then each file to its sha); a manifest that names assets needs it.
 */
export function install(m: Manifest, fs: ReleaseFs, dl: Download, base: string, held: Held | null = null,
                        onProgress: (p: Progress) => void = () => {}, toDisk?: DownloadTo,
                        beforeSwap?: () => Promise<void>, raw?: RawFetch, look?: LookBytes,
                        rebuild?: Rebuild, state?: (url: string) => FileState | null): Promise<Held> {
  return exclusively(() => installNow(m, fs, dl, base, held, onProgress, toDisk, beforeSwap, raw, look, rebuild, state));
}

/**
 * (T596) ONE INSTALL OR PRUNE AT A TIME, per process. Every file is written to `<path>.part` and renamed, so two installs of
 * one release (a resumed update beside a fresh one, a second boot) shared a `.part` and the first rename took it from the
 * second: "NoSuchFileException … .sqlite.part". A prune deleting a release folder could equally take a `.part` an install
 * still held. Queued, the later one finds the earlier one's verified files and keeps them (resume at file granularity).
 * Nothing nests: `beforeSwap` and the callers' pruning run outside it.
 */
let queue: Promise<void> = Promise.resolve();
async function exclusively<T>(work: () => Promise<T>): Promise<T> {
  const before = queue;
  let release!: () => void;
  queue = new Promise<void>((r) => { release = r; });
  await before;                       // `before` only ever resolves: its holder releases in `finally`
  try { return await work(); } finally { release(); }
}

async function installNow(m: Manifest, fs: ReleaseFs, dl: Download, base: string, held: Held | null,
                          onProgress: (p: Progress) => void, toDisk: DownloadTo | undefined,
                          beforeSwap: (() => Promise<void>) | undefined, raw: RawFetch | undefined,
                          look: LookBytes | undefined, rebuild: Rebuild | undefined,
                          state: ((url: string) => FileState | null) | undefined): Promise<Held> {
  m = withoutSlices(m);                          // (T256) the answer slices are the web's: a phone holds the whole files
  const d = held ? diff(held, m) : { files: Object.keys(m.files).sort(), tiles: true, basemap: true, assets: true,
                                     synopsis: true };
  const names = Object.keys(m.files).sort();
  const big = bigFiles(m, held);
  // (T1447) what each big file downloads: its patch when the device can rebuild from one, else the file itself
  const byPatch = (b: BigFile) => !!(b.patch && toDisk && rebuild && held);
  /** (T1109) the big files whose patch could not be used: their whole archive is what downloads */
  const whole = new Set<BigFile>();
  const got = (b: BigFile) => (byPatch(b) && !whole.has(b) ? b.patch! : b);
  let of = d.files.reduce((n, k) => n + (m.files[k]?.bytes ?? 0), 0) + big.reduce((n, b) => n + got(b).e.bytes, 0);
  let done = 0;
  const total = names.length + big.length;
  // (T738) THE FIGURE: every file's bytes had. The big files are already downloading (the system downloader holds them
  // from before the install began, T298) while the data files are fetched one by one below, and after a relaunch they
  // hold what was down before it: so they are LOOKED AT from the first moment (`look`, every LOOK_MS) until their own
  // transfers report — never counted only from their turn, which read low by all of them (T722's proof).
  const tally = downloadTally(of);
  const bigKey = (i: number) => `big:${i}`;
  // (T1109) THE PARTS: `state` is what the system says of a file whose turn it is; a big file before its turn is as the last look found it
  const looked = new Map<number, FileState>();
  let fetching: { name: string; url: string; bytes: number } | null = null;
  const parts = (): DownloadPart[] => {
    const out = new Map<DownloadPart["kind"], DownloadPart>();
    const add = (kind: DownloadPart["kind"], had: number, size: number, s: FileState | null) => {
      const p = out.get(kind) ?? { kind, had: 0, of: 0, wait: null, again: false };
      out.set(kind, { kind, had: p.had + had, of: p.of + size, wait: p.wait ?? (had < size ? s?.wait ?? null : null), again: p.again || !!s?.again });
    };
    big.forEach((b, i) => add(PART_OF[b.file], tally.of(bigKey(i)), got(b).e.bytes, state?.(`${base}${got(b).url}`) ?? looked.get(i) ?? null));
    for (const k of d.files) if (m.files[k]) add("data", tally.of(`data:${k}`), m.files[k]!.bytes, fetching?.name === k ? state?.(fetching.url) ?? null : null);
    return [...out.values()];
  };
  const figures = () => {
    // (T1109) a data file on its way counts what came of it (its gzip body: never more than the file)
    const s = fetching && state?.(fetching.url);
    if (fetching && s) tally.set(`data:${fetching.name}`, s.bytes, fetching.bytes);
    const ps = parts();
    return { bytes: tally.shown(ps.some((p) => p.again)), of, had: tally.real(), parts: ps };
  };
  const stopLooking = lookAt(look, big.map((b) => ({ url: `${base}${got(b).url}`, path: got(b).path, bytes: got(b).e.bytes })), (ls) => {
    ls.forEach((l, i) => {
      tally.set(bigKey(i), lookHad(l, got(big[i]!).e.bytes), got(big[i]!).e.bytes);
      looked.set(i, { bytes: 0, wait: l.job ? waitOf(l.job) : null, again: false });
    });
    onProgress({ done, total, file: "download", ...figures() });
  });
  const dataFiles = async () => {
    for (const name of names) {
      const e = m.files[name]!, path = dataPath(e);
      const unchanged = !d.files.includes(name);
      // (T1590) unchanged: the held set's own file. In the store (a `shared` set) it is THIS file — nothing is copied; an
      // older app's set keeps it in its release folder, and it is copied into the store once (the held copy stays until
      // the new set has opened). Never downloaded — unless the held copy is no longer the manifest's bytes.
      // (T287) every hash here a slice at a time (`sha256HexAsync`): ~40 MB hashed in one go per file froze the app for
      // ~0.5 s a file as an update finished
      const from = unchanged && held?.release && !held.shared ? legacyPath(held.release, e.url) : null;
      let had = (unchanged || from !== null) && await fs.exists(path) && await sha256HexAsync(await fs.read(path)) === e.sha256;
      if (!had && from !== null && await fs.exists(from)) {
        const b = await fs.read(from);
        if (await sha256HexAsync(b) === e.sha256) { await place(fs, path, b); had = true; }
      }
      // (T1590) a changed file may be in the store already (another set holds those bytes, or a stage stopped after it):
      // `fetchInto` keeps it when its sha is the manifest's
      if (!had) {
        fetching = { name, url: `${base}${e.url}`, bytes: e.bytes };
        try { await fetchInto(fs, dl, fetching.url, path, e); } finally { fetching = null; }
        tally.set(`data:${name}`, e.bytes, e.bytes);
      }
      onProgress({ done: ++done, total, file: name, ...figures() });
    }
    // every file of the new set, re-verified on disk before anything points at it
    for (const name of names) {
      const e = m.files[name]!, path = dataPath(e);
      const b = await fs.read(path);
      // (T446) the report says HOW it differs, in words the crash scrubber keeps (it drops 5+ digit runs): a short file
      // is a cut write, the same size with other bytes a second writer or another release's file
      if (await sha256HexAsync(b) !== e.sha256) throw new Error(`release: ${path} does not match the manifest (${
        b.length === e.bytes ? "the same size, other bytes" : `${Math.round((100 * b.length) / Math.max(1, e.bytes))} % of its size`})`);
    }
  };
  // (T738) from the big phase on, each big file's own transfer counts it (what the last look found stays until it reports)
  try { await dataFiles(); } finally { await stopLooking(); }
  // THE MAP ASSETS (glyphs + sprites): always made whole — their folder lives under the tile version, so new tiles move
  // it even when its id does not. Files already there are kept, the held folder's are copied; the rest fetched.
  // (T272) Started NOW, beside the big downloads: ~780 small requests are paced by the data host's rate limit, not by
  // bandwidth, so they cost a first install almost nothing while the map files stream. Their bar is the second stage's
  // once the last byte of the big files is down and hashed.
  const a = m.tiles.assets;
  // (T919 c) the assets come in their pack (one of the big files, unpacked once it is down) or file by file
  const packed = big.find((b) => b.file === "assets") ?? null;
  if (a && !packed && !raw) throw new VerifyError(`assets ${a.id ?? a.url}: no way to fetch them`);
  let bigDone = false, assetsFailed: unknown = null;
  const assetsAt: { n: number; all: number } = { n: 0, all: 0 };
  const assetsStep = () => assetsAt.all > 0 && onProgress({ done, total, file: "assets", ...figures(),
                                                    setup: { step: "assets", done: assetsAt.n, of: assetsAt.all } });
  const assetsRun = a && raw && !packed ? (async () => {
    const heldA = held ? (await heldManifest(fs, held).catch(() => null))?.tiles.assets ?? null : null;
    const tA = clockNow();
    await installAssets(fs, raw, base, a, heldA ? assetsDir(heldA) : null, (n, all) => {
      assetsAt.n = n; assetsAt.all = all;
      if (bigDone) assetsStep();
    });
    console.info(`[setup] map assets (${assetsAt.all} files) in ${clockNow() - tA} ms`);
  })().catch((e: unknown) => { assetsFailed = e ?? new Error("assets failed"); }) : null;
  // (T272) what the big files' hashes have left once the last byte is down: the second stage's bar
  const verifyOf = big.reduce((n, b) => n + b.e.bytes, 0);
  // (T298) THE BIG FILES DOWNLOAD SIDE BY SIDE: on a phone the system's download manager already holds every one of them
  // (queued before the install began, so they go on with the app closed); the bar counts the bytes of all of them
  const hashed = big.map(() => 0);
  const sum = (a: number[]) => a.reduce((n, x) => n + x, 0);
  // (T1447) a patch still to rebuild may yet fall back to its whole archive: until each has, the last byte is not down
  let patchesOpen = big.filter((b) => byPatch(b)).length;
  const report = (file: string) => {
    // (T272) the last byte down: the second stage (the hashes' catch-up) stays on screen, never back to the download line
    // (T738) decided on the sum as it is (`real`), never on the held-up figure the bar shows
    onProgress(tally.real() >= of && toDisk && patchesOpen === 0
      ? { done, total, file, bytes: of, of, parts: parts(), setup: { step: "verify", done: sum(hashed), of: verifyOf } }
      : { done, total, file, ...figures() });
  };
  const runs = await Promise.allSettled(big.map(async (b, i) => {
    const patched = byPatch(b) && await tilesByPatch(fs, held!, b, b.patch!, base, toDisk!, rebuild!,
                                                     (n) => { tally.set(bigKey(i), n, b.patch!.e.bytes); report(b.file); });
    // (T1447) a patch that could not be used: the whole archive follows under the same count, so the figure to reach
    // becomes the archive's instead of the patch's (the bar never runs past 100%, nor stops short of it)
    if (!patched && byPatch(b)) { const by = b.e.bytes - b.patch!.e.bytes; of += by; tally.grow(by); whole.add(b); }
    if (byPatch(b)) patchesOpen--;
    if (patched) { /* rebuilt from the held archive and verified (`patch.ts`) */ }
    else if (toDisk) await toDisk(`${base}${b.url}`, b.path, b.e, (n) => { tally.set(bigKey(i), n, b.e.bytes); report(b.file); },
                                  (n) => { hashed[i] = n; report(b.file); });
    else await fetchInto(fs, dl, `${base}${b.url}`, b.path, b.e);
    tally.set(bigKey(i), b.e.bytes, b.e.bytes);
    hashed[i] = b.e.bytes;
    done++;
    report(b.file);
  }));
  const failed = runs.find((r): r is PromiseRejectedResult => r.status === "rejected");
  if (failed) throw failed.reason;
  bigDone = true;
  if (assetsRun) {
    assetsStep();
    await assetsRun;
    if (assetsFailed !== null) throw assetsFailed;
  }
  if (a && packed) {
    const tA = clockNow();
    await unpackAssets(fs, packed.path, a, (n, all) => { assetsAt.n = n; assetsAt.all = all; assetsStep(); });
    console.info(`[setup] map assets (${assetsAt.all} files) unpacked from ${packed.url} in ${clockNow() - tA} ms`);
  }
  // the manifest the set was installed from: an offline launch opens the set with it (`heldManifest`)
  const mb = new TextEncoder().encode(JSON.stringify(m));
  const mpath = manifestPath(m, mb);
  await place(fs, mpath, mb);
  const next: Held = { ...pointerFor(m, mpath), shared: true };       // (T1590) its data files are in the store
  await beforeSwap?.();
  await writeHeld(fs, POINTER, next);                                            // THE SWAP
  // (T919 c) the pack is unpacked and the set swapped: it is not needed again (kept until now, so an install stopped
  // before the swap finds it down and unpacks it again). A failed remove is reported; the set stands.
  if (packed) await fs.remove(packed.path).catch((e: unknown) => { reportFailure(e); });
  return next;
}

/**
 * (T1447) THE TILES FROM A PATCH: download the patch (`toDisk`, verified like any big file), rebuild the new archive
 * beside the held one (`rebuild`: into `<path>.part`, its sha256 held to the manifest's, then renamed), and drop the
 * patch. True when the tiles are in place; false, reported, when the patch could not be used (no held archive of that
 * version, a failed download, a rebuild the sha gate refused): the caller then downloads the whole archive. An archive
 * already in place (an attempt stopped after it) is left to the whole-file path, which verifies it without a download.
 */
async function tilesByPatch(fs: ReleaseFs, held: Held, b: BigFile, p: NonNullable<BigFile["patch"]>, base: string,
                            toDisk: DownloadTo, rebuild: Rebuild, onBytes: (n: number) => void): Promise<boolean> {
  if (await fs.exists(b.path)) return false;
  try {
    const cur = (await heldManifest(fs, held)).tiles.current;
    if (!cur || cur.id !== p.from) throw new Error(`the held tiles are ${cur?.id ?? "none"}, not ${p.from}`);
    await toDisk(`${base}${p.url}`, p.path, p.e, onBytes);
    await rebuild(`release/${cur.url}`, p.path, b.path, b.e);
    console.info(`[setup] tiles ${b.url} rebuilt from ${p.url} (${p.e.bytes} bytes in place of ${b.e.bytes})`);
    return true;
  } catch (e) {
    reportFailure(new Error(`[patch] ${p.url}: ${e instanceof Error ? e.message : String(e)}; downloading the whole archive`));
    return false;
  } finally {
    // (W46) a patch that cannot be removed is said: it would sit beside the tiles, unnamed by any set
    await fs.remove(p.path).catch((e: unknown) => { reportFailure(e); });
    await fs.remove(`${p.path}.part`).catch((e: unknown) => { reportFailure(e); });
  }
}

/** The big files a manifest names, as install puts them: `release/<url>` (an assets url is a folder). */
const bigPaths = (m: Manifest | null): string[] =>
  !m ? [] : [...[m.tiles.current?.url, m.tiles.mask?.url, m.basemap?.url, m.tiles.assets?.url]
    .filter((u): u is string => !!u).map((u) => `release/${u.replace(/\/$/, "")}`),
    ...(m.synopsis?.sha256 ? [synopsisPath(m.synopsis.sha256)] : [])];

/**
 * (owner 2026-10-29) Where the installed rule book is: under the document directory, named by its content — the file
 * `synopsisPdf.native.ts` (T285) opens (`synopsis-<sha16>.pdf`), so the book opens offline from the first install.
 */
export const synopsisPath = (sha256: string): string => `synopsis-${sha256.slice(0, 16)}.pdf`;

/**
 * After the new set has opened and paired: delete everything of the set it replaced that no held set names — (T1590) its
 * store files that neither `now` nor a record on disk (`release/current`, `release/previous`, read here, never trusted to
 * the caller) names; its release folder when no held set's release is that folder (else its own manifest, and, for an
 * older app's set, its data files one by one); and its tiles, mask, basemap and map assets with the tile version folder
 * they came in. `oldM`/`nowM` are the two sets' manifests (`oldM` null: unreadable — the tile version folder is still
 * found by its id). A record that cannot be read is reported and NO store file is deleted (what it names is not known).
 */
export function prune(fs: ReleaseFs, old: Held | null, oldM: Manifest | null, now: Held,
                      nowM: Manifest): Promise<void> {
  return exclusively(() => pruneNow(fs, old, oldM, now, nowM));
}

/** (T1590) The held sets a prune must keep: `now` and every record on disk that is not the set being pruned. Null when a
 *  record could not be read (reported). */
async function keptSets(fs: ReleaseFs, old: Held, now: Held): Promise<Held[] | null> {
  const sets = [now];
  for (const path of [POINTER, PREVIOUS]) {
    try {
      const h = await readHeld(fs, path);
      if (h && !sameSet(h, old)) sets.push(h);
    } catch (e) {
      reportFailure(new Error(`[prune] ${path} could not be read (${e instanceof Error ? e.message : String(e)}): no data file is deleted`));
      return null;
    }
  }
  return sets;
}

async function pruneNow(fs: ReleaseFs, old: Held | null, oldM: Manifest | null, now: Held,
                        nowM: Manifest): Promise<void> {
  if (!old) return;
  // (T1590) a record that could not be read: what it names is not known, so no data file or folder is deleted (said)
  const keepSets = await keptSets(fs, old, now);
  if (keepSets) await pruneData(fs, old, oldM, keepSets);
  const keep = bigPaths(nowM);
  const keptBig = (p: string) => keep.some((k) => k === p || k.startsWith(`${p}/`) || p.startsWith(`${k}/`));
  for (const p of bigPaths(oldM)) if (!keptBig(p)) await removeChecked(fs, p, "a map file of the old set");
  if (old.tiles && old.tiles !== now.tiles) {
    if (!segment(old.tiles)) reportFailure(new Error(`[prune] refused the tile version ${JSON.stringify(old.tiles)}: not one folder name`));
    else {
      const folder = `release/tiles/${old.tiles}`;
      if (!keptBig(folder)) await removeChecked(fs, folder, "the old tile version folder");
    }
  }
}

/** (T1590) The old set's data: its store files, release folder or manifest, and an older app's set's files, less what
 *  `keepSets` name. */
async function pruneData(fs: ReleaseFs, old: Held, oldM: Manifest | null, keepSets: Held[]): Promise<void> {
  // the store: a file of the old set that no held set names (an older app's set names none there)
  if (old.shared) {
    const named = new Set(keepSets.filter((h) => h.shared).flatMap((h) => Object.values(h.files)));
    for (const sha of new Set(Object.values(old.files))) if (!named.has(sha)) await removeStored(fs, sha, "a data file of the old set");
  }
  if (old.release && !segment(old.release)) {
    reportFailure(new Error(`[prune] refused the release ${JSON.stringify(old.release)}: not one folder name; its folder and files stay`));
    return;
  }
  const manifests = new Set(keepSets.map((h) => h.manifest).filter((p): p is string => !!p));
  if (old.release && !keepSets.some((h) => h.release === old.release)) await removeChecked(fs, dirOf(old.release), "the old release folder");
  else {
    if (old.manifest && !manifests.has(old.manifest)) await removeChecked(fs, old.manifest, "the old set's manifest");
    // (T1590) an older app's set beside a held set in the same folder: its data files there, unless a held older app's
    // set of that folder names the same file (by its url's last segment, as both keep it)
    if (!old.shared && old.release) {
      if (!oldM) reportFailure(new Error(`[prune] ${old.release}: its manifest is unreadable; its data files in ${dirOf(old.release)} stay`));
      else {
        const keepLegacy = new Set(keepSets.filter((h) => !h.shared && h.release === old.release)
          .flatMap((h) => Object.keys(h.files).filter((k) => h.files[k] === old.files[k]))
          .map((k) => oldM.files[k]?.url).filter((u): u is string => !!u).map((u) => legacyPath(old.release!, u)));
        for (const k of Object.keys(old.files)) {
          const u = oldM.files[k]?.url;
          if (u && !keepLegacy.has(legacyPath(old.release, u))) await removeChecked(fs, legacyPath(old.release, u), "a data file of an older app's set");
        }
      }
    }
  }
}

/**
 * (T1590) THE STORE'S SWEEP, at each boot before any stage starts (`bootRelease`): every entry of `release/data/` that no
 * record names, and (T1763) that `latest` does not name, is deleted — what a stage stopped part way and never resumed left (its verified files, a `.part`, a
 * `<sha>.dl` nothing waits for). (T2119) A named set's `<sha>.dl` is kept while `<sha>` is not there: the stage installs it. A claim under way (`*.claim`, `*.claim.src`) is kept: the native claim resumes it. The records are `release/current`, `release/previous` and `release/refused`;
 * an update stopped part way that is still the newest goes on from its finished files, so without `latest` (no signal)
 * nothing is swept, as `sweepMaps` has it; a stage in progress has no record, and none can be in progress here (the boot starts its stage after this, and this runs in
 * the install queue). A record that cannot be read: reported, and NOTHING deleted (what it names is not known). An entry
 * name that is not one plain segment is refused and reported. Without `fs.list`: no sweep.
 */
export function sweepStore(fs: ReleaseFs, latest: Manifest | null): Promise<void> {
  return exclusively(async () => {
    if (!fs.list || !latest) return;
    const named = new Set(Object.values(withoutSlices(latest).files).map((e) => e.sha256));
    for (const path of [POINTER, PREVIOUS, REFUSED]) {
      try {
        const h = await readHeld(fs, path);
        for (const sha of Object.values(h?.files ?? {})) named.add(sha);
      } catch (e) {
        reportFailure(new Error(`[sweep] ${path} could not be read (${e instanceof Error ? e.message : String(e)}): nothing is deleted`));
        return;
      }
    }
    const gone: string[] = [];
    const here = await fs.list(STORE);
    for (const name of here) {
      if (SHA256.test(name) && named.has(name)) continue;
      const sha = name.endsWith(".dl") ? name.slice(0, -3) : null;
      if (sha && named.has(sha) && !here.includes(sha)) continue;
      // a claim under way (`<sha>.dl.claim` and its `.claim.src`): the native claim owns it — it finishes the move or
      // starts over and replaces both; swept, a kill mid-claim would lose the moved tail of a source already cut short
      if (/\.claim(\.src)?$/.test(name)) continue;
      if (!segment(name)) { reportFailure(new Error(`[sweep] refused the store entry ${JSON.stringify(name)}: not one name`)); continue; }
      await removeChecked(fs, `${STORE}/${name}`, "a store entry no set names");
      gone.push(name);
    }
    if (gone.length) console.info(`[sweep] ${gone.length} store entries no set names deleted: ${gone.join(", ")}`);
  });
}

/**
 * (T1697) THE MAP FILES' SWEEP, beside the store's and at the same moment: what an update stopped before its swap left
 * under `release/tiles/`, `release/basemap/` and in its own release folder, once a newer release has overtaken it (some
 * 120 to 240 MB that nothing named and nothing removed). Kept: what the sets on record name, and what `latest` names —
 * an update stopped part way that is still the newest goes on from its files, so without `latest` (no signal) nothing is
 * swept. Kept too: a file a native claim is moving (`*.claim`, `*.claim.src`) and the folder it is in. A record or a
 * manifest that cannot be read: reported, and nothing is deleted.
 */
export function sweepMaps(fs: ReleaseFs, latest: Manifest | null): Promise<void> {
  return exclusively(async () => {
    const list = fs.list?.bind(fs);
    if (!list || !latest) return;
    const releases = new Set<string>([latest.data_release]);
    const keep = new Set<string>();
    const keepSet = (m: Manifest, tiles: string | null | undefined) => {
      for (const p of bigPaths(m)) { const r = resolved(p); if (r) keep.add(r); }
      if (tiles) keep.add(`release/tiles/${tiles}`);
    };
    keepSet(latest, latest.tiles.current?.id);
    let held: Held | null = null;
    for (const path of [POINTER, PREVIOUS]) {
      try {
        const h = await readHeld(fs, path);
        if (!h) continue;
        held ??= h;
        if (h.release) releases.add(h.release);
        keepSet(await heldManifest(fs, h), h.tiles);
      } catch (e) {
        reportFailure(new Error(`[sweep] ${path} or its manifest could not be read (${e instanceof Error ? e.message : String(e)}): no map file is deleted`));
        return;
      }
    }
    // what `latest` downloads beside its own files: the assets' pack, a patch in place of the tiles
    for (const b of bigFiles(latest, held)) for (const p of [b.path, b.patch?.path]) { const r = p ? resolved(p) : null; if (r) keep.add(r); }
    const kept = [...keep];
    const claimed = (names: string[]) => names.some((n) => /\.claim(\.src)?$/.test(n));
    const gone: string[] = [];
    const walk = async (dir: string): Promise<void> => {
      for (const name of await list(dir)) {
        const path = `${dir}/${name}`;
        if (!segment(name)) { reportFailure(new Error(`[sweep] refused ${JSON.stringify(path)}: not one name`)); continue; }
        // named, inside what is named, or a named file on its way in (its `.part`)
        if (kept.some((k) => path === k || path.startsWith(`${k}/`) || path.startsWith(`${k}.part`))) continue;
        if (kept.some((k) => k.startsWith(`${path}/`))) { await walk(path); continue; }
        if (claimed([name]) || claimed(await list(path))) continue;
        await removeChecked(fs, path, "a map file no set names");
        gone.push(path);
      }
    };
    await walk("release/tiles");
    await walk("release/basemap");
    for (const name of await list("release")) {
      if (!/^r-/.test(name) || !segment(name) || releases.has(name)) continue;
      await removeChecked(fs, `release/${name}`, "a release folder no set names");
      gone.push(`release/${name}`);
    }
    if (gone.length) console.info(`[sweep] ${gone.length} map files and folders no set names deleted: ${gone.join(", ")}`);
  });
}

/** The manifest the held set was installed from (written by `install`), so a launch with no network can open it. */
export async function heldManifest(fs: ReleaseFs, h: Held): Promise<Manifest> {
  return parseManifestText(utf8(await fs.read(heldManifestPath(h))));
}
export const heldManifestPath = (h: Held): string => h.manifest ?? `${dirOf(h.release!)}/manifest.json`;

/**
 * (T1658) `h` as the disk really holds it: its record without the data files that are gone or no longer their sha, so an
 * install beside it downloads (and counts) those and keeps the rest. `m`: its manifest, null when that will not read — an
 * older app's set (no `shared`) then keeps no file, since only its manifest says where they are.
 */
export async function soundPart(fs: ReleaseFs, h: Held, m: Manifest | null): Promise<Held> {
  const files: Record<string, string> = {};
  for (const [name, sha] of Object.entries(h.files)) {
    const spec = h.shared ? { url: "", sha256: sha } : m?.files[name];
    if (!spec) continue;
    const path = heldPath(h, spec);
    if (await fs.exists(path) && await sha256HexAsync(await fs.read(path)) === sha) files[name] = sha;
  }
  return { ...h, files };
}

/** The on-disk path of a held file (`spec`: its entry in the held set's manifest): (T1590) the store for a `shared` set,
 *  else (an older app's set) its release folder. */
export function heldPath(h: Held, spec: { url: string; sha256: string }): string {
  return h.shared ? storePath(spec.sha256) : legacyPath(h.release!, spec.url);
}
