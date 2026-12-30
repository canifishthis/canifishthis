/**
 * THE PHONE'S INSTALL ROOT (P11, MINIMAL-PACKAGING §5): expo-file-system under `documentDirectory`, adapted to the
 * platform-free `ReleaseFs` / `PartFs` that `install` and `rangedDownload` are written (and tested) against. See
 * `install.d.ts`.
 *
 * Every path is relative to the document directory: `release/<data_release>/<file>`, `release/tiles/<version>/…`,
 * `release/current` (the pointer). Writes go to `<path>.part` and are renamed into place by the caller.
 *
 * (T262) Verified on the Android emulator by the T255 test bed: `install` (a clean first run, and one killed mid-download
 * and resumed) and `big-update`.
 */
import { Directory, DownloadTask, File, FileMode, Paths } from "expo-file-system";
import { environmentError } from "@app/core";
import { VerifyError } from "../../fetchVerified";
import { fetchVerifiedResilient } from "../../net/verified";
import { partDownload, type PartFill, type PartFs, type ReleaseFs } from "../install";
import { patchRebuild } from "../patch";
import { background, type BackgroundNative } from "../bgDownload";
import type { Device } from "./install";

export type { Device } from "./install";

/** Read a file back a megabyte at a time: the tiles are verified off disk, never held whole. */
const CHUNK = 1 << 20;

const fileAt = (path: string) => new File(Paths.document, path);
const dirAt = (path: string) => new Directory(Paths.document, path);
const parentOf = (path: string) => path.split("/").slice(0, -1).join("/");
const ensureParent = (path: string) => {
  const parent = parentOf(path);
  if (parent) {
    const d = dirAt(parent);
    if (!d.exists) d.create({ intermediates: true });
  }
};

