/**
 * (T231) THE DATA UPDATES IN WORDS: the update service (`@app/data` `createUpdateService`) checks four things on the
 * data origin — the live gauge readings, the DFO salmon feed, the in-season changes feed and the data release — and
 * these are its words, whole, for the three places that say them:
 *
 *   updateSourcesVM   one line per source (last checked, last updated, its failure), and one line for the More tab's
 *                     Data block ("Updates · checked 3 min ago"); a download under way or waiting for Wi-Fi is said
 *   syncErrorVM       the sheet the red-badged sync icon opens: what failed, when each last succeeded, Retry
 *   updatedToast      the line said when a downloaded release is put in use ("Updated to Oct 27")
 *
 * The sources' names are the Sources page's (`MENU_WORDS.sources.names`); the release is named for what it carries.
 * Times are THIS DEVICE's (when it reached the origin, when new data landed), never the publisher's.
 */
import { bcDayWords, bcFields } from "./day";
import { agoWords } from "./freshness";
import { isoDayWords, MENU_WORDS } from "./menu";
import { isSpaceLine, megabytes, MOBILE_DATA_WORDS } from "./install";

export type UpdateSourceKey = "gauges" | "dfo" | "inseason" | "release";

// (T298) one mobile-data setting for the first download and the updates: Always / Ask / Wi-Fi only (`MOBILE_DATA_WORDS`)
const UPDATE_WORDS_CELLULAR_LABEL = MOBILE_DATA_WORDS.label;

