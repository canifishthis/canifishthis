/**
 * START-UP AND FIRST-RUN WORDS (P11): what the app says while it reads the manifest, installs a release (native, first
 * run) and decodes paint. Composed here so a test pins the finished string (AGENTS 33) and no screen types its own.
 */
import { isEnvironment } from "./failure";
import { netBanner, NET_WORDS, type LowWhy } from "./net";
import { RULE_BOOK } from "./sourceNames";

export const INSTALL_WORDS = {
  failed: "The map data could not be loaded.",
  firstRunOffline: "The first start needs a connection: the map and regulations download once, then work offline.",
  wifi: "Wi-Fi recommended.",
  /** (T262) a first start that failed for any other reason (the exception itself is a developer's, never shown) */
  again: "Check the connection and try again. What has downloaded is kept.",
  retry: "Try again",
  /** (T1928) the start has waited long on a slow line; also under the website's opening picture (tools/web-shell.mjs `SLOW_WORDS`) */
  slow: "The connection is slow.",
  /** (T180) under a failed start, for a developer: the local tile server serves the release */
  serve: "Run `pnpm tiles` to serve the release.",
  /**
   * (T760) a big file the system's downloader would not move, queued again and again: the first start fails with this
   * (the error's message, so the failed screen says it with its Retry)
   */
  stuck: "A file would not download after several tries. Check your connection, then tap Try again.",
  /**
   * (T845) the server's data is in a format this app does not read (`readsRelease`: a release older than the app, or a
   * newer one not stamped for it): nothing this app reads is on the phone, so the start stops and says so plainly
   */
  unreadable: "This version of the app can't read the data on the server yet. Try again later, or check for an app update.",
} as const;

/**
 * (T262 / T760) What a failed first start says above its Retry: the stuck download's own sentence, the first-run-offline
 * words, or "check the connection". (An app too old for the release is the caller's: it shows its own prompt, no Retry.)
 */
export function failedStartLine(message: string, firstRunOffline: boolean): string {
  if (message === INSTALL_WORDS.stuck) return INSTALL_WORDS.stuck;
  return firstRunOffline ? INSTALL_WORDS.firstRunOffline : INSTALL_WORDS.again;
}

/**
 * (T760) Does a failed first start begin again by itself (the app does so twice before it shows the failure)? Not the
 * stuck download: the download layer already queued that file again, and every automatic restart would begin its
 * ten-minute waits over, so the reader's words would take an hour and a half to show instead of half an hour.
 */
export function restartsByItself(message: string): boolean {
  return message !== INSTALL_WORDS.stuck;
}

/**
 * (T760, owner 2026-11-15 "keep trying by itself") Once a failed first start is ON SCREEN (its words and Try again), does
 * the app also try again by itself, about once a minute, so the install finishes without a tap when the line is back?
 * Only for a failure that is the CONNECTION's: the manifest could not be read on a first run (`firstRunOffline`), or the
 * error is the environment's (core `isEnvironment`: offline, a dropped or timed-out line, as `@app/data`'s NetError marks
 * every kind but an HTTP answer). Never the stuck download (`INSTALL_WORDS.stuck`: the download layer already queued that
 * file again; the reader is asked to check and tap), never an app too old for the release, never a file that failed its
 * check (a sha or size mismatch, a set that would not open), never an HTTP refusal, never an unknown error: those would
 * fail the same way every minute.
 */
export function keepsTryingByItself(error: unknown, firstRunOffline: boolean): boolean {
  if (error instanceof Error && error.message === INSTALL_WORDS.stuck) return false;
  return firstRunOffline || isEnvironment(error);
}

const STAGES: Readonly<Record<string, string>> = {
  manifest: "Checking for the latest regulations…",
  wifi: "Waiting for Wi-Fi",
  install: "Downloading the map and regulations for offline use",
  paint: "Opening the map…",
  fonts: "Loading type…",
};

/**
 * (T746) WHILE A DOWNLOADED DATA RELEASE IS PUT IN USE (owner 2026-11-14: "a loading icon with text like splash so it
 * doesnt looking like it is frozen"; 2026-11-15: "can we do more fish puns here that are directed at this ?"): the line
 * under the loading fish, on the curtain over the app and on the boot screen of a start that applies one. A fish pun
 * that still says plainly what is happening; ONE per release, picked by `applyLine`. `failed`: an apply that did not go
 * through (plain; the app keeps the data it had).
 */
export const APPLY_WORDS = {
  lines: [
    "Reeling in the new regulations…",
    "Netting the latest regulations…",
    "Landing the new regulations…",
    "Tying on the new regulations…",
    "Casting the new regulations into place…",
  ],
  failed: "The app could not install the new regulations. The app is still using the old data.",
  ok: "OK",
} as const;

