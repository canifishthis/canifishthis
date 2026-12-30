/**
 * (T298) THE FIRST INSTALL GOES ON WITH THE APP CLOSED: the big files (tiles, mask, basemap, rule book — ~95 % of the
 * bytes) are handed to the platform's own downloader, which runs in its own process with its own progress
 * notification. On Android that is the system's DownloadManager (`apps/mobile/modules/bg-download`, Kotlin); this file
 * is the platform-free half — what is queued, how a job is waited on, and how its file becomes the `.part` that
 * `partDownload` verifies (sha256) and renames. Tested with a fake downloader (`bgDownload.test.ts`).
 *
 *   queue     before the install starts, every big file the set needs is enqueued at once (closing the app a second
 *             later still downloads all of them). A job already there is kept — unless it was queued under the other
 *             mobile-data choice (it is queued again: the system cannot change a job's network) or it failed.
 *             (T756) One exception: a Wi-Fi-only job that is RUNNING stays when mobile data is now allowed. It is on
 *             an unmetered network, which both choices permit; removing it threw its bytes away (a reopen on Wi-Fi
 *             after "Wait for Wi-Fi" restarted every big file from zero).
 *   fill      `PartFill` over a job: polls it (progress), and once it is done claims its file onto the `.part`. A job
 *             that failed is queued again (a few times); one waiting for Wi-Fi is waited on. (T1310) A `.part` an older
 *             app left with no job is queued in the system from zero, never resumed in the app. (T756) A Wi-Fi-only job that was kept and then
 *             sits paused for `wifiWaitMs` while mobile data is allowed is queued again under the allowed rule, and the
 *             log says so: it would otherwise wait for a Wi-Fi the reader no longer asked it to wait for.
 *             (T760) A job pending, or paused for anything but a wait for a network, with no new byte for `stuckMs` is
 *             queued again (said in the log, its bytes lost); after `stuckTries` the install fails with words. A wait for
 *             a network is the platform's word (`waitsForNetwork`): Android's paused reasons, the iPhone's same reasons
 *             on a job its background session holds back (a Wi-Fi-only job on mobile data).
 *   fetch     (T912) AN UPDATE'S DATA FILES go to the system too (`BgItem.whole`): an update that changes only the
 *             regulations is nothing but data files, and an update that also moves the map fetched them first, in the app,
 *             before any big file was queued — so a reader who closed the app while an update downloaded stopped all of
 *             it. `fetch` waits on such a file's job, claims it beside its install path, and verifies it (gzip or not:
 *             the data host decodes a stored gzip for a client that asks for the bytes as they are) before the install
 *             places it. (T1310, owner 2026-11-30: "we want all downloading to follow the same path with the system
 *             download method") It waits on the job the way `fill` does (`follow`, one loop): a file with no job is
 *             queued now; one whose job failed, vanished, stopped moving or brought other bytes is queued AGAIN in the
 *             system, then the update fails with words (W46) — never downloaded in the app, which stops when the app is
 *             minimized or closed. (T919 d) A job CUT part way (paused for anything
 *             but a wait for a network: the downloader's "waiting to retry") is waited on, so the system RESUMES it: both
 *             data hosts serve a stored gzip file to a client asking for the bytes as they are with its length, ETag and
 *             Range (T912 round 3's data worker, live on staging and production, checked 2026-11-22). Before that the
 *             host sent it decoded with no length, the cut job parked "waiting to retry" for good (93 % on the emulator)
 *             and the app fetched it again from zero at once. One that never moves again is a parked job (`stuckMs`).
 */
import { DOWNLOAD_NOTE_WORDS, INSTALL_WORDS, now as clockNow, reportFailure } from "@app/core";
import { verifyAsync, VerifyError } from "../fetchVerified";
import { claimedPath, storePath, type PartFill, type PartFs } from "./install";

/** One of this app's downloads, as the platform's downloader reports it. `total` is -1 until the server said. */
export interface BgJob {
  id: number;
  url: string;
  status: "pending" | "running" | "paused" | "done" | "failed";
  /** the platform's reason code (why paused / why failed) */
  reason: number;
  bytes: number;
  total: number;
  /** queued to use mobile data (false: waits for an unmetered network) */
  metered: boolean;
  /**
   * its file is on disk. A "done" job without one is stale: the app's data was cleared (the file with it) while the
   * system kept its record of the job — it is queued again, never claimed.
   */
  present?: boolean;
}