export const UPDATE_WORDS = {
  names: {
    gauges: MENU_WORDS.sources.names.feed,
    dfo: MENU_WORDS.sources.names.dfo,
    inseason: MENU_WORDS.sources.names.inseason,
    release: "Regulations, map and salmon data",
  } satisfies Record<UpdateSourceKey, string>,
  /** the names in a sentence, lower-cased after the first word ("live gauge readings") */
  inline: {
    gauges: "the live gauge readings", dfo: "the DFO salmon feed", inseason: "the in-season changes",
    release: "the regulations, map and salmon data",
  } satisfies Record<UpdateSourceKey, string>,
  row: {
    title: "Updates",
    checked: (ago: string) => `Checked ${ago}`,
    notChecked: "Not checked yet",
    updated: (ago: string) => `updated ${ago}`,
    notUpdated: "not updated on this device yet",
    downloading: (pct: number) => `Downloading an update, ${pct}%`,
    waitingWifi: "An update is waiting for Wi-Fi",
    ready: "New data is downloaded. The app uses the new data the next time you leave the app and come back",
    /** (T251) the release states a minAppVersion newer than this app: the data in use is kept */
    appTooOld: "Update the app to get new regulations",
    /** (T676 item 2) a live feed asks for a newer app: its last copy stays in use (the app-update prompt's words) */
    feedTooOld: "New data needs the latest app. The app shows the last copy of the data.",
    /** (T555) a release this device proved defective and went back from: the data in use is kept, and it is not "updated" */
    refused: "The new data could not be used on this device. The app keeps using the old data.",
    failed: (n: number) => (n === 1 ? "1 source could not be updated" : `${n} sources could not be updated`),
  },
  sheet: {
    title: "Could not update",
    sub: "The app keeps using the old data.",
    offline: "No connection",
    server: "The server did not answer",
    bytes: "A downloaded file did not pass its check",
    other: "The download could not be read",
    lastOk: (ago: string) => `Last succeeded ${ago}`,
    neverOk: "This device has not reached this source yet",
    /** (T2044) the row's own words (`row.notUpdated`), alone on a line */
    notUpdated: "Not updated on this device yet",
    retry: "Retry",
    retrying: "Retrying…",
    aloud: (name: string, problem: string, last: string) => `${name}. ${problem.replace(/\.$/, "")}. ${last}.`,
    notOpen: "The new data is not ready yet",
  },
  /** (T231, owner 2026-10-28) the top bar's bell: its sync section, and the bell's title when it holds both kinds */
  bell: {
    count: (n: number) => (n === 1 ? "1 update failed" : `${n} updates failed`),
    title: "Notices",
    /** (T1820) the section of what the map draws without */
    map: "Missing from the map",
    /** (owner 2026-10-29) the bell is always drawn: its label aloud, and the open sheet's line, when nothing is pending */
    none: "No notifications",
    /** the empty sheet's title */
    noneTitle: "Notifications",
    /** (T2144) a phone: opens More's Notifications page, where alerts are set */
    alerts: "Alert settings",
    /** (T263) the "Data update" section: a release of regulations, map and salmon data, by state */
    release: {
      title: "Data update",
      // (T1310, owner Q2 A: the Wi-Fi wait stays, a line says so) the system holds the download and starts it on Wi-Fi
      waiting: (size: string) => `New regulations waiting for Wi-Fi (${size}). They download by themselves on Wi-Fi, even with the app closed.`,
      /** (T1992, owner's yes 2026-12-25) the same on an iPhone, which cancels the download when the app is swiped away (T722's words) */
      waitingIos: (size: string) => `New regulations waiting for Wi-Fi (${size}). They download by themselves on Wi-Fi, unless you swipe the app away from the list of open apps.`,
      // (T1310 review) HELD in the app (a slow line, or no system downloader): nothing is queued, so no "by themselves"
      // (the line before T1310, unchanged)
      held: (size: string) => `New regulations ready to download — waiting for Wi-Fi (${size}).`,
      download: "Download now",
      confirm: (size: string) => `Download ${size} over mobile data? This sets "${UPDATE_WORDS_CELLULAR_LABEL}" to ${MOBILE_DATA_WORDS.choices.always} in More → Settings.`,
      confirmYes: "Download",
      confirmNo: "Not now",
      downloading: (pct: number) => `Downloading new regulations… ${pct}%`,
      // (T1330) applied by restarting the app: on "Apply now", or the next time the reader comes back to the app
      ready: "New regulations are downloaded. The app uses the new regulations the next time you leave the app and come back.",
      apply: "Apply now",
      /** the bell's label aloud for this section (it is a count of one); a release refused for an old app is T390's
       *  "App update" section (`APP_UPDATE_WORDS.needed`) */
      label: { waiting: "New regulations waiting for Wi-Fi", ready: "New regulations ready to apply" },
    },
  },
  toast: (day: string) => `Updated to ${day}`,
  toastNoDate: "Data updated",
  /** (T1330, owner 2026-11-30) once a release is downloaded: said once per release, Apply now restarts the app onto it */
  popup: { text: "New data has been downloaded.", apply: "Apply now", later: "Later" },
  /** (T1330) the app asked to restart and is still running (`watchRestart`): the reader's way, said on the toast */
  restartStuck: "The app could not restart by itself. Close and reopen it to use the new data.",
  /** (T1330 review) the same, after a development switch (the environment, the update channel) */
  restartStuckChoice: "The app could not restart by itself. Close and reopen it to use your new choice.",
} as const;

/** (T1330) The downloaded-data popup: its sentence and its two buttons. */
export interface DataUpdatePopupVM { readonly text: string; readonly apply: string; readonly later: string }

/**
 * (T1330, owner 2026-11-30) THE POPUP ONCE NEW DATA IS DOWNLOADED: shown while the release is `ready` (staged, waiting
 * for the restart that applies it) and the reader has not said Later to THIS release (`dismissed`: the target they put
 * off); a newer staged release asks again. Null otherwise.
 */
export function dataUpdatePopupVM(r: { readonly phase: UpdateReleaseInput["phase"]; readonly target: string | null } | null,
                                  dismissed: string | null): DataUpdatePopupVM | null {
  if (!r || r.phase !== "ready" || r.target === null || r.target === dismissed) return null;
  const P = UPDATE_WORDS.popup;
  return { text: P.text, apply: P.apply, later: P.later };
}

/** (T2096) Newer data waits: downloaded and not in use yet, or held for Wi-Fi. Not while it downloads, nor when it needs a newer app. */
export const newDataWaiting = (r: { readonly phase: UpdateReleaseInput["phase"] } | null): boolean => r?.phase === "ready" || r?.phase === "waiting-wifi";