/**
 * (T746) The line for applying the release `release` (its `data_release` id): the id hashed (FNV-1a, 32-bit) to one of
 * `APPLY_WORDS.lines`. Picked by the release, never at random, so one apply says one line from start to end, the boot
 * screen says the same for the same release on every launch that opens it, and a test is deterministic. No id
 * (not known): the first line.
 */
export function applyLine(release: string | null | undefined): string {
  const lines = APPLY_WORDS.lines;
  if (!release) return lines[0];
  let h = 0x811c9dc5;
  for (let i = 0; i < release.length; i += 1) {
    h ^= release.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return lines[h % lines.length]!;
}

/** The line for a start-up stage; an unknown stage says nothing rather than something made up. */
export function startStage(stage: string): string {
  return STAGES[stage] ?? "";
}

/** Megabytes to one decimal, thousands grouped — by hand: an engine's Intl is not something core may count on. */
const mb = (bytes: number) => {
  const [whole, tenth] = (bytes / 1_000_000).toFixed(1).split(".");
  return `${whole!.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${tenth}`;
};

/** (T238) a size in words: "1.2 MB" */
export const megabytes = (bytes: number): string => `${mb(bytes)} MB`;

const NO_SPACE = "Not enough free space";
/** (T1763) an error whose message is `spaceLine`'s: already in the reader's words, on every screen that shows one */
export const isSpaceLine = (message: string): boolean => message.startsWith(`${NO_SPACE}: `);

/**
 * (T722 F9) A RELEASE DOWNLOAD THAT WILL NOT FIT, said before anything downloads (both platforms, the first install and
 * an update): how much it still needs and how much the phone has free. Without it a full disk failed as "Check the
 * connection".
 */
export function spaceLine(need: number, free: number): string {
  return `${NO_SPACE}: the download needs about ${megabytes(need)} and this phone has ${megabytes(free)} free. `
    + "Free up some space and try again.";
}

/** (T272) The download's share done, 0..1 (the first bar). */
export function downloadFraction(p: { bytes: number; of: number }): number {
  return p.of > 0 ? Math.min(1, Math.max(0, p.bytes / p.of)) : 0;
}

/**
 * (T272) THE SECOND STAGE of a first install: after the last byte, the files are checked (sha256 of the map files),
 * the map's labels and symbols placed, and the set opened. Its own bar and words, so a bar never sits at 100 % with
 * nothing moving.
 */
export const SETUP_WORDS = {
  title: "Setting up on this device",
  verify: "Checking the downloaded files",
  assets: "Fetching the map's labels and symbols",
  open: "Opening the map",
} as const;

export interface SetupStep { step: "verify" | "assets" | "open"; done: number; of: number }

/** Where each step sits on the second bar (by its measured share of the wait on the emulator, T272: the map assets now load beside the download). */
const SETUP_SPAN: Readonly<Record<SetupStep["step"], readonly [number, number]>> = {
  verify: [0, 0.85], assets: [0.85, 0.95], open: [0.95, 1],
};

/** (T272) The second bar's share done, 0..1: the step's span, filled by its own count. */
export function setupFraction(s: SetupStep): number {
  const [a, b] = SETUP_SPAN[s.step];
  const f = s.of > 0 ? Math.min(1, Math.max(0, s.done / s.of)) : 1;
  return a + (b - a) * f;
}

/** (T272) "Checking the downloaded files · 62 %" */
export function setupLine(s: SetupStep): string {
  return `${SETUP_WORDS[s.step]} · ${Math.floor(setupFraction(s) * 100)} %`;
}

/** "12.5 of 1,461.2 MB downloaded"; nothing when nothing is fetched (an update that only copies held files). */
export function installLine(p: { bytes: number; of: number }): string {
  return p.of > 0 ? `${mb(p.bytes)} of ${mb(p.of)} MB downloaded` : "";
}

/**
 * (T1109, owner 2026-12-29 "Can we make the download more transparent", his pick C) THE FIRST DOWNLOAD, SAID: how much is left, why it
 * does not move, that a file began again, and the four parts in a list that opens.
 */
export const DOWNLOAD_WORDS = {
  left: (bytes: number) => `${megabytes(bytes)} left`,
  stopped: "The download stopped. The app will try again by itself.",
  offline: "No signal. The download continues when the signal is back.",
  again: (what: string) => `${what} did not finish. It is downloading again.`,
  tryNow: "Try again now",
  details: "What is downloading",
  part: { done: "Done", run: "Downloading", again: "Downloading again", stopped: "Stopped", wifi: "Waiting for Wi-Fi" },
} as const;

/** One of the four parts (`DOWNLOAD_NOTE_WORDS.files` names it). `wait`: why it has no new bytes, as the system says it. */
export interface DownloadPart {
  kind: "tiles" | "basemap" | "synopsis" | "data"; had: number; of: number; wait: "stopped" | "offline" | "wifi" | null; again: boolean;
}
/** `still`: nothing came for a while and the system says why; `stillLong`: for a minute, whatever it says. */
interface DownloadMoving { offline: boolean; still: boolean; stillLong: boolean }

/** What the whole download does now. "wifi" and "stopped" have a button; "run" says nothing. */
export function downloadNow(parts: readonly DownloadPart[], m: DownloadMoving): { kind: "run" | "again" | "stopped" | "offline" | "wifi"; line: string | null } {
  const waits = new Set(parts.map((p) => p.wait));
  // the phone's own word: Android may still say "no network" of a file while there is one (`tryNow`), then a minute of it is "stopped"
  if (m.still && m.offline) return { kind: "offline", line: DOWNLOAD_WORDS.offline };
  // a part that waits for Wi-Fi beside one that stopped: the button for mobile data starts both again
  if (m.still && waits.has("wifi")) return { kind: "wifi", line: null };
  if ((m.still && waits.has("stopped")) || m.stillLong) return { kind: "stopped", line: DOWNLOAD_WORDS.stopped };
  const again = parts.filter((p) => p.again).map((p) => DOWNLOAD_WORDS.again(AGAIN_NAME[p.kind]));
  return again.length ? { kind: "again", line: again.join("\n") } : { kind: "run", line: null };
}

/** The list's rows. A part is said to have stopped only while the whole download has: one part waiting its turn is no news. */
export function downloadRows(parts: readonly DownloadPart[], now: ReturnType<typeof downloadNow>["kind"]): { kind: DownloadPart["kind"]; name: string; state: "done" | "run" | "held"; line: string }[] {
  const W = DOWNLOAD_WORDS.part;
  return parts.map((p) => {
    const held = now === "stopped" || now === "offline" || now === "wifi";
    const state = p.had >= p.of ? "done" : held ? "held" : "run";
    const word = state === "done" ? W.done : held ? (p.wait === "wifi" ? W.wifi : W.stopped) : p.again ? W.again : W.run;
    return { kind: p.kind, name: DOWNLOAD_NOTE_WORDS.files[p.kind], state, line: `${word} · ${state === "done" ? "" : `${mb(p.had)} of `}${megabytes(p.of)}` };
  });
}

/** The figure under the bar: "305.0 of 317.3 MB downloaded · 12.3 MB left". */
export function downloadLine(p: { bytes: number; of: number }): string {
  return p.of > 0 ? `${installLine(p)} · ${DOWNLOAD_WORDS.left(Math.max(0, p.of - p.bytes))}` : "";
}

/**
 * (T1109) The start screen's line about the connection, or null. The app's bar (`netBanner`) speaks of saved data, which a first start does not
 * have: `saved` is that a phone's own set is opening. Otherwise only the connection is said. No signal: the website waits for it
 * (`web`), a phone says nothing here, because the start does not yet know if it has a saved set (without one, the failed start has its own words).
 * `slowSaid`: the screen says that the connection is slow already.
 */
export function startNetLine(m: { low: boolean; why: LowWhy | null; offline: boolean }, o: { saved: boolean; web: boolean; slowSaid: boolean }): string | null {
  const said = netBanner(m);
  if (!said || o.saved) return said;
  if (m.offline) return o.web ? NET_WORDS.waiting.offline : null;
  return o.slowSaid ? null : INSTALL_WORDS.slow;
}

/**
 * Said on a phone when the newest set would not open at launch and the app went back to the set it replaced (boot's
 * `rolledBack`): which release was refused and which one is in use. A name it does not have is left out, not invented.
 */
export function rolledBackLine(r: { refused: string | null; using: string | null }): string {
  const refused = r.refused ? ` (${r.refused})` : "", using = r.using ? ` (${r.using})` : "";
  return `The app is using the older map data${using}. The new map data${refused} did not open.`;
}

/**
 * (T298) THE SYSTEM DOWNLOAD'S NOTIFICATION while the first install's big files download (on with the app closed):
 * its title, and a line per file.
 */
export const DOWNLOAD_NOTE_WORDS = {
  title: "Downloading BC fishing rules",
  // (T912) `data`: an update's regulations files (each its own system download)
  // (T919 c) `assets`: the map's label fonts and icons, one packed file
  files: { tiles: "Map of the waters", mask: "Map outline", basemap: "Base map", synopsis: `${RULE_BOOK} (PDF)`, data: "Regulations data",
           assets: "Map labels and icons" },
  other: "Map and regulations",
  /** (Android 13+) said on the boot screen as the system asks to allow notifications, once, before the first download */
  why: "Allow notifications to see the download's progress after you close the app.",
  text: (what: string, bytes: number) => `${what} · ${megabytes(bytes)}`,
} as const;
/** (T1109) the parts at the start of a sentence (`DOWNLOAD_WORDS.again`) */
const AGAIN_NAME = { tiles: "The map of the waters", basemap: "The base map", synopsis: `The ${RULE_BOOK} (PDF)`, data: "The regulations data" } as const;

/**
 * (T298, owner 2026-10-29) THE MOBILE-DATA SETTING: a large download (the first install, a big update) on a metered
 * line — always go, ask first, or wait for Wi-Fi. "ask" until the reader answers the prompt once; the answer is saved
 * (More → Data) and can be changed there any time.
 */
export type MobileDataSetting = "always" | "ask" | "wifi";

/** A download below this never asks (owner: "small updates (< ~5 MB) don't ask"). */
export const SMALL_DOWNLOAD_BYTES = 5_000_000;

export const MOBILE_DATA_WORDS = {
  label: "Download over mobile data",
  hint: "The first download is about 300 MB; map and regulation updates can be hundreds of megabytes",
  choices: { always: "Always", ask: "Ask", wifi: "Wi-Fi only" } as Record<MobileDataSetting, string>,
  /** the prompt before a large download on mobile data */
  prompt: (bytes: number) => `Download about ${megabytes(bytes)} using mobile data?`,
  now: "Download now",
  wait: "Wait for Wi-Fi",
  /** said once the answer is kept */
  saved: "Saved. Change this any time in More → Settings.",
  /** the first install, held for Wi-Fi */
  waiting: "Waiting for Wi-Fi. The download starts by itself when you connect.",
  closeOk: "You can close the app. The download continues.",
  /**
   * (T722 F1, F8, owner 2026-11-14 "update text for ios") the same two on iOS, where the download is the system's
   * background URLSession: it goes on with the app in the background or the phone locked, but iOS cancels it when the
   * app is swiped away in the app switcher (it resumes the next time the app is opened).
   */
  waitingIos: "Waiting for Wi-Fi. The download starts by itself when you connect, unless you swipe the app away "
    + "from the list of open apps.",
  closeOkIos: "You can leave the app or lock the phone. The download continues. If you swipe the app away from the "
    + "list of open apps, the download stops until you open the app again.",
} as const;

/** A stored setting read back: anything unknown is "ask". */
export function mobileDataFrom(text: string | null | undefined): MobileDataSetting {
  const t = (text ?? "").trim();
  return t === "always" || t === "wifi" ? t : "ask";
}

/**
 * What a download of `bytes` does now: "go", "ask" the reader first, or "wait" for an unmetered line. Off mobile data,
 * or a small download, always goes.
 */
export function mobileDataDecision(setting: MobileDataSetting, metered: boolean, bytes: number): "go" | "ask" | "wait" {
  if (!metered || bytes < SMALL_DOWNLOAD_BYTES || setting === "always") return "go";
  return setting === "ask" ? "ask" : "wait";
}

/**
 * (T298, owner 2026-10-29) THE FISH SAYINGS: short lines that take turns under the bars while the first install
 * downloads (`SAYING_MS` apart; with reduced motion they swap without a fade). The search placeholders' spirit; about
 * the waiting and the gear, never a promise of fish.
 */
export const DOWNLOAD_SAYINGS = [
  "Untangling the leader…",
  "Checking the tackle box…",
  "Waiting for the bite… of data",
  "Reading the water…",
  "Tying a better knot…",
  "Patience is half of fishing…",
  "Sorting the fly box…",
  "Letting the line drift…",
  "Checking which way the current runs…",
  "Waders on, almost there…",
] as const;

export const SAYING_MS = 4000;

/** The saying for turn `n` (any integer; wraps). */
export function sayingAt(n: number): string {
  const L = DOWNLOAD_SAYINGS.length;
  return DOWNLOAD_SAYINGS[((Math.floor(n) % L) + L) % L]!;
}

/** (T1465, owner pick B 2026-12-17) the web's words when a release needs a newer app: the web fixes it by reloading
 *  the page, so it says that and has one Reload button (the phone's words say "update the app") */
export const WEB_RELOAD_WORDS = {
  line: "New data needs a new page. Reload this page.",
  button: "Reload",
} as const;