/** A finished job whose file is gone (see `BgJob.present`). */
const stale = (j: BgJob) => j.status === "done" && j.present === false;
/**
 * (T1109) An unfinished job with no file, at a start that knows of no download (`fresh`): the app's storage was cleared while it downloaded
 * and Android kept the job. It cannot end well: paused, it stands until `stuckMs`; running, it writes a file nobody can open; not begun, the
 * app no longer knows that it waits for Wi-Fi only. Asked only at such a start: at any other an unfinished job is never judged by its file.
 * The iPhone's module says "present" of every unfinished job.
 */
const orphaned = (j: BgJob) => j.status !== "done" && j.status !== "failed" && j.present === false;

/** The platform's downloader (Android: `BgDownload`, the system's DownloadManager). */
export interface BackgroundNative {
  jobs(): Promise<BgJob[]>;
  /** `name`: its file in the downloader's folder; `title`/`text`: the notification's two lines. */
  enqueue(url: string, name: string, title: string, text: string, metered: boolean): Promise<number>;
  remove(id: number): Promise<void>;
  /** Move a finished job's file onto `toUri` (replacing it) and forget the job. */
  claim(id: number, toUri: string): Promise<void>;
  /** The sha256 (hex) of a file, natively. */
  sha256(uri: string): Promise<string>;
  /** (Android 13+) may the app notify — the system's download notification shows only then */
  notificationsAllowed?(): Promise<boolean>;
  /** Ask for it (the system's dialog); resolves whether it was granted. */
  askNotifications?(): Promise<boolean>;
}

/**
 * A file to queue: its absolute url, what it is (the notification says), its size and where it is installed. `whole`:
 * (T912) a data file — fetched whole by `fetch` (its body may come gzip or decoded, so its length is not known ahead).
 */
export interface BgItem { url: string; file: string; bytes: number; path: string; whole?: boolean;
  /** (T1697) a patch's whole archive: downloaded by the install only when the patch could not be used. Never queued from the
   *  list, but its job is this release's, so the next launch's list leaves it alone */
  instead?: string }

/** The notification's second line for a file ("Map of the waters · 185 MB"). */
function noteFor(file: string | undefined, bytes: number): { title: string; text: string } {
  const W = DOWNLOAD_NOTE_WORDS;
  const what = (file && (W.files as Record<string, string>)[file]) || W.other;
  return { title: W.title, text: W.text(what, bytes) };
}

/** The downloader's file name for a url: its last segment and size (two releases never share one). */
const nameFor = (url: string, bytes: number) =>
  `${(url.split("?")[0]!.split("/").pop() || "file").replace(/[^A-Za-z0-9._-]/g, "_")}-${bytes}`;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * (T756) Does a job queued under one mobile-data rule serve the rule now asked? The same rule does. So does a Wi-Fi-only
 * job that is running when mobile data is allowed (it is downloading on an unmetered network), or that already has
 * bytes (a pause between tries must not throw them away: `fill` queues it again only if it stays paused, T756). A job
 * that allows mobile data never serves "Wi-Fi only", and a Wi-Fi-only job with nothing down yet does not serve "use
 * mobile data" (nothing is lost by queueing it again).
 */
const serves = (job: BgJob, allowMetered: boolean) =>
  job.metered === allowMetered || (allowMetered && !job.metered && (job.status === "running" || job.bytes > 0));

/** (T1109) Why a download has no new bytes: parked by the system, no network at all, or held for Wi-Fi. */
export type WaitWhy = "stopped" | "offline" | "wifi";
/** (T1109) A file on its way, as the download screen says it. `again`: it began again from zero and has not caught up with what it had. */
export interface FileState { bytes: number; wait: WaitWhy | null; again: boolean }