export interface UpdateSourceInput {
  readonly k: UpdateSourceKey;
  /** when this device last reached the origin for it (epoch ms), or null */
  readonly checkedAt: number | null;
  /** when new data from it was last put in use on this device (epoch ms), or null */
  readonly updatedAt: number | null;
  readonly error: string | null;
  readonly failedAt: number | null;
  readonly offline: boolean;
  /** (T676 item 2) a live feed whose newest index asks for a newer app (the version): its capture stays in use */
  readonly needsApp?: string | null;
  /** (T2044) the server has newer data than this device uses: a check that answered is then no success for the reader */
  readonly newer?: boolean;
}

export interface UpdateReleaseInput {
  readonly phase: "current" | "waiting-wifi" | "downloading" | "ready" | "app-too-old";
  readonly progress: { readonly bytes: number; readonly of: number } | null;
  /** (T555) the release this device refused (named state), or none */
  readonly refused?: string | null;
  /** (T1310 review) `waiting-wifi`: its files are queued with the system's downloader (true), or held in the app */
  readonly queued?: boolean;
  /** (T2044) false once the server named another release than the one in use, whatever became of its download; absent: not asked yet */
  readonly newest?: boolean;
}

const ago = (ms: number, now: number) => agoWords(new Date(ms).toISOString(), now);

/**
 * A source's failure, in the reader's words: no connection, the server, a checksum, or the bytes. The raw message is
 * the report's, not the reader's; (T1763) but a phone without room for the update says so itself (`spaceLine`), and what
 * it needs, as on a first install.
 */
export function failureWords(error: string, offline: boolean): string {
  const S = UPDATE_WORDS.sheet;
  if (offline) return S.offline;
  if (isSpaceLine(error)) return error;
  if (/sha256|bytes, the manifest says|checksum/i.test(error)) return S.bytes;
  if (/HTTP \d{3}/.test(error)) return S.server;
  return S.other;
}

/**
 * Which sources the sync icon shows as FAILED: an origin or bytes failure always; offline only when the reader asked
 * (a manual check) — an offline phone is the ordinary case and is said by the dot's own rules, not a red badge.
 */
export function failedSources(sources: readonly UpdateSourceInput[], manualFailed: boolean): UpdateSourceInput[] {
  return sources.filter((s) => s.error !== null && (!s.offline || manualFailed));
}

export interface UpdateSourceRowVM {
  readonly k: UpdateSourceKey;
  readonly name: string;
  /** "Checked 3 min ago · updated 2h ago" */
  readonly line: string;
  /** the failure in words, or null */
  readonly problem: string | null;
  /** the row whole: "Live gauge readings: Checked … · updated …" and its failure after it */
  readonly shown: string;
}

export interface UpdatesVM {
  readonly title: string;
  /** the More tab's one line: the newest check, a download's state, or how many failed */
  readonly line: string;
  readonly label: string;
  readonly sources: readonly UpdateSourceRowVM[];
  /**
   * (T703) What the More tab keeps of the update lines: the table of sources already says each one's age, so a line is
   * drawn only for what the table does not say. `notice`: a release this app cannot use (too old an app, a refused
   * release) — the sync button's words never say it. `release`: a download under way, waiting for Wi-Fi or ready — the
   * sync button's words say these too, so More draws it only when it has no sync button. A source's failure is its row's
   * `problem`.
   */
  readonly notice: string | null;
  readonly release: string | null;
}

/**
 * `needsApp`: the app version any live feed asks for, one with no row here (run timing) too. `appLine` (T1698): the bell's
 * sentence for an app too old for new data; it knows what the store answered, so it never promises an app the store has not
 * got. Absent (no app updater): this file's own words.
 */