const fs: ReleaseFs & PartFs = {
  exists: async (path) => fileAt(path).exists || dirAt(path).exists,
  read: async (path) => fileAt(path).bytes(),
  write: async (path, bytes) => {
    ensureParent(path);
    const f = fileAt(path);
    if (f.exists) f.delete();
    f.create();
    // (T446) AWAITED: since SDK 58 `write` and `move` return a promise (the work runs natively, after the call
    // returns). Unawaited, `place`'s rename moved the empty file `create` made onto the release path and the bytes landed
    // in a new `.part` behind it: the re-verify read 0 bytes ("0 % of its size") on a first install.
    await f.write(bytes);
  },
  // expo-file-system's move refuses an existing destination: replace it explicitly (the pointer swap is this rename)
  rename: async (from, to) => {
    ensureParent(to);
    const dest = fileAt(to);
    if (dest.exists) dest.delete();
    await fileAt(from).move(dest);
  },
  remove: async (path) => {
    const f = fileAt(path);
    if (f.exists) { f.delete(); return; }
    const d = dirAt(path);
    if (d.exists) d.delete();
  },
  // (T1590) the store's sweep: the names in a folder (its files and folders), none when it is absent
  list: async (path) => {
    const d = dirAt(path);
    return d.exists ? d.list().map((e) => decodeURIComponent(e.uri.replace(/\/+$/, "").split("/").pop() ?? "")) : [];
  },
  size: async (path) => { const f = fileAt(path); return f.exists ? f.size : 0; },
  append: async (path, bytes) => {
    ensureParent(path);
    const f = fileAt(path);
    if (!f.exists) f.create();
    const h = f.open(FileMode.ReadWrite);
    try {
      h.offset = h.size ?? 0;
      h.writeBytesSync(bytes);
    } finally {
      h.close();
    }
  },
  chunks: async (path, each) => {
    const h = fileAt(path).open(FileMode.ReadOnly);
    try {
      const size = h.size ?? 0;
      for (let at = 0; at < size; at += CHUNK) each(h.readBytesSync(Math.min(CHUNK, size - at)));
    } finally {
      h.close();
    }
  },
  // (T272) the follower's read: the bytes the native download has put on disk so far, a megabyte at a time
  readAt: async (path, offset, length) => {
    const h = fileAt(path).open(FileMode.ReadOnly);
    try {
      const size = h.size ?? 0;
      h.offset = offset;
      return h.readBytesSync(Math.max(0, Math.min(length, size - offset)));
    } finally {
      h.close();
    }
  },
};

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Append `from` to `to` a chunk at a time, then delete `from` (a resumed download's tail onto its `.part`). */
function appendFile(from: string, to: string): void {
  const src = fileAt(from).open(FileMode.ReadOnly), dst = fileAt(to).open(FileMode.ReadWrite);
  try {
    const size = src.size ?? 0;
    dst.offset = dst.size ?? 0;
    for (let at = 0; at < size; at += CHUNK) dst.writeBytesSync(src.readBytesSync(Math.min(CHUNK, size - at)));
  } finally {
    src.close(); dst.close();
  }
  fileAt(from).delete();
}

/**
 * (T262) THE PHONE'S TRANSPORT: the `.part` is filled by expo-file-system's native DownloadTask (OkHttp / URLSession
 * straight to disk), so no body passes through JS — expo's fetch held each 8 MB range body on the Java heap until a JS
 * GC, and a first install filled Android's 192 MB heap and crash-looped. A `.part` already there is resumed: the rest
 * (`Range: bytes=<have>-`) downloads natively to `<part>.tail` and is appended a megabyte at a time (a server that sent
 * the whole file instead replaces the `.part`). A dropped line or a DNS miss is tried again (from what is on disk)
 * before it is thrown; the `.part` stays for the next launch either way.
 */
const nativeFill = (tries = 4): PartFill => async (url, part, _have, total, onBytes, onRewrite) => {
  let last: unknown = null;
  for (let i = 0; i < tries; i++) {
    // (T272) a retry: the hash that followed the `.part` is not trusted (it is hashed off disk once it is whole)
    if (i > 0) { onRewrite?.(); await wait(1500 * 2 ** (i - 1)); }
    ensureParent(part);
    const f = fileAt(part);
    const have = f.exists ? f.size : 0;
    if (have >= total) return;
    console.info(`[download] ${url}: attempt ${i + 1}, ${have} of ${total} bytes on disk`);
    const tail = fileAt(`${part}.tail`);
    if (tail.exists) tail.delete();
    const to = have > 0 ? tail : f;
    // a Range header on a fresh start too: it keeps the client from asking for (and inflating) a gzip body
    // (T313) iOS: a FOREGROUND URLSession. expo's default there is a background session, which downloads out of process
    // to a temp file moved into place only at the end (no `.part` to resume from), and whose JS side is lost when the
    // app is killed. Android ignores the option.
    const task = new DownloadTask(url, to, { headers: { Range: `bytes=${have}-` }, sessionType: "foreground",
                                             // (T722, T718) iOS hands `bytesWritten` as an Int64, a BigInt in JS:
                                             // `have + BigInt` threw on every tick and the bar never moved there.
                                             // Number() of Android's number is the number.
                                             onProgress: (p) => onBytes?.(have + Number(p.bytesWritten)) });
    try {
      const done = await task.downloadAsync();
      if (!done) throw new Error(`${url}: the download stopped`);
      if (have > 0) {
        const got = tail.size;
        if (got === total) { onRewrite?.(); f.delete(); await tail.move(f); }        // the server sent it whole
        else if (got === total - have) appendFile(`${part}.tail`, part);
        else { tail.delete(); throw new Error(`${url}: ${got} bytes for the ${total - have} after ${have}`); }
      }
      console.info(`[download] ${url}: done, ${fileAt(part).size} bytes`);
      return;
    } catch (err) {
      if (err instanceof VerifyError) throw err;
      console.warn(`[download] ${url}: attempt ${i + 1} failed: ${err instanceof Error ? err.message : String(err)}`);
      last = err;
    } finally {
      try { task.release(); } catch { /* already released */ }
    }
  }
  throw last instanceof Error ? last : new Error(String(last));
};

/** (T1911) how much `piecesFill` asks for at a time: what a stop, a closed app or a lost line costs at most */
const PIECE = 8 << 20;
/**
 * (T1911) A FILE THE READER MAY STOP (`Device.stoppable`): asked for a piece at a time, each appended to the `.part` when it is whole. An iPhone
 * gives a download's file only at its end, and a piece cut short is not kept, so a whole file in one ask would start from nothing each time.
 * A stop PAUSES the piece: on Android a cancelled download may never answer (its reader returns without a word), a paused one always does.
 */
const piecesFill = (signal: AbortSignal, tries = 4): PartFill => async (url, part, _have, total, onBytes, onRewrite) => {
  ensureParent(part);
  const f = fileAt(part);
  const stopped = () => new Error(`${url}: stopped`);
  for (let failed = 0; ;) {
    const tail = fileAt(`${part}.tail`); // (T2112) made new each round: `move` gives the object itself the new name, and it would then be the `.part`
    const have = f.exists ? f.size : 0;
    if (have >= total) return;
    if (signal.aborted) throw stopped();
    if (tail.exists) tail.delete();
    const end = Math.min(have + PIECE, total);
    const task = new DownloadTask(url, tail, { headers: { Range: `bytes=${have}-${end - 1}` }, sessionType: "foreground",
                                               onProgress: (p) => onBytes?.(Math.min(total, have + Number(p.bytesWritten))) });
    const pause = () => { if (task.state === "active") task.pause(); };
    signal.addEventListener("abort", pause);
    try {
      const done = await task.downloadAsync();
      if (signal.aborted) throw stopped();
      if (!done) throw new Error(`${url}: the download stopped`);
      const got = tail.size;
      if (got === total && have > 0) { onRewrite?.(); f.delete(); await tail.move(f); }            // the server sent it whole
      else if (got === end - have) { if (have === 0) await tail.move(f); else appendFile(`${part}.tail`, part); }
      else throw new Error(`${url}: ${got} bytes for ${end - have} after ${have}`);
      failed = 0;
    } catch (err) {
      if (signal.aborted) throw stopped();
      const e = err instanceof Error ? err : new Error(String(err));
      // the server's refusal is a failure to report; a line that dropped is not the app's
      if (++failed >= tries || /HTTP \d{3}/.test(e.message)) throw /HTTP \d{3}| bytes for /.test(e.message) ? e : environmentError(e);
      console.warn(`[download] ${url}: from ${have}, try ${failed} failed: ${e.message}`);
      await wait(1500 * 2 ** (failed - 1));
    } finally {
      signal.removeEventListener("abort", pause);
      try { task.release(); } catch { /* already released */ }
    }
  }
};

/**
 * `bg`: (T298) the system's downloader (`apps/mobile/modules/bg-download`: Android's DownloadManager; (T722) iOS's
 * background URLSession) — every file of an install or an update downloads out of the app's process (on with the app
 * minimized or closed) and the big ones are hashed natively. (T1310) With the module there is NO in-app download: a
 * system download in trouble is queued again in the system, then fails with words. Absent (a build without the module;
 * none ships): `nativeFill` and the in-app fetch, which stop when the app does.
 */
export function device(fetchImpl: typeof fetch = fetch, bg?: BackgroundNative | null): Device | null {
  const sys = bg ? background(bg, { ...fs, uri: (p) => fileAt(p).uri }) : null;
  const partFs: PartFs = bg ? { ...fs, hash: (p) => bg.sha256(fileAt(p).uri) } : fs;
  // (T256 item 4) the data files of a first install over a poor line: timeouts by size, retries, resume (the big
  // files are the native transport's, `nativeFill`, which already retries and resumes)
  // (T760, W46) a try that was cut is SAID: four silent tries of one stalled file read as an app that stopped
  const inApp = (url: string, expect: { bytes: number; sha256: string }) => fetchVerifiedResilient(url, expect, { fetchImpl, onRetry: (e) => console.warn(
    `[download] try ${e.attempt - 1} failed (${e.why}); trying again in ${e.waitMs} ms${e.resumeAt ? `, from byte ${e.resumeAt}` : ""}`) });
  return {
    fs,
    // (T912) an update's data files were queued with the system's downloader (`Booted.stage`): taken from their jobs;
    // (T1310) one path: never the app's own download while the module is there
    download: sys ? (url, expect) => sys.fetch(url, expect) : inApp,
    toDisk: partDownload(partFs, sys ? sys.fill : nativeFill()),
    ...(sys ? { background: { queue: sys.queue, forget: sys.forget, state: sys.state, tryNow: sys.tryNow }, finished: { download: sys.finished.fetch, toDisk: partDownload(partFs, sys.finished.fill) } } : {}),
    // (T738) the facts only — what each big file holds on disk and in the system's downloader (one `jobs()` for all);
    // what they add up to is `tally.ts`'s, shared with every platform. Without the module: the `.part`s alone.
    look: async (files) => {
      const jobs = bg ? await bg.jobs() : [];
      return Promise.all(files.map(async (f) => ({ file: await fs.size(f.path), part: await fs.size(`${f.path}.part`),
                                                    job: jobs.find((j) => j.url === f.url) ?? null })));
    },
    // (T1911) in the app, never the system's downloader: that one is a release's (`background.queue` removes any other file)
    stoppable: (signal) => partDownload(partFs, piecesFill(signal)),
    dirUri: (path) => dirAt(path).uri,
    fileUri: (path) => fileAt(path).uri,
    // (T722 F9) the volume's free bytes (iOS: systemFreeSize; Android: usableSpace; null when it will not say) and what
    // a file already holds, for the space check before a release download (`checkRoom`)
    space: { free: async () => Paths.availableDiskSpace, size: fs.size },
    // (T1447) an update's tiles rebuilt from the held archive and a patch (the native hash when the module is there)
    rebuild: patchRebuild({ ...partFs, readAt: fs.readAt! }),
  };
}