export interface Background {
  /** (T1109) The file at `url` while `fill` or `fetch` waits on its job; null: neither does. */
  state(url: string): FileState | null;
  /** (T1109) The reader's "Try again now": every followed job that waits is queued again from zero, by its own `follow`; a small data file
   *  the system had paused before its turn is, if it still is when its turn comes (a big one keeps its bytes). `online`: the phone has a
   *  network, so a job the system still says has none (Android's 2) is one of them; with none, such a job is left as it is. */
  tryNow(online: boolean): Promise<void>;
  /** Enqueue every file not yet in place; `metered`: may they use mobile data (false: they wait for Wi-Fi). `fresh`: this phone's storage
   *  knows of no download under way, so a job whose file is missing was left by a cleared app (`orphaned`). */
  queue(items: BgItem[], metered: boolean, fresh?: boolean): Promise<void>;
  /** The `PartFill` that waits on (or starts) a file's job and claims it onto the `.part`. */
  fill: PartFill;
  /** (T912) A data file's verified bytes, from its system job (queued now when it was not); (T1310) never in the app. */
  fetch(url: string, expect: { bytes: number; sha256: string }): Promise<Uint8Array>;
  /** (T2091) The same two for a start with no signal: a finished job's file, or an error; nothing is queued or waited on. */
  finished: Pick<Background, "fill" | "fetch">;
  /** (T2119) The release whose files are here was taken back: every download no install is on is removed, with its file. */
  forget(): Promise<void>;
}

/**
 * (T760) Android's DownloadManager reasons for a PAUSED job that are honest waits for a network
 * (`DownloadManager.PAUSED_WAITING_FOR_NETWORK` = 2, `PAUSED_QUEUED_FOR_WIFI` = 3; the module passes `COLUMN_REASON`
 * through as is). Such a job is never "stuck": it starts by itself when the network it needs is up.
 * `PAUSED_WAITING_TO_RETRY` (1) and `PAUSED_UNKNOWN` (4) are not.
 */
const NETWORK_WAITS: ReadonlySet<number> = new Set([2, 3]);

/**
 * (T760, iPhone) Is the job waiting for a network the platform says it may not use yet? Android says so on a PAUSED job
 * (its reasons 2 and 3). The iPhone's background session never pauses a job for that: a Wi-Fi-only task on mobile data
 * just sits, so the module reports it "pending" (nothing down yet) or "running" (bytes from before) with the same
 * reason (2: no network at all; 3: the network up is mobile data or a hotspot and the job is Wi-Fi only),
 * read from the phone's current network path. Such a job is waiting honestly, whatever its status word.
 */
const waitsForNetwork = (j: BgJob) =>
  (j.status === "pending" || j.status === "paused" || j.status === "running") && NETWORK_WAITS.has(j.reason);
/** (T2119) ... and is mobile data (or a hotspot) what the phone is on? With no network at all (2) nothing is won by queueing the job again. */
const waitsForWifi = (j: BgJob) => waitsForNetwork(j) && j.reason === 3;

/**
 * (T760) A job the system has parked and does not run again: pending, or paused, and NOT waiting for a network. (An
 * iPhone Wi-Fi-only job waiting on mobile data is "pending" with reason 3: before this it was parked, queued again twice
 * and the install failed "stuck" after half an hour.)
 */
const parked = (j: BgJob) => (j.status === "pending" || j.status === "paused") && !waitsForNetwork(j);

/** (T1109) Why the job waits, or null: it runs, it is done, or it is queued and has not begun (every download starts so: not "stopped"). */
export const waitOf = (j: BgJob): WaitWhy | null =>
  waitsForNetwork(j) ? (j.reason === 3 ? "wifi" : "offline") : parked(j) && (j.status === "paused" || j.bytes > 0) ? "stopped" : null;

/** What the log says a job is doing: "paused (reason 1)", "pending, waiting for a network (reason 3)", "running". */
const doing = (j: BgJob) => j.status === "paused" ? `paused (reason ${j.reason})`
  : waitsForNetwork(j) ? `${j.status}, waiting for a network (reason ${j.reason})` : j.status;

