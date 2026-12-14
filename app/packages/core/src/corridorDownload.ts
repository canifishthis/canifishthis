/**
 * (T1549, owner 2026-12-13: "when you click download ... it should stay on the download page and show a bar showing the
 * download happening") THE SAVE WINDOW'S DOWNLOAD VIEW and its space bar: what the window says while a corridor downloads
 * (running, waiting for Wi-Fi, done, failed), the plain words for why a download failed, and the phone-space bar with this
 * save marked on it. Core decides; the native files draw. A phone's only (corridors never ship on the web).
 */
import type { Corridor } from "./corridors";
import { corridorRoom, corridorRoomWords, sizeWords, type CorridorEstimate } from "./corridorSave";

export type DownloadView = "running" | "waiting" | "done" | "failed";

export const CORRIDOR_DOWNLOAD_WORDS = {
  running: (name: string) => `Downloading ${name}`,
  waiting: "Waiting for Wi-Fi",
  done: (name: string) => `${name} is saved`,
  failed: "The download stopped",
  /** under a running download: closing the window does not stop it */
  stay: "You can close this window. The download goes on.",
  waitingNote: "It goes on when you are on Wi-Fi again.",
  doneNote: "You can use it with no internet.",
  /** the size is our own estimate, not the map engine's */
  estimate: "The full size is our estimate.",
  /** iPhone only: the engine stops when the app is closed */
  ios: "On iPhone the download goes on when you open the app again.",
  failedNote: "We got a report of this problem.",
  cancel: "Cancel download",
  close: "Close",
  done_: "Done",
  /** "42% · 18 of 43 MB" */
  line: (pct: number, ofSize: string) => `${pct}% · ${ofSize}`,
  /** a bare size when the total is not known yet: "18 MB so far" */
  soFar: (size: string) => `${size} so far`,
  doneLine: (size: string) => `100% · ${size}`,
} as const;

/** Why a download failed, in plain words, from the engine's error name or message (never its raw text). */
export const CORRIDOR_FAIL_WORDS = {
  diskFull: "The phone is full. Free some space, then try again.",
  tooMany: "There is no room for more satellite. Remove some in More, Offline maps.",
  noNet: "The connection stopped. Check it, then try again.",
  other: "Something went wrong. Try again in a minute.",
} as const;

export function downloadFailWords(message: string | null | undefined): string {
  const m = message ?? "";
  if (/DISK_FULL|disk.?full|no space left/i.test(m)) return CORRIDOR_FAIL_WORDS.diskFull;
  if (/TILE_COUNT_EXCEEDED|tile.?count|tile packs|exceed/i.test(m)) return CORRIDOR_FAIL_WORDS.tooMany;
  if (/PARTIAL_LOAD|network|offline|timed? ?out|unreachable|connection/i.test(m)) return CORRIDOR_FAIL_WORDS.noNet;
  return CORRIDOR_FAIL_WORDS.other;
}

/** "18 of 43 MB": both in the unit of the total (GB from 1,000 MB), whole MB from 10 MB, else one decimal. */
export function ofWords(done: number, total: number): string {
  const gb = total >= 1e9, unit = gb ? 1e9 : 1e6, dp = gb || total < 10e6 ? 1 : 0;
  return `${(done / unit).toFixed(dp)} of ${(total / unit).toFixed(dp)} ${gb ? "GB" : "MB"}`;
}

export interface CorridorDownloadVM {
  readonly view: DownloadView;
  readonly head: string;
  /** "42% · 18 of 43 MB"; null: nothing to count (failed) */
  readonly line: string | null;
  /** the bar's fill, 0-1 */
  readonly share: number;
  /** the whole-number percent */
  readonly pct: number;
  /** the line under it (closing, Wi-Fi, done, or why it failed) */
  readonly note: string;
  /** a second small line: the estimate (running), the iPhone's (iOS running or waiting), the report (failed) */
  readonly small: readonly string[];
  /** the buttons: Cancel while it goes (and while it waits), else only Close / Done */
  readonly cancel: string | null;
  readonly close: string;
}