export function updateSourcesVM(i: { sources: readonly UpdateSourceInput[]; release: UpdateReleaseInput | null;
                                     needsApp?: string | null; appLine?: string | null;
                                     now: number }): UpdatesVM {
  const R = UPDATE_WORDS.row;
  const sources = i.sources.map((s): UpdateSourceRowVM => {
    const name = UPDATE_WORDS.names[s.k];
    const line = `${s.checkedAt !== null ? R.checked(ago(s.checkedAt, i.now)) : R.notChecked} · `
      + (s.updatedAt !== null ? R.updated(ago(s.updatedAt, i.now)) : R.notUpdated);
    const problem = s.error !== null ? failureWords(s.error, s.offline) : s.needsApp ? i.appLine ?? R.feedTooOld : null;
    return { k: s.k, name, line, problem, shown: `${name}: ${line}${problem ? ` · ${problem}` : ""}` };
  });
  const failed = i.sources.filter((s) => s.error !== null && !s.offline).length;
  // (T676 item 2) a live feed this app is too old for: said on the More tab, as a release's app-too-old is
  const feedTooOld = !!i.needsApp || i.sources.some((s) => s.k !== "release" && !!s.needsApp);
  const tooOld = { release: i.appLine ?? R.appTooOld, feed: i.appLine ?? R.feedTooOld };
  const checked = i.sources.map((s) => s.checkedAt).filter((t): t is number => t !== null);
  const r = i.release;
  const line = r?.phase === "downloading"
    ? R.downloading(r.progress && r.progress.of > 0 ? Math.round((100 * r.progress.bytes) / r.progress.of) : 0)
    : r?.phase === "waiting-wifi" ? R.waitingWifi
    : r?.phase === "ready" ? R.ready
    : r?.phase === "app-too-old" ? tooOld.release
    : r?.refused ? R.refused
    : failed > 0 ? R.failed(failed)
    : feedTooOld ? tooOld.feed
    : checked.length ? R.checked(ago(Math.max(...checked), i.now)) : R.notChecked;
  const notice = r?.phase === "app-too-old" ? tooOld.release : r?.refused ? R.refused : feedTooOld ? tooOld.feed : null;
  const release = r?.phase === "downloading" || r?.phase === "waiting-wifi" || r?.phase === "ready" ? line : null;
  return { title: R.title, line, label: `${R.title}: ${line}.`, sources, notice, release };
}

export interface SyncErrorVM {
  readonly title: string;
  readonly sub: string;
  readonly rows: readonly { readonly k: UpdateSourceKey; readonly name: string; readonly problem: string;
                            readonly last: string; readonly label: string }[];
  readonly retry: string;
  readonly retrying: string;
}

/** The sheet the red-badged sync icon opens: each failed source, what went wrong, when it last succeeded; Retry. */
export function syncErrorVM(failed: readonly UpdateSourceInput[], now: number): SyncErrorVM {
  const S = UPDATE_WORDS.sheet;
  return {
    title: S.title, sub: S.sub, retry: S.retry, retrying: S.retrying,
    rows: failed.map((s) => {
      const name = UPDATE_WORDS.names[s.k], problem = failureWords(s.error ?? "", s.offline);
      // the last check that SUCCEEDED (a failed one never moves `checkedAt`)
      // (T2044) while newer data waits, the last real update: the check answers every time, and the data stays old
      const last = s.newer ? (s.updatedAt !== null ? S.lastOk(ago(s.updatedAt, now)) : S.notUpdated)
        : s.checkedAt !== null ? S.lastOk(ago(s.checkedAt, now)) : S.neverOk;
      return { k: s.k, name, problem, last, label: S.aloud(name, problem, last) };
    }),
  };
}

/** What is said when a downloaded release is put in use: the newest date it states, else that it was updated. */
export function updatedToast(day: string | null): string {
  const d = isoDayWords(day);
  return d ? UPDATE_WORDS.toast(d) : UPDATE_WORDS.toastNoDate;
}

/**
 * (T231, owner 2026-10-28: "the notification bell should also list sync failures") The bell's label aloud, over its two
 * sections: the in-season changes not on the map (`inseason`: T230's own words for them) and the sources that failed.
 */
export function bellLabel(inseason: string | null | readonly (string | null | undefined)[], failed: number,
                          release: ReleaseNoticeVM | null = null, app: { readonly label: string } | null = null): string {
  // (T390) a newer app, or new data that needs one, is said first
  const changes = typeof inseason === "string" || inseason === null ? [inseason] : inseason;
  return [app?.label ?? null, release?.label ?? null, ...changes, failed > 0 ? UPDATE_WORDS.bell.count(failed) : null]
    .filter(Boolean).join("; ") || UPDATE_WORDS.bell.none;
}