/** (T760) How long a job may sit pending, or paused not waiting for a network, with no new byte before it is queued again. */
const STUCK_MS = 10 * 60_000;
/** (T1109) How long a job that says it runs (or is queued) brings nothing before "Try again now" may throw it away. */
const QUIET_MS = 60_000;
/** (T760) How many times a file that does not move is queued again before the install fails (`INSTALL_WORDS.stuck`). */
const STUCK_TRIES = 2;

interface BackgroundOptions {
  /** how often a job is polled */
  pollMs?: number;
  /** how often a FAILED job (or one of the wrong size, or gone) is queued again before the install fails */
  tries?: number;
  /** (T756) how long a kept Wi-Fi-only job may sit paused while mobile data is allowed before it is queued to use it */
  wifiWaitMs?: number;
  /**
   * (T760) how long a job may sit pending, or paused for a reason that is not a wait for a network, with no new byte,
   * before it is removed and queued again. Ten minutes: the downloader's own back-off after read errors is believed to
   * wait up to ~8 minutes before a try, and a removed job's bytes are lost (it cannot be resumed).
   */
  stuckMs?: number;
  /** (T760) how many such re-queues of one file before the install fails */
  stuckTries?: number;
  /** (T1109) `QUIET_MS` */
  quietMs?: number;
}