/** The download view of a corridor in the store (null: gone). `failure` is the engine's error text, kept by the saver. */
export function corridorDownloadVM(c: Corridor, o: { ios: boolean; failure?: string | null }): CorridorDownloadVM {
  const W = CORRIDOR_DOWNLOAD_WORDS;
  const share = c.state === "kept" ? 1 : Math.max(0, Math.min(1, c.progress ?? 0));
  const pct = Math.round(share * 100);
  const total = c.of !== null && c.of > 0 ? c.of : null;
  // done bytes: the engine's own count, never past the estimate (the estimate is ours, and the engine's total may differ)
  const doneB = c.bytes ?? 0;
  const ofSize = total === null ? W.soFar(sizeWords(doneB)) : ofWords(Math.min(doneB, total), total);
  const going = c.state === "downloading" || c.state === "waiting-wifi";
  if (c.state === "failed")
    return { view: "failed", head: W.failed, line: null, share, pct, note: downloadFailWords(o.failure), small: [W.failedNote],
             cancel: null, close: W.close };
  if (c.state === "kept")
    return { view: "done", head: W.done(c.name), line: W.doneLine(sizeWords(c.bytes ?? total ?? 0)), share: 1, pct: 100, note: W.doneNote,
             small: [], cancel: null, close: W.done_ };
  const waiting = c.state === "waiting-wifi";
  return { view: waiting ? "waiting" : "running", head: waiting ? W.waiting : W.running(c.name), line: W.line(pct, ofSize), share, pct,
           note: waiting ? W.waitingNote : W.stay,
           small: [...(total === null || !going ? [] : [W.estimate]), ...(o.ios ? [W.ios] : [])],
           cancel: W.cancel, close: W.close };
}

// ---- the space bar ----------------------------------------------------------------------------------------------------

export const CORRIDOR_SPACE_WORDS = {
  used: (size: string) => `Used: ${size}`,
  save: (size: string) => `This save: ${size}`,
  free: (size: string) => `Free after: ${size}`,
  /** B: the bar is the free space; the mark is this save */
  ofFree: (save: string, free: string) => `${save} of ${free} free`,
  satellite: (pct: number) => `Satellite space: ${pct}% used`,
  satelliteAfter: (pct: number) => `Satellite space after this save: ${pct}% used`,
  phoneHead: "Phone",
  satelliteHead: "Satellite space",
  saveHead: "This save",
  freeHead: "Free after",
  /** the Download button's refusal, when this save would pass Mapbox's limit */
  past: "This save is more than the satellite space left. Remove some satellite first.",
} as const;

export interface CorridorSpaceVM {
  /** shares of the phone's whole storage, 0-1: what others use, this save, the rest (null: the phone's size is unknown) */
  readonly phone: { readonly used: number; readonly save: number; readonly free: number } | null;
  /** this save's share of what is free now (B's bar) */
  readonly ofFree: number | null;
  readonly keys: { readonly used: string; readonly save: string; readonly free: string; readonly saveSize: string; readonly freeSize: string } | null;
  readonly ofFreeLine: string | null;
  /** the satellite space (Mapbox's 750 tile packs): before this save, and with it */
  readonly packs: { readonly before: number; readonly after: number; readonly line: string; readonly near: boolean; readonly past: boolean };
}

/** The window's space bar: the phone's storage with this save marked, and Mapbox's pack limit with it. */
export function corridorSpaceVM(o: { total: number | null; free: number | null; held: readonly Corridor[];
                                     adding: CorridorEstimate | null }): CorridorSpaceVM {
  const W = CORRIDOR_SPACE_WORDS;
  const bytes = o.adding?.bytes ?? null;
  const before = corridorRoom(o.held, null), after = corridorRoom(o.held, o.adding);
  const near = corridorRoomWords(after).near !== null;
  const packs = { before: before.share, after: after.share, near, past: !!o.adding?.full,
                  line: W.satelliteAfter(Math.max(after.used > 0 ? 1 : 0, Math.round(after.share * 100))) };
  if (bytes === null || o.free === null) return { phone: null, ofFree: null, keys: null, ofFreeLine: null, packs };
  const ofFree = o.free > 0 ? Math.min(1, bytes / o.free) : 1;
  const saveSize = sizeWords(bytes), freeSize = sizeWords(Math.max(0, o.free - bytes));
  const keys = { save: W.save(saveSize), free: W.free(freeSize), saveSize, freeSize,
                 used: o.total === null ? "" : W.used(sizeWords(Math.max(0, o.total - o.free))) };
  const phone = o.total === null || o.total <= 0 ? null
    : { used: Math.max(0, o.total - o.free) / o.total, save: Math.min(1, bytes / o.total), free: Math.max(0, o.free - bytes) / o.total };
  return { phone, ofFree, keys, ofFreeLine: W.ofFree(sizeWords(bytes), sizeWords(o.free)), packs };
}