export interface ReleaseNoticeVM {
  readonly phase: "waiting-wifi" | "downloading" | "ready";
  readonly title: string;
  readonly text: string;
  /** the bell's label aloud */
  readonly label: string;
  /** counts toward the bell (a plain download under way does not) */
  readonly counts: boolean;
  /** the one button, or null */
  readonly action: { readonly kind: "download" | "apply"; readonly label: string;
                     /** download only: asked first, in these words */
                     readonly confirm?: MobileDataAsk } | null;
}

/** The question asked before a release is fetched over mobile data, and its two answers. */
export interface MobileDataAsk { readonly text: string; readonly yes: string; readonly no: string }

/** (T1696) That question for a release of `of` bytes: the bell and Offline maps ask it in one way. */
export const mobileDataAsk = (of: number): MobileDataAsk => {
  const B = UPDATE_WORDS.bell.release;
  return { text: B.confirm(megabytes(of)), yes: B.confirmYes, no: B.confirmNo };
};

/**
 * (T263, owner 2026-10-29: Claude decides the wording) THE BELL'S "DATA UPDATE" ROW: the release's state in plain
 * words — waiting for Wi-Fi (Download now, asked first because it spends mobile data), downloading (progress only),
 * or downloaded and waiting for a pause (Apply now). Null for a release in use or none, and for one refused because it
 * needs a newer app: that is the "App update" section's strong prompt (T390, `appUpdateVM`), with its one Update button.
 * (T1992) `ios`: an iPhone's own words for a download the system holds.
 */
export function releaseNoticeVM(r: UpdateReleaseInput | null, ios = false): ReleaseNoticeVM | null {
  const B = UPDATE_WORDS.bell.release;
  if (!r || r.phase === "current" || r.phase === "app-too-old") return null;
  const of = r.progress?.of ?? 0, size = megabytes(of);   // (T1696) the app's one size function: the same download is one size everywhere
  switch (r.phase) {
    case "waiting-wifi":
      return { phase: r.phase, title: B.title, text: r.queued ? (ios ? B.waitingIos : B.waiting)(size) : B.held(size), label: B.label.waiting, counts: true,
               action: { kind: "download", label: B.download,
                         confirm: mobileDataAsk(of) } };
    case "downloading": {
      const pct = r.progress && r.progress.of > 0 ? Math.round((100 * r.progress.bytes) / r.progress.of) : 0;
      return { phase: r.phase, title: B.title, text: B.downloading(pct), label: B.downloading(pct), counts: false,
               action: null };
    }
    case "ready":
      return { phase: r.phase, title: B.title, text: B.ready, label: B.label.ready, counts: true,
               action: { kind: "apply", label: B.apply } };
  }
}

/**
 * (T1980, Dawson 2026-12-25 on q-words-118: "Yes, and say how old they are") THE WEBSITE OPENED THE RULES IT KEPT, because the newest ones did
 * not come in a few seconds. Dawson 2026-12-25 on the words: "Use them all".
 */
export const KEPT_RULES_WORDS = {
  old: (day: string, days: number) => `Rules saved ${days === 0 ? "today" : days === 1 ? "yesterday" : `on ${day}, ${days} days ago`}.`,
  looks: "The app looks for newer rules.",
} as const;

/**
 * The line over an app that opened its kept rules (`at`: when the server last gave them, ms), or null: none were opened, or the server said
 * since that they are still the newest (`newest`; nothing else takes the line away). `load`: newer ones are downloaded, and a press opens them.
 */
export function keptRulesLine(at: number | null, r: { readonly phase: UpdateReleaseInput["phase"]; readonly newest?: boolean } | null, now: number): { line: string; load: string | null } | null {
  if (at === null || r?.newest) return null;
  const day = (ms: number) => { const f = bcFields(ms); return Date.UTC(f.year, f.month - 1, f.day) / 86_400_000; };
  const days = Math.max(0, day(now) - day(at));
  const old = KEPT_RULES_WORDS.old(bcDayWords(at), days);
  // the popup's own words, for a person who has a water open, or said "Later" to it
  return r?.phase === "ready" ? { line: `${old} ${UPDATE_WORDS.popup.text}`, load: UPDATE_WORDS.popup.apply } : { line: `${old} ${KEPT_RULES_WORDS.looks}`, load: null };
}