export function background(bg: BackgroundNative, fs: PartFs & { uri(path: string): string; read(path: string): Promise<Uint8Array> },
                           o: BackgroundOptions = {}): Background {
  const pollMs = o.pollMs ?? 500, tries = o.tries ?? 4, wifiWaitMs = o.wifiWaitMs ?? 20_000;
  const stuckMs = o.stuckMs ?? STUCK_MS, stuckTries = o.stuckTries ?? STUCK_TRIES, quietMs = o.quietMs ?? QUIET_MS;
  /** what each url is (for a job started by `fill` itself: an update's file, or one whose job vanished) */
  const kinds = new Map<string, string>();
  /** (T912) the data files queued (`whole`), by url: where each is installed (its job is claimed beside it) */
  const wholes = new Map<string, string>();
  /** (T1310 review) the data files `fetch` claimed this session: their job is gone and the install writes them in place
   *  next; a hand-over in that window (`remeter`) must not queue them again (a download nothing would ever claim) */
  const taken = new Set<string>();
  /** (T1697) the urls `fill` and `fetch` are on now: the install's own downloads, whatever list `queue` is handed (a patch
   *  that could not be used is followed by its whole archive, which no list names) */
  const active = new Set<string>();
  /** (T1109) each followed file as last polled; `since`: when its job, bytes or wait last changed; `lost`: the most bytes thrown away when
   *  its job was queued again */
  interface Seen { id: number; bytes: number; wait: WaitWhy | null; since: number; lost: number }
  const states = new Map<string, Seen>();
  /** (T1109) the jobs the reader asked to try again (by id), as they were then: one that moved or changed since is left alone */
  const nudged = new Map<number, { bytes: number; wait: WaitWhy | null }>();
  const seen = (url: string, j: BgJob) => {
    const old = states.get(url), bytes = Math.max(0, j.bytes), w = waitOf(j), lost = old?.lost ?? 0;
    const same = old && old.id === j.id && old.bytes === bytes && old.wait === w;
    states.set(url, { id: j.id, bytes, wait: w, since: same ? old.since : clockNow(), lost: bytes >= lost ? 0 : lost });
  };
  /** (T1109) its job is gone or about to be, the bytes with it */
  const restarted = (url: string) => {
    const s = states.get(url);
    if (s) states.set(url, { ...s, id: -1, bytes: 0, wait: null, lost: Math.max(s.lost, s.bytes) });
  };
  /** the last mobile-data choice (`queue`'s); an update's job started by `fill` uses it too */
  let metered = true;

  /** `rule`: may it use mobile data (default: the last `queue`'s choice) */
  const enqueue = (url: string, bytes: number, rule = metered) => {
    const n = noteFor(kinds.get(url), bytes);
    return bg.enqueue(url, nameFor(url, bytes), n.title, n.text, rule);
  };

  /** (T1310) a file's job as `follow` tracks it: its id now, and how often it was queued again (never reset) */
  interface Followed { id: number; failures: number; requeued: number }

  /** A job that failed, vanished or brought the wrong bytes: queued again in the system, `tries` times, then thrown. */
  const failedAgain = async (url: string, st: Followed, bad: string, job: BgJob | null, total: number) => {
    if (!job) {
      // (T1310) gone because `queue` is re-queueing it (remove, then enqueue: two calls a poll can fall between): looked
      // at once more; the job it made is followed — no second download of the file, and no failure counted
      await wait(Math.max(pollMs, 250));
      const made = (await bg.jobs()).find((j) => j.url === url && j.status !== "failed" && j.id !== st.id) ?? null;
      if (made) { st.id = made.id; console.info(`[download] ${url}: queued again meanwhile; following that download`); return; }
    }
    if (++st.failures > tries) throw new Error(`${url}: the download ${bad}`);
    console.warn(`[download] ${url}: the download ${bad}; queued again (${st.failures})`);
    if (job) await bg.remove(job.id);
    await wait(1500 * 2 ** (st.failures - 1));
    // (T1697) the reader may have allowed mobile data during that wait (`remeter`, so `queue`): the download it made is
    // followed, never a second one of the same file beside it
    const made = (await bg.jobs()).find((j) => j.url === url && j.id !== st.id && j.status !== "failed" && !stale(j)) ?? null;
    if (made) console.info(`[download] ${url}: queued again meanwhile; following that download`);
    st.id = made ? made.id : await enqueue(url, total);
  };

  /**
   * (T1310) THE ONE WAIT ON A SYSTEM JOB, for a big file (`fill`) and a data file (`fetch`) alike: polls it until it is
   * done (not claimed). `exact`: its size is checked against `total` (a big file; a data file may come gzip or decoded).
   * A failed, gone or wrong-size job is queued again (`failedAgain`); (T756) a Wi-Fi-only job that waits while mobile data
   * is allowed is queued to use it; (T760) one parked with no new byte for `stuckMs` is queued again, `stuckTries` times,
   * then the install fails with the reader's words. Never an in-app download.
   */
  const follow = async (url: string, st: Followed, total: number, exact: boolean, onBytes?: (n: number) => void) => {
    let said = "", pausedAt = 0;
    // (T760) when the job's byte count last changed (or it was queued, or stopped honestly waiting)
    let movedAt = clockNow(), lastBytes = -1;
    for (;;) {
      const all = await bg.jobs();
      let job = all.find((j) => j.id === st.id) ?? null;
      // (T1310) `queue` handed the file to the system again under another mobile-data rule (the reader opted in while it
      // waited for Wi-Fi, `Booted.remeter`): its old job is gone and a new one has its url — followed, never counted as a
      // failure nor queued a second time
      const again = job ? null : all.find((j) => j.url === url && j.status !== "failed") ?? null;
      if (again) {
        console.info(`[download] ${url}: queued again under the new mobile-data rule; following that download`);
        restarted(url);
        st.id = again.id; job = again; said = ""; pausedAt = 0; movedAt = clockNow(); lastBytes = -1;
      }
      const bad = !job ? "is gone" : job.status === "failed" ? `failed (reason ${job.reason})`
        : exact && job.total > 0 && job.total !== total ? `is ${job.total} bytes, the manifest says ${total}`
        : exact && job.status === "done" && job.bytes !== total ? `ended at ${job.bytes} of ${total} bytes`
        : stale(job) ? "finished, but its file is gone (the app's data was cleared)" : null;
      if (bad) {
        // failed, the wrong size, or cancelled from the system's Downloads: queued again, a few times
        restarted(url);
        await failedAgain(url, st, bad, job, total);
        said = ""; pausedAt = 0; movedAt = clockNow(); lastBytes = -1;
        continue;
      }
      if (job!.status === "done") return;
      seen(url, job!);
      onBytes?.(Math.max(0, job!.bytes));
      // (T1109) the reader's "Try again now": the system has no way to run a waiting job early, so it is queued again
      const asked = nudged.get(job!.id);
      nudged.delete(job!.id);
      if (asked && Math.max(0, job!.bytes) === asked.bytes && waitOf(job!) === asked.wait) {
        console.info(`[download] ${url}: ${doing(job!)} at ${Math.max(0, job!.bytes)} of ${total} bytes; the reader asked to try again: queued again from zero`);
        await bg.remove(job!.id);
        restarted(url);
        st.id = await enqueue(url, total);
        pausedAt = 0; said = ""; movedAt = clockNow(); lastBytes = -1;
        continue;
      }
      // (T756) a Wi-Fi-only job (kept by `queue` because it was running) that now waits, while mobile data is allowed
      // (Android: paused; the iPhone: any status with a network-wait reason)
      // (T2119) only while mobile data is up: 20 s with no signal at all threw away 100 of 118 MB
      if (waitsForWifi(job!) && !job!.metered && metered) {
        pausedAt ||= clockNow();
        if (clockNow() - pausedAt >= wifiWaitMs) {
          console.info(`[download] ${url}: a Wi-Fi-only download ${doing(job!)} at ${job!.bytes} of ${total} bytes while mobile data is allowed; queued again to use it`);
          await bg.remove(job!.id);
          restarted(url);
          st.id = await enqueue(url, total);
          pausedAt = 0; said = ""; movedAt = clockNow(); lastBytes = -1;
          continue;
        }
      } else pausedAt = 0;
      // (T760) a job the system has parked and does not run again (a stale row a cleared app adopted, a deferred job,
      // the downloader's own back-off gone quiet): pending, or paused for a reason that is not a wait for a network,
      // with no new byte for `stuckMs`: removed and queued again (its bytes are lost: a removed job cannot be resumed);
      // `stuckTries` times, then the install fails with the reader's words, never an endless wait (W46). (T919 d) A job
      // cut part way (paused "waiting to retry") is waited on meanwhile: the system resumes it by Range.
      if (!parked(job!) || job!.bytes !== lastBytes) { lastBytes = job!.bytes; movedAt = clockNow(); }
      else if (clockNow() - movedAt >= stuckMs) {
        const still = `not moved for ${Math.round((clockNow() - movedAt) / 1000)} s (${job!.status}, reason ${job!.reason}, ${Math.max(0, job!.bytes)} of ${total} bytes)`;
        if (++st.requeued > stuckTries) {
          console.warn(`[download] ${url}: ${still} after ${stuckTries} times queued again; the install fails`);
          throw new Error(INSTALL_WORDS.stuck);
        }
        console.info(`[download] ${url}: ${still}; removed and queued again from zero (${st.requeued} of ${stuckTries}): the system cannot resume a removed download, those bytes are lost`);
        await bg.remove(job!.id);
        restarted(url);
        st.id = await enqueue(url, total);
        said = ""; movedAt = clockNow(); lastBytes = -1;
        continue;
      }
      const now = doing(job!);
      if (now !== said) { console.info(`[download] ${url}: ${now}, ${job!.bytes} of ${total} bytes`); said = now; }
      await wait(pollMs);
    }
  };

  /** (T1697) `url` is the install's own download for as long as `work` is on it (`queue` leaves its job alone). */
  const during = async <T>(url: string, work: () => Promise<T>): Promise<T> => {
    active.add(url);
    try { return await work(); } finally { active.delete(url); states.delete(url); }
  };

  /**
   * (T2119) A DATA FILE CLAIMED AND NOT YET INSTALLED: the system has forgotten the job, and the install writes the file in place only once it is
   * unpacked and checked. It stays beside its place until then (`fetchInto` removes it): the app ended in between used to lose it, and a
   * start with no signal went back to the old rules for one small file. Its verified bytes; null: none here, or not the manifest's (removed).
   */
  const claimed = async (url: string, at: string, expect: { bytes: number; sha256: string }): Promise<Uint8Array | null> => {
    if (await fs.size(at) === 0) return null;
    try { return await verifyAsync(url, await fs.read(at), expect); }
    catch (e) { reportFailure(e); await fs.remove(at); return null; }
  };

  /** (T2091) `url`'s finished job, its file claimed onto `to`. */
  const claimDone = async (url: string, to: string) => {
    const job = (await bg.jobs()).find((j) => j.url === url && j.status === "done" && !stale(j));
    if (!job) throw new Error(`${url}: not finished on this device, and there is no signal`);
    await bg.claim(job.id, fs.uri(to));
  };

  return {
    state: (url) => {
      const s = states.get(url);
      return s ? { bytes: s.bytes, wait: s.wait, again: s.lost > 0 } : null;
    },
    tryNow: async (online) => {
      // only marked here: each job is thrown away by the one loop that follows it (`follow`), on a fresh look, never from this list
      const here = [...states.values()].filter((s) => s.id >= 0);
      const waiting = here.filter((s) => s.wait === "stopped" || (s.wait === "wifi" && metered) || (s.wait === "offline" && online));
      // none said to wait: the ones that say they run and have brought nothing for a while
      for (const s of waiting.length ? waiting : here.filter((x) => x.wait === null && clockNow() - x.since >= quietMs)) nudged.set(s.id, s);
      for (const j of await bg.jobs())
        if (wholes.has(j.url) && !active.has(j.url) && j.status === "paused" && waitOf(j) === "stopped") nudged.set(j.id, { bytes: Math.max(0, j.bytes), wait: "stopped" });
    },
    finished: {
      fill: (url, part, _have, total, onBytes, onRewrite) => during(url, async () => {
        onRewrite?.();
        await claimDone(url, part);
        onBytes?.(total);
      }),
      fetch: (url, expect) => during(url, async () => {
        const at = claimedPath(storePath(expect.sha256));
        const left = await claimed(url, at, expect);
        if (left) return left;
        await claimDone(url, at);
        try { return await verifyAsync(url, await fs.read(at), expect); }
        catch (e) { await fs.remove(at); throw e; }
      }),
    },

    async forget() {
      for (const j of await bg.jobs()) {
        if (active.has(j.url)) continue;
        console.info(`[download] ${j.url}: of a release the server took back (${j.status}, ${Math.max(0, j.bytes)} bytes); removed`);
        await bg.remove(j.id);
      }
    },

    async queue(items, allowMetered, fresh = false) {
      const jobs = await bg.jobs();
      // (T1697) a download no file of this set asks for is of a release that was skipped (the app was closed while it came
      // down, and a newer one is out): removed with its file. Only a release's files are this downloader's
      const asked = new Set(items.map((it) => it.url)), instead = new Set(items.flatMap((it) => it.instead ?? []));
      for (const j of jobs) {
        if (asked.has(j.url) || active.has(j.url)) continue;
        // the whole archive a patch fell back to before the app was closed: up to 185 MB, never fetched twice. One queued
        // under a rule that no longer serves goes: the install queues it again under today's
        if (instead.has(j.url) && j.status !== "failed" && !stale(j) && (j.status === "done" || serves(j, allowMetered))) continue;
        console.info(`[download] ${j.url}: of a release no longer asked for (${j.status}, ${Math.max(0, j.bytes)} bytes); removed`);
        await bg.remove(j.id);
      }
      for (const it of items) {
        kinds.set(it.url, it.file);
        if (it.whole) wholes.set(it.url, it.path);
        const job = jobs.find((j) => j.url === it.url) ?? null;
        if (job?.status === "done" && !stale(job)) continue;                      // claimed when the install reaches it
        if (await fs.size(it.path) === it.bytes) continue;                        // in place (verified by the install)
        // (T2119) claimed before the app was ended: the install takes it from there (`fetch` checks it; a bad one is queued then)
        if (it.whole && (!job || stale(job)) && await fs.size(claimedPath(it.path)) > 0) { if (job) await bg.remove(job.id); continue; }
        if (it.whole && !job && taken.has(it.url)) continue;                      // claimed by `fetch`, being written
        const partBytes = !it.whole && !job ? await fs.size(`${it.path}.part`) : 0;
        // (T1310 review) a WHOLE .part with no job is a claimed file the install has not yet hashed and renamed (the app
        // was killed, or `remeter` came, in that window): in place, never downloaded again (the install verifies it; a
        // job queued now would be followed by nothing and left in the downloader's folder)
        if (partBytes === it.bytes) continue;
        // (T1310) an older app's .part with no job is queued here like any other file (its bytes are not resumed in the
        // app: `fill` follows the job and the job's file replaces the .part), so closing the app now still downloads it
        if (partBytes > 0)
          console.info(`[download] ${it.url}: a .part of ${partBytes} bytes with no system download (an older app's); queued in the system download manager from zero`);
        // (T1109) only before the install is on it: a job `follow` waits on is `follow`'s
        const lost = fresh && !!job && orphaned(job) && !active.has(it.url);
        if (job && job.status !== "failed" && !stale(job) && !lost && serves(job, allowMetered)) continue;
        if (job) {
          // (T756 / T760, W46) never a silent restart: what is thrown away, and why (the bench reads this line)
          const why = job.status === "failed" ? `it failed (reason ${job.reason})`
            : stale(job) ? "it finished, but its file is gone (the app's data was cleared)"
            : lost ? "its file is gone (the app's data was cleared)"
            : `it was queued ${job.metered ? "to use mobile data" : "for Wi-Fi only"} and ${allowMetered ? "mobile data is now allowed" : "Wi-Fi only is now asked"}`;
          console.info(`[download] ${it.url}: queued again from zero (was ${job.status}, ${Math.max(0, job.bytes)} of ${it.bytes} bytes): ${why}`);
          await bg.remove(job.id);
        }
        await enqueue(it.url, it.bytes, allowMetered);
      }
      // (T1310) the rule `follow` keeps to (T756) moves only once every file is queued under it: a queue that throws part
      // way leaves the earlier rule, as the service's own state does
      metered = allowMetered;
    },

    fill: (url, part, have, total, onBytes, onRewrite) => during(url, async () => {
      const first = (await bg.jobs()).find((j) => j.url === url) ?? null;
      // (T1310) ONE PATH: a .part an older app left with no job (and not queued: a build without `queue` first) is not
      // resumed in the app; the system downloads it whole
      if (!first && have > 0) console.info(`[download] ${url}: a .part of ${have} bytes with no system download; queued in the system download manager from zero`);
      onRewrite?.();                                         // the job's file replaces whatever is in the .part
      const st: Followed = { id: first?.id ?? await enqueue(url, total), failures: 0, requeued: 0 };
      await follow(url, st, total, true, onBytes);
      await bg.claim(st.id, fs.uri(part));
      onBytes?.(total);
      console.info(`[download] ${url}: done (system download manager), ${total} bytes`);
    }),

    fetch: (url, expect) => during(url, async () => {
      // (T1310) ONE PATH: a data file is the system's download whether or not it was queued before the install (a held
      // copy the install could not use is queued now); every trouble is queued again in the system, then fails with words
      const to = wholes.get(url) ?? `release/${nameFor(url, expect.bytes)}`;
      const at = claimedPath(to);
      const left = await claimed(url, at, expect);
      if (left) return left;
      const job = (await bg.jobs()).find((j) => j.url === url) ?? null;
      if (!job) console.info(`[download] ${url}: not queued before the install; queued now (system download manager)`);
      const st: Followed = { id: job?.id ?? await enqueue(url, expect.bytes), failures: 0, requeued: 0 };
      for (;;) {
        // its size is not checked against the job's: the body may come gzip or decoded (verified below, either way)
        await follow(url, st, expect.bytes, false);
        await bg.claim(st.id, fs.uri(at));                      // claimed: the system has forgotten it
        taken.add(url);
        try {
          const raw = await verifyAsync(url, await fs.read(at), expect);
          if (!wholes.has(url)) await fs.remove(at);            // not beside its place: the install does not know it
          console.info(`[download] ${url}: done (system download manager), ${expect.bytes} bytes`);
          return raw;
        } catch (e) {
          // not the manifest's bytes (or a gzip body cut short): reported, and queued again in the system (`tries`)
          reportFailure(e);
          await fs.remove(at);
          restarted(url);
          const why = e instanceof VerifyError ? e.message : `it would not unpack: ${e instanceof Error ? e.message : String(e)}`;
          await failedAgain(url, st, `brought other bytes (${why})`, null, expect.bytes);
        }
      }
    }),
  };
}
