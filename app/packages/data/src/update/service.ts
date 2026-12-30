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
import { errorClassOf, isFeedTooNew, mobileDataFrom, parseSemver, releaseAllowed, reportFailure, type AppVersion,
         type FeedGate, type MobileDataSetting, type UpdateEvent } from "@app/core";
import { parseManifestText, type Held, type Manifest, type StageOutcome } from "../manifest";
// Hermes has no TextDecoder (regs/blob.ts)
import { utf8 } from "../regs/blob";
import { installBytes, pointerFor, sameSet } from "../release/install";
import { checkObject, type Seen } from "./check";

export type FeedId = "gauges" | "dfo" | "inseason";
export type SourceId = FeedId | "release";

export interface FeedSpec {
  id: FeedId;
  /** The feed's index (`…/index.json`). */
  url: string;
  /** Hand a changed index to its loader, whole (its text, and its bytes); throw to refuse it (not a feed): nothing of
   *  it is kept. */
  apply?(text: string, bytes: Uint8Array): void | Promise<void>;
  /** (T1950) A check that brought nothing new: the origin answered (true), or the line was dead (false). An HTTP error is neither. */
  asked?(answered: boolean): void;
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
  stage(m: Manifest, onProgress: (bytes: number, of: number) => void, o: { metered: boolean }): Promise<StageOutcome>;
  /**
   * (T1310) The reader opted in to mobile data while a stage waits on Wi-Fi-only jobs: hand its files to the system's
   * downloader again with `metered` (a phone's `Booted.remeter`). Absent: nothing was queued (the web).
   */
  remeter?(metered: boolean): Promise<void>;
  /** (T2119) The server names the release in use: one that was on its way is forgotten (a phone's `Booted.takenBack`). Absent: the web. */
  takenBack?(): Promise<void>;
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
export interface UpdateStore { read(): string | null; write(text: string): void }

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
  mode(): { low: boolean; why?: string | null };
  subscribeMode(on: (m: { low: boolean; why?: string | null }) => void): () => void;
}

/**
 * The update service's network on a phone: metered on mobile data, and (T254) on a slow line unless the reader's setting
 * chose the low mode. Told when the device comes online, when it leaves a metered connection, and (T265) when the slow
 * mode clears: NetInfo's Wi-Fi event lands a render BEFORE `useNetMode` clears the low mode, so at that instant a big
 * update was still held — and nothing asked again until the next foreground return.
 */
export function phoneNetwork(c: PhoneConnectivity, net: ModeSource, extra: { offline?: () => boolean } = {}): NetworkLike {
  return {
    online: () => !extra.offline?.() && c.online(),
    metered: () => (c.metered?.() ?? false) || (net.mode().low && net.mode().why !== "setting"),
    expensive: () => c.metered?.() ?? false,
    subscribe: (on) => {
      const a = c.subscribe(on);
      // off a metered connection (onto Wi-Fi): a download held for Wi-Fi looks again; (T1310) onto one: a stage on
      // Wi-Fi-only jobs says it waits for Wi-Fi again (`rephase`)
      const b = c.watchMetered?.(() => on(true));
      let low = net.mode().low;
      const d = net.subscribeMode((m) => { if (low && !m.low) on(true); low = m.low; });
      return () => { a(); b?.(); d(); };
    },
  };
}

export interface UpdatePolicy {
  feedEveryMs: number;
  releaseEveryMs: number;
  /** A foreground return re-checks a group only when it was last checked longer ago than this. */
  foregroundAfterMs: { feeds: number; release: number };
  retryMs: number;
  maxRetryMs: number;
  /** A release download larger than this waits for Wi-Fi on a metered connection. */
  bigBytes: number;
}

export const UPDATE_POLICY: UpdatePolicy = {
  feedEveryMs: 15 * 60_000,
  releaseEveryMs: 3 * 3_600_000,
  foregroundAfterMs: { feeds: 60_000, release: 10 * 60_000 },
  retryMs: 30_000,
  maxRetryMs: 15 * 60_000,
  bigBytes: 20 * 1024 * 1024,
};

export interface Timers { set(fn: () => void, ms: number): unknown; clear(h: unknown): void }

export interface UpdateOptions {
  feeds: readonly FeedSpec[];
  release?: ReleaseSpec | null;
  store?: UpdateStore;
  fetch?: typeof fetch;
  now?: () => number;
  timers?: Timers;
  network?: NetworkLike;
  /** Told when the app returns to the foreground (visible again). */
  lifecycle?: { subscribe(on: () => void): () => void };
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
  outbox?: { pending(): number; flush(): Promise<unknown> } | null;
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
  readonly progress: { readonly bytes: number; readonly of: number } | null;
  /** (T1310 review) `waiting-wifi`: true when its files are queued with the system's downloader (they start on Wi-Fi
   *  by themselves, the app open or not); false or absent: HELD in the app (a slow line, or no system downloader) */
  readonly queued?: boolean;
  /** (T251) `app-too-old`: the app version the release asks for */
  readonly needsApp?: string | null;
  /** (T1980) true once the server's manifest was read this session and names the set in use; false once it names another one, or (T2091) did at an
   *  earlier start; absent: not read. */
  readonly newest?: boolean;
}

export interface UpdateSnapshot {
  /** A check is under way (the cheap metadata step; a release download is `release.phase`). */
  readonly checking: boolean;
  /** The last check the reader asked for: when it finished and whether everything answered. */
  readonly manual: { readonly at: number; readonly ok: boolean } | null;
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
  check(o?: { manual?: boolean; feeds?: boolean; release?: boolean }): Promise<void>;
  snapshot(): UpdateSnapshot;
  subscribe(on: () => void): () => void;
  /** The boot read this manifest an instant ago (the web, T129): the first release check is not due before the interval. */
  seedRelease(m: Manifest): void;
  /** The pending release was put in use (the app re-booted onto it). (T251) `from`, `ms`: for the Updates log. */
  applied(release: string, info?: { from?: string | null; ms?: number }): void;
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

interface Persisted {
  v: 1;
  seen: Partial<Record<FeedId, Seen>>;
  at: Partial<Record<SourceId, { checkedAt: number | null; updatedAt: number | null }>>;
  allowMetered?: boolean;
  /** (T298) the three-way setting; absent: from `allowMetered` (true → "always"), else "ask" */
  mobileData?: MobileDataSetting;
  /** (T676 item 2) the index each feed's loader REFUSED as newer than this app — its validator and the version asked
   *  for — so the next check sends it (a 304 or the same bytes is the same refusal, nothing downloaded) */
  refused?: Partial<Record<FeedId, Seen & { need: string }>>;
  /** (T2091) the newer release this device knows of and does not use yet, and what it said of it: said again by a start with no signal */
  newer?: Newer;
}
interface Newer {
  set: Held; date: string | null; phase: ReleasePhase; of: number; queued: boolean; needsApp: string | null; refused: string | null;
  /** the app version that said it (`app-too-old` holds for that one only) */
  app: string | null;
}
const PHASES: ReadonlySet<unknown> = new Set<ReleasePhase>(["current", "waiting-wifi", "downloading", "ready", "app-too-old"]);
/** (T2091) A kept `newer` is held to its shape, never trusted (a cache: losing one costs a notice until the next signal). */
const isNewer = (x: unknown): x is Newer => isPlain(x) && isPlain(x.set) && isPlain(x.set.files) && PHASES.has(x.phase)
  && typeof x.of === "number" && typeof x.queued === "boolean" && [x.date, x.needsApp, x.refused, x.app].every(strOrNull);

const STORE_VERSION = 1;

const isPlain = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const strOrNull = (x: unknown) => x === null || typeof x === "string";
/**
 * (T676 item 2) The kept refusals, as read back: ONLY plain-object entries with a semver `need` and a string-or-null
 * etag / sha256; anything else is dropped (a cache: losing one costs one download). Not a plain object: none at all.
 */
function keptRefusals(x: unknown): Persisted["refused"] | undefined {
  if (!isPlain(x)) return undefined;
  const out: NonNullable<Persisted["refused"]> = {};
  for (const [id, r] of Object.entries(x)) {
    if (!isPlain(r) || typeof r.need !== "string" || !parseSemver(r.need) || !strOrNull(r.etag) || !strOrNull(r.sha256)) continue;
    out[id as FeedId] = { etag: r.etag as string | null, sha256: r.sha256 as string | null, need: r.need };
  }
  return out;
}
const blank = (id: SourceId): SourceStatus =>
  ({ id, checkedAt: null, updatedAt: null, error: null, failedAt: null, offline: false, failures: 0 });

/** The newest date a manifest's sources state, or null. */
function manifestDate(m: Manifest): string | null {
  const days = Object.values(m.sources ?? {}).map((s) => s?.date ?? null).filter((d): d is string => !!d).sort();
  return days.length ? days[days.length - 1]! : null;
}

/**
 * Is `m` a different set than the one held? (T555) ONE definition, the install's own (`sameSet` over `pointerFor`): the data
 * release, every file's sha, the tiles, basemap, map assets and the rule book. Boot's `stage` asks the same question, so the
 * service never calls a set new that boot would call "in use" (or the other way round).
 */
export function releaseMoved(held: Held, m: Manifest): boolean {
  return !sameSet(pointerFor(m), held);
}

const said = (e: unknown) => (e instanceof Error ? e.message : String(e));
const short = (sha: string | null | undefined) => (sha ? sha.slice(0, 8) : null);

export function createUpdateService(o: UpdateOptions): UpdateService {
  const P: UpdatePolicy = { ...UPDATE_POLICY, ...o.policy,
                            foregroundAfterMs: { ...UPDATE_POLICY.foregroundAfterMs, ...o.policy?.foregroundAfterMs } };
  const f = o.fetch ?? ((u: RequestInfo | URL, i?: RequestInit) => fetch(u, i));
  const now = o.now ?? Date.now;
  const timers: Timers = o.timers ?? { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as never) };
  /** the check under way was asked for (the log marks it manual) */
  let runManual = false;
  const emit = (e: Omit<UpdateEvent, "at"> & { at?: number }) => {
    if (!o.onEvent) return;
    try { o.onEvent({ at: now(), ...(runManual ? { manual: true } : {}), ...e }); } catch { /* the log never breaks a check */ }
  };
  /** (T251) May this app apply `m`? (no `appVersion`: always) */
  const gate = (m: Manifest) => (o.appVersion ? releaseAllowed(m.minAppVersion, o.appVersion) : { ok: true as const });

  // ── the kept state ──────────────────────────────────────────────────────────────────────────────────────────────────
  let kept: Persisted = { v: STORE_VERSION, seen: {}, at: {} };
  try {
    const t = o.store?.read();
    const p = t ? (JSON.parse(t) as Persisted) : null;
    if (p && p.v === STORE_VERSION && typeof p.seen === "object" && typeof p.at === "object") {
      kept = p;
      // (T676 item 2) a kept refusal is held to its shape, never trusted (a bad one crashed the start)
      const refused = keptRefusals(p.refused);
      if (refused) kept.refused = refused;
      else delete kept.refused;
      if (!isNewer(p.newer)) delete kept.newer;
    }
  } catch { /* unreadable: start clean — it is a cache of validators and times */ }
  const save = () => { try { o.store?.write(JSON.stringify(kept)); } catch { /* a refused write costs a re-download */ } };

  const feeds = new Map<FeedId, SourceStatus>();
  // (T676 item 2) a refusal kept from an earlier launch stands only while THIS app is still older than it asks (an
  // updated app reads the index again, whole)
  const stillRefused = (r: (Seen & { need: string }) | undefined) =>
    !!r && !!o.appVersion && !releaseAllowed(r.need, o.appVersion).ok;
  for (const id of Object.keys(kept.refused ?? {}) as FeedId[])
    if (!stillRefused(kept.refused![id])) delete kept.refused![id];
  for (const s of o.feeds) {
    const at = kept.at[s.id];
    const need = kept.refused?.[s.id]?.need ?? null;
    feeds.set(s.id, { ...blank(s.id), checkedAt: at?.checkedAt ?? null, updatedAt: at?.updatedAt ?? null,
                      ...(need ? { needsApp: need } : {}) });
    if (need) o.feedGate?.note(s.id, need);
  }
  const relAt = kept.at.release;
  let release: ReleaseStatus | null = o.release
    ? { ...blank("release"), checkedAt: relAt?.checkedAt ?? null, updatedAt: relAt?.updatedAt ?? null, phase: "current",
        target: null, targetDate: null, refused: null, progress: null }
    : null;
  let checking = false;
  let manual: UpdateSnapshot["manual"] = null;
  let mobileData: MobileDataSetting = kept.mobileData ? mobileDataFrom(kept.mobileData)
    : kept.allowMetered ? "always" : "ask";
  let mobileDataAnswered = kept.mobileData !== undefined || kept.allowMetered !== undefined;
  let allowMetered = mobileData === "always";

  // ── snapshot + listeners ────────────────────────────────────────────────────────────────────────────────────────────
  const listeners = new Set<() => void>();
  const feedListeners = new Set<(id: FeedId) => void>();
  let snap: UpdateSnapshot;
  /**
   * (T676 L3) A FEED'S ROW SAYS WHAT THE GATE HOLDS FOR IT: its index's need and every file under it still refused (a
   * gauge station file, `obs.json`), the higher. The row read only the need this service's own index check set, so a
   * file's hold reached the prompt but not More's row, and a 304 of the index cleared it until the next station read set
   * it again (a flicker). With a gate, the gate is the word (it hears this service's checks AND the readers' own reads);
   * without one, this service's own.
   */
  const rowOf = (s: SourceStatus): SourceStatus => {
    if (!o.feedGate) return s;
    const need = o.feedGate.refused()[s.id as FeedId] ?? null;
    return (s.needsApp ?? null) === need ? s : { ...s, needsApp: need };
  };
  /** (T2091) the newer release the server named, and the bytes its download was counted at */
  let newerSet: { set: Held; date: string | null } | null = null, newerOf = 0;
  /** (T2091) Kept as it changes, not only at the end of a check: the app can be closed at any moment. Not asked yet: as it was. */
  const remember = () => {
    if (!release || release.newest === undefined) return;
    const next: Newer | undefined = release.newest || !newerSet ? undefined
      : { ...newerSet, phase: release.phase, of: newerOf, queued: !!release.queued, needsApp: release.needsApp ?? null,
          refused: release.refused, app: o.appVersion?.version ?? null };
    if (JSON.stringify(next) === JSON.stringify(kept.newer)) return;
    if (next) kept.newer = next; else delete kept.newer;
    save();
  };
  const publish = () => {
    remember();
    snap = { checking, manual, feeds: o.feeds.map((s) => rowOf(feeds.get(s.id)!)), release, allowMetered, mobileData, mobileDataAnswered,
             needsApp: o.feedGate?.needs() ?? null };
    for (const l of [...listeners]) l();
  };
  publish();
  // (T676 item 2) a reader's own fetch refused (or let through) an index or a file: the prompt and the row follow at once
  const gateWord = () => JSON.stringify(o.feedGate?.refused() ?? {});
  let lastWord = gateWord();
  o.feedGate?.subscribe(() => {
    const w = gateWord();
    if (w !== lastWord) { lastWord = w; publish(); }
  });

  // ── the release's session memory: the manifest pending, its validator ───────────────────────────────────────────────
  let relSeen: Seen | null = null;
  let pending: Manifest | null = null;
  let staging: Promise<void> | null = null;
  /** releases already reported as refused (a refusal is reported once, not at every check) */
  const refusedSeen = new Set<string>();
  /**
   * (T1330 review) releases THIS LAUNCH went back from (`notApplied`): one kept to be tried again is still installed, so
   * its stage answers "waiting" — it would be "ready" at once, popped up, and every return from the background would
   * restart onto it again. None is offered again this session (the next cold start tries it); a newer release is.
   */
  const wentBack = new Set<string>();

  const okFeed = (id: FeedId, changed: boolean) => {
    const t = now(), was = feeds.get(id)!;
    const next: SourceStatus = { ...was, checkedAt: t, updatedAt: changed ? t : was.updatedAt, error: null,
                                 failedAt: null, offline: false, failures: 0, ...(changed ? { needsApp: null } : {}) };
    feeds.set(id, next);
    kept.at[id] = { checkedAt: next.checkedAt, updatedAt: next.updatedAt };
  };
  /** A source failed: shown (the sync badge, SyncErrorSheet) and — (T368) unless the line is down — REPORTED, here for
   *  every source: an HTTP refusal, a feed its loader refuses, a manifest that will not parse. */
  const failSource = <S extends SourceStatus>(s: S, error: string, offline: boolean): S => {
    if (!offline) reportFailure(new Error(`update: ${error}`));
    return { ...s, error, offline, failedAt: now(), failures: s.failures + 1 };
  };

  async function checkFeed(spec: FeedSpec): Promise<boolean> {
    const t0 = now(), before = short(kept.seen[spec.id]?.sha256);
    // (T676 item 2) an index refused as newer than this app is the origin's newest: asked about by ITS validator, so a
    // 304 (or the same bytes) is that refusal again, without a download
    const refusedWas = kept.refused?.[spec.id];
    const r = await checkObject(spec.url, refusedWas ? { etag: refusedWas.etag, sha256: refusedWas.sha256 } : kept.seen[spec.id] ?? null, f);
    if (r.kind === "failed") {
      feeds.set(spec.id, failSource(feeds.get(spec.id)!, r.error, r.offline));
      if (r.offline) spec.asked?.(false);
      emit({ source: spec.id, kind: "failed", status: r.status, bytes: 0, ms: now() - t0, error: r.error,
             errorClass: errorClassOf(r.error, r.offline), before });
      return false;
    }
    if (r.kind === "unchanged") spec.asked?.(true);
    if (r.kind === "unchanged" && refusedWas) {
      // (T676 item 2) the same index this app is too old for: still refused, the need held (a restart's gate too)
      if (r.etag) kept.refused![spec.id] = { ...refusedWas, etag: r.etag };
      okFeed(spec.id, false);
      feeds.set(spec.id, { ...feeds.get(spec.id)!, needsApp: refusedWas.need });
      o.feedGate?.note(spec.id, refusedWas.need);
      emit({ source: spec.id, kind: "app-too-old", status: r.status, bytes: r.got, ms: now() - t0, before,
             after: short(refusedWas.sha256), note: `needs app ≥ ${refusedWas.need} (unchanged)` });
      return true;
    }
    if (r.kind === "unchanged") {
      if (r.etag) kept.seen[spec.id] = { etag: r.etag, sha256: kept.seen[spec.id]?.sha256 ?? null };
      okFeed(spec.id, false);
      // (T676 item 2) the index in use is the origin's: nothing asks for a newer app (a reader's own refusal of a
      // newer index included — the origin no longer serves it)
      feeds.set(spec.id, { ...feeds.get(spec.id)!, needsApp: null });
      o.feedGate?.note(spec.id, null);
      emit({ source: spec.id, kind: "unchanged", status: r.status, bytes: r.got, ms: now() - t0, before, after: before });
      return true;
    }
    try {
      await spec.apply?.(utf8(r.bytes), r.bytes);
    } catch (e) {
      if (isFeedTooNew(e)) {
        // (T676 item 2) an index for a newer app: the origin answered (checked), nothing is put in use (not "seen", so
        // the next check reads it again), nothing is reported; the loader's capture answers and the prompt is up
        okFeed(spec.id, false);
        feeds.set(spec.id, { ...feeds.get(spec.id)!, needsApp: e.need });
        (kept.refused ??= {})[spec.id] = { etag: r.etag, sha256: r.sha256, need: e.need };
        emit({ source: spec.id, kind: "app-too-old", status: r.status, bytes: r.got, ms: now() - t0, before,
               after: short(r.sha256), note: `needs app ≥ ${e.need}` });
        return true;
      }
      // refused by its loader (not a feed): not "seen", so the next check looks again; the loader keeps what it had
      if (kept.refused) delete kept.refused[spec.id];
      const error = `${spec.url}: ${said(e)}`;
      feeds.set(spec.id, failSource(feeds.get(spec.id)!, error, false));
      emit({ source: spec.id, kind: "failed", status: r.status, bytes: r.got, ms: now() - t0, error, errorClass: "apply",
             before, after: short(r.sha256) });
      return false;
    }
    kept.seen[spec.id] = { etag: r.etag, sha256: r.sha256 };
    if (kept.refused) delete kept.refused[spec.id];
    okFeed(spec.id, true);
    emit({ source: spec.id, kind: "changed", status: r.status, bytes: r.got, ms: now() - t0, before, after: short(r.sha256) });
    for (const l of [...feedListeners]) l(spec.id);
    return true;
  }

  const metered = () => !!o.network?.metered?.();
  /** (T1310) mobile data or a hotspot (not a slow line): Wi-Fi-only jobs wait on it */
  const expensive = () => (o.network?.expensive ? o.network.expensive() : metered());
  /** (T1310) the stage in flight may use mobile data (false: its system jobs are Wi-Fi only) */
  let stagedMetered = true;
  /** (T1310 review) the stage in flight is over `bigBytes`: only such a stage follows the reader's mobile-data setting */
  let stagedBig = false;
  /** (T1310) a stage in flight on Wi-Fi-only jobs reads "waiting-wifi" while the phone is on mobile data */
  const stagePhase = (): ReleasePhase => (!stagedMetered && expensive() ? "waiting-wifi" : "downloading");
  /** (T1310) the phase of the stage in flight follows the network (told on a change, and at every progress) */
  const rephase = () => {
    if (!staging || !release || (release.phase !== "downloading" && release.phase !== "waiting-wifi")) return;
    const ph = stagePhase();
    if (ph !== release.phase) { release = { ...release, phase: ph }; publish(); }
  };

  function startStage(m: Manifest, need: number): void {
    const spec = o.release!;
    if (staging || !release) return;
    newerOf = need;
    stagedBig = need > P.bigBytes;
    stagedMetered = !stagedBig || allowMetered;
    const wifi = !stagedMetered && expensive();
    release = { ...release, phase: wifi ? "waiting-wifi" : "downloading", target: m.data_release, targetDate: manifestDate(m),
                progress: { bytes: 0, of: wifi ? need : 0 }, queued: true };
    publish();
    const t0 = now(), from = spec.held()?.release ?? null;
    staging = spec.stage(m, (bytes, of) => {
      if (release?.phase === "downloading" || release?.phase === "waiting-wifi") {
        release = { ...release, phase: stagePhase(), progress: { bytes, of } }; publish();
      }
    }, { metered: stagedMetered }).then(
      (out) => {
        const bytes = release!.progress?.of ?? 0, ms = now() - t0;
        if ((out.kind === "staged" || out.kind === "waiting") && wentBack.has(m.data_release)) {
          // (T1330 review) the set this launch went back from: named, never offered (a stage started before the boot said so)
          settleRefused(m.data_release, "this launch went back from it", true);
        } else if (out.kind === "staged" || out.kind === "waiting") {
          emit({ source: "release", kind: "staged", bytes, ms, before: from, after: m.data_release,
                 ...(out.kind === "waiting" ? { note: "already installed" } : {}) });
          release = { ...release!, phase: "ready", refused: null, progress: null, error: null, failedAt: null, offline: false,
                      failures: 0 };
        } else if (out.kind === "in-use") {
          // nothing to install: the target is the set in use. Not ready, not updated.
          pending = null;
          emit({ source: "release", kind: "unchanged", bytes, ms, before: from, after: m.data_release, note: "in use" });
          release = { ...release!, phase: "current", newest: true, target: null, targetDate: null, progress: null };
        } else if (out.kind === "refused") {
          settleRefused(out.release ?? m.data_release, "this device refused it earlier");
        } else {
          // this app does not read the release's formats: the same named state as a release asking for a newer app
          pending = null;
          emit({ source: "release", kind: "app-too-old", bytes, ms, before: from, after: m.data_release, note: out.reason });
          release = { ...release!, phase: "app-too-old", target: m.data_release, targetDate: manifestDate(m), progress: null,
                      needsApp: m.minAppVersion ?? null };
        }
      },
      (e: unknown) => {
        emit({ source: "release", kind: "failed", bytes: release!.progress?.bytes ?? 0, ms: now() - t0, error: said(e),
               errorClass: errorClassOf(said(e), false), before: from, after: m.data_release, note: "stage" });
        release = { ...failSource(release!, said(e), false), phase: "current", target: null, targetDate: null,
                    progress: null };
        relSeen = null;          // the next check reads the manifest whole and tries again
        reschedule();
      },
    ).finally(() => { staging = null; reschedule(); publish(); });
  }

  /**
   * (T555) A release this device refused: the service stays on what is in use, says so (`refused`), and reports it once.
   * Nothing is pending, so no later check stages it again.
   */
  function settleRefused(id: string, why: string, alreadyReported = false): void {
    if (!release) return;
    pending = null;
    if (!refusedSeen.has(id)) {
      refusedSeen.add(id);
      emit({ source: "release", kind: "failed", after: id, error: `release ${id} was refused on this device`, note: why,
             errorClass: "refused" });
      if (!alreadyReported) reportFailure(new Error(`update: release ${id} was refused on this device (${why})`));
    }
    release = { ...release, phase: "current", target: null, targetDate: null, progress: null, refused: id };
  }

  /**
   * Stage the pending manifest. (T1310) A big download on mobile data is staged at once as Wi-Fi-only system downloads
   * (`startStage`: they start by themselves on Wi-Fi, the app open or not); only a slow line that is not mobile data holds
   * it (T254: a release set on one bar would starve every answer). A stage in flight follows the network (`rephase`).
   */
  function maybeStage(): void {
    const spec = o.release;
    if (staging) { rephase(); return; }
    if (!spec || !pending || !release || release.phase === "ready") return;
    if (wentBack.has(pending.data_release)) { pending = null; return; }
    const held = spec.held();
    if (!held) return;
    const need = spec.need ? spec.need(pending, held) : installBytes(pending, held);
    if (need > P.bigBytes && metered() && !allowMetered && (!expensive() || !spec.system?.())) {
      if (release.phase !== "waiting-wifi" || release.target !== pending.data_release || release.queued) {
        newerOf = need;
        // (T1310 review) HELD, nothing queued with the system: the bell says it waits, never that it downloads by itself
        release = { ...release, phase: "waiting-wifi", target: pending.data_release, targetDate: manifestDate(pending),
                    progress: { bytes: 0, of: need }, queued: false };
        publish();
      }
      return;
    }
    startStage(pending, need);
  }

  async function checkRelease(): Promise<boolean> {
    const spec = o.release;
    if (!spec || !release) return true;
    const held = spec.held();
    if (!held) return true;
    // a release already staged waits to be applied: one pending at a time, so nothing is fetched under it (T1310: nor
    // under a stage in flight, "waiting-wifi" on its Wi-Fi-only jobs)
    if (staging || release.phase === "ready" || release.phase === "downloading") return true;
    const t0 = now(), before = held.release ?? null;
    const r = await checkObject(spec.manifestUrl, relSeen, f);
    if (r.kind === "failed") {
      release = failSource(release, r.error, r.offline);
      emit({ source: "release", kind: "failed", status: r.status, bytes: 0, ms: now() - t0, error: r.error,
             errorClass: errorClassOf(r.error, r.offline), before });
      return false;
    }
    let tooOld: { m: Manifest; need: string } | null = null;
    if (r.kind === "changed") {
      let m: Manifest;
      try {
        m = parseManifestText(utf8(r.bytes));
      } catch (e) {
        const error = `${spec.manifestUrl}: ${said(e)}`;
        release = failSource(release, error, false);
        emit({ source: "release", kind: "failed", status: r.status, bytes: r.got, ms: now() - t0, error,
               errorClass: "parse", before });
        return false;
      }
      relSeen = { etag: r.etag, sha256: r.sha256 };
      const g = gate(m);
      const moved = releaseMoved(held, m);
      release = { ...release, newest: !moved };
      newerSet = moved ? { set: pointerFor(m), date: manifestDate(m) } : null;
      if (!g.ok && moved) tooOld = { m, need: g.need };
      pending = moved && g.ok && !wentBack.has(m.data_release) ? m : null;
      emit(tooOld ? { source: "release", kind: "app-too-old", status: r.status, bytes: r.got, ms: now() - t0, before,
                      after: m.data_release, note: `needs app ≥ ${tooOld.need}` }
        : { source: "release", kind: moved ? "changed" : "unchanged", status: r.status, bytes: r.got, ms: now() - t0,
            before, after: m.data_release });
    } else {
      if (r.etag && relSeen) relSeen = { ...relSeen, etag: r.etag };
      emit({ source: "release", kind: "unchanged", status: r.status, bytes: r.got, ms: now() - t0, before,
             after: release.phase === "app-too-old" ? release.target : before });
    }
    const t = now();
    release = { ...release, checkedAt: t, error: null, failedAt: null, offline: false, failures: 0 };
    kept.at.release = { checkedAt: t, updatedAt: release.updatedAt };
    if (tooOld) {
      // (T251) the data in use is kept; the release is named, and what it asks for
      release = { ...release, phase: "app-too-old", target: tooOld.m.data_release, targetDate: manifestDate(tooOld.m),
                  progress: null, needsApp: tooOld.need };
      return true;
    }
    if (!pending) {
      if (release.newest && !staging) await spec.takenBack?.().catch((e: unknown) => { reportFailure(e); });
      if (release.phase === "waiting-wifi" || (release.phase === "app-too-old" && r.kind === "changed"))
        release = { ...release, phase: "current", target: null, targetDate: null, progress: null, needsApp: null };
      return true;
    }
    if (release.phase === "app-too-old") release = { ...release, phase: "current", needsApp: null };
    maybeStage();
    return true;
  }

  /**
   * (T2091) A start that could not read the manifest says again what the last one knew: a newer release is out, and why it is
   * not in use. A download the system holds waits for a network, so it reads "waiting for Wi-Fi" until a check answers.
   */
  function recall(): void {
    const k = kept.newer, held = o.release?.held();
    if (!k || !held || !release || release.newest !== undefined) return;
    if (sameSet(k.set, held)) { delete kept.newer; save(); return; }
    newerSet = { set: k.set, date: k.date }; newerOf = k.of;
    const named = { target: k.set.release ?? null, targetDate: k.date };
    release = { ...release, newest: false, refused: k.refused,
      ...(k.phase === "app-too-old" && k.app === (o.appVersion?.version ?? null) ? { ...named, phase: k.phase, needsApp: k.needsApp }
        : k.phase === "waiting-wifi" || (k.phase === "downloading" && o.release?.system?.())
          ? { ...named, phase: "waiting-wifi" as const, progress: { bytes: 0, of: k.of }, queued: k.queued } : {}) };
    publish();
  }

  /** (T237) queued problem reports: sent alongside a check, never awaited by it, never failing it */
  const flushOutbox = () => {
    try { if (o.outbox && o.outbox.pending() > 0) void o.outbox.flush().catch(() => {}); } catch { /* next check */ }
  };

  // ── scheduling ──────────────────────────────────────────────────────────────────────────────────────────────────────
  let started = false;
  let seeded = false;
  let timer: unknown = null;
  let inflight: Promise<void> | null = null;
  let manualAsked = false;
  /** what the check under way asks for, and (T1692) the reader's own check waiting for it to end, when it asks for more */
  let running = { feeds: false, release: false };
  let queued: Promise<void> | null = null;
  let nextFeedAt = 0, nextReleaseAt = 0;
  const unsubs: (() => void)[] = [];

  const backoff = (failures: number, every: number) =>
    Math.min(every, Math.min(P.maxRetryMs, P.retryMs * 2 ** Math.max(0, failures - 1)));

  /** (T1762) when a last check was, 0 for never: one later than now was stamped while the phone's clock was ahead, says
   *  nothing of how old the data is, and counts as never — else nothing is checked until the clock gets there again */
  const lastAt = (at: number | null, t: number) => (at !== null && at <= t ? at : 0);

  function reschedule(): void {
    if (!started) return;
    const t = now();
    const worstFeed = Math.max(0, ...[...feeds.values()].map((s) => s.failures));
    const lastFeed = Math.min(...[...feeds.values()].map((s) => lastAt(s.error ? s.failedAt : s.checkedAt, t)));
    nextFeedAt = o.feeds.length
      ? (worstFeed > 0 ? t + backoff(worstFeed, P.feedEveryMs) : Math.max(t, lastFeed + P.feedEveryMs))
      : Infinity;
    if (release) {
      const last = lastAt(release.error ? release.failedAt : release.checkedAt, t);
      // (T1310) a stage in flight (a Wi-Fi-only one can wait for hours) reads nothing, so its check is due an interval
      // after now — never "overdue" every second against a `checkedAt` that cannot move under it. (T1692) The same for
      // a downloaded release waiting for its restart: `checkRelease` asks nothing then either
      nextReleaseAt = staging || release.phase === "ready" ? t + P.releaseEveryMs
        : release.failures > 0 ? t + backoff(release.failures, P.releaseEveryMs)
        : Math.max(t, last + P.releaseEveryMs);
    } else nextReleaseAt = Infinity;
    if (timer !== null) timers.clear(timer);
    const at = Math.min(nextFeedAt, nextReleaseAt);
    timer = Number.isFinite(at) ? timers.set(tick, Math.max(1000, at - t)) : null;
  }

  function tick(): void {
    timer = null;
    const t = now();
    // (T1762) due more than its interval from now: planned while the clock was ahead, so due now
    const due = (at: number, every: number) => t >= at - 500 || (Number.isFinite(at) && at - t > every);
    void service.check({ feeds: due(nextFeedAt, P.feedEveryMs), release: due(nextReleaseAt, P.releaseEveryMs) });
  }

  const service: UpdateService = {
    start() {
      if (started) return;
      started = true;
      if (o.lifecycle) unsubs.push(o.lifecycle.subscribe(() => {
        const t = now();
        const feedsDue = [...feeds.values()].some((s) => t - lastAt(s.checkedAt, t) > P.foregroundAfterMs.feeds);
        const relDue = !!release && t - lastAt(release.checkedAt, t) > P.foregroundAfterMs.release;
        if (feedsDue || relDue) void service.check({ feeds: feedsDue, release: relDue });
      }));
      if (o.network?.subscribe) unsubs.push(o.network.subscribe((online) => {
        if (!online) return;
        flushOutbox();
        // back online: whatever failed for want of a network is tried now, and a download waiting for Wi-Fi looks again
        const failed = [...feeds.values()].some((s) => s.offline && s.error) || !!(release?.offline && release.error);
        if (failed) void service.check({});
        else maybeStage();
      }));
      if (!seeded) recall();
      // the boot read the manifest an instant ago (`seedRelease`): the release is not asked again at start
      void service.check({ release: !seeded });
      if (seeded) maybeStage();
    },
    stop() {
      started = false;
      if (timer !== null) timers.clear(timer);
      timer = null;
      for (const u of unsubs.splice(0)) u();
    },
    check(c = {}) {
      const doFeeds = c.feeds ?? true, doRelease = c.release ?? true;
      // (T1692) the reader asked while a smaller check runs (the feeds alone, every 15 minutes): theirs runs after it,
      // so "checked" is never said of a release that was not asked for
      if (inflight && c.manual && ((doFeeds && !running.feeds) || (doRelease && !running.release)))
        return queued ??= inflight.then(() => { queued = null; return service.check(c); });
      if (c.manual) manualAsked = true;
      if (inflight) return inflight;
      running = { feeds: doFeeds, release: doRelease };
      runManual = !!c.manual;
      checking = true;
      if (c.manual) manual = null;
      publish();
      inflight = (async () => {
        const online = o.network ? o.network.online() : true;
        let ok = true;
        if (!online) {
          // offline by the device's own word: no request is made; the last good data stays in use
          const why = "offline";
          if (doFeeds) for (const s of o.feeds) {
            feeds.set(s.id, failSource(feeds.get(s.id)!, why, true));
            emit({ source: s.id, kind: "offline", errorClass: "offline" });
          }
          if (doRelease && release && !staging && release.phase !== "ready" && release.phase !== "downloading") {
            release = failSource(release, why, true);
            emit({ source: "release", kind: "offline", errorClass: "offline" });
          }
          ok = false;
        } else {
          flushOutbox();
          const work: Promise<boolean>[] = [];
          if (doFeeds) work.push(...o.feeds.map((s) => checkFeed(s)));
          if (doRelease) work.push(checkRelease());
          ok = (await Promise.all(work)).every(Boolean);
        }
        save();
        checking = false;
        runManual = false;
        if (manualAsked) { manual = { at: now(), ok }; manualAsked = false; }
      })().finally(() => {
        // cleared here, never inside the body: an offline check runs to its end before `inflight` is even assigned
        inflight = null;
        reschedule();
        publish();
      });
      return inflight;
    },
    snapshot: () => snap,
    subscribe(on) { listeners.add(on); return () => { listeners.delete(on); }; },
    seedRelease(m) {
      if (!release) return;
      seeded = true;
      const held = o.release?.held();
      const moved = !!held && releaseMoved(held, m), g = gate(m);
      pending = moved && g.ok && !wentBack.has(m.data_release) ? m : null;
      const t = now();
      release = { ...release, checkedAt: t, newest: held ? !moved : undefined };
      newerSet = moved ? { set: pointerFor(m), date: manifestDate(m) } : null;
      if (moved && !g.ok) {
        release = { ...release, phase: "app-too-old", target: m.data_release, targetDate: manifestDate(m), needsApp: g.need };
        emit({ source: "release", kind: "app-too-old", before: held?.release ?? null, after: m.data_release,
               note: `needs app ≥ ${g.need} (launch)` });
      }
      kept.at.release = { checkedAt: t, updatedAt: release.updatedAt };
      if (started) { reschedule(); maybeStage(); }
      publish();
    },
    applied(r, info) {
      if (!release) return;
      const t = now();
      emit({ source: "release", kind: "applied", before: info?.from ?? null, after: r, ...(info?.ms != null ? { ms: info.ms } : {}) });
      if (pending?.data_release === r) pending = null;
      // (T585 F12) a COLD START can apply a set staged earlier while this session is already on to a LATER release
      // (waiting for Wi-Fi, downloading, asking for a newer app): that state is about the later one and stays; only
      // "when was the data in use last updated" moves
      const later = release.target !== null && release.target !== r;
      release = later ? { ...release, updatedAt: t }
        : { ...release, phase: "current", target: null, targetDate: null, progress: null, updatedAt: t };
      kept.at.release = { checkedAt: release.checkedAt, updatedAt: t };
      save();
      publish();
      // what is in use moved: the manifest is read again whole at the next check, against the new set
      if (!later) relSeen = null;
    },
    notApplied(refused, why) {
      if (!release) return;
      // boot reported the rollback itself (`reportFailure`) and the app shows its banner: this is the service's state
      wentBack.add(refused);
      settleRefused(refused, why, true);
      relSeen = null;
      publish();
    },
    forget() {
      kept.seen = {};
      kept.refused = {};
      relSeen = null;
      save();
      emit({ source: "app", kind: "action", note: "validators forgotten: the next check downloads everything whole" });
    },
    allowMetered(on) {
      service.setMobileData(on ? "always" : "wifi");
    },
    setMobileData(next) {
      mobileData = next;
      mobileDataAnswered = true;
      allowMetered = next === "always";
      kept.mobileData = next;
      kept.allowMetered = allowMetered;
      save();
      publish();
      // (T1310) opted in while a stage waits on Wi-Fi-only jobs: its files go to the system again, mobile data allowed.
      // (T1310 review) opted OUT while a big stage may use mobile data: they go again Wi-Fi only (the system cannot change
      // a job's network: a job with bytes down starts again, said in the log), never on mobile data against the setting
      const to = allowMetered;
      if (staging && o.release?.remeter && stagedMetered !== to && (to || stagedBig)) {
        stagedMetered = to;
        rephase();
        o.release.remeter(to).catch((e: unknown) => {
          stagedMetered = !to;
          emit({ source: "release", kind: "failed", error: said(e), errorClass: errorClassOf(said(e), false), note: "mobile data" });
          // shown (the release's error, the sync badge) and reported, here at the catch (failSource's two halves)
          reportFailure(new Error(`update: ${said(e)}`));
          if (release) release = { ...release, error: said(e), offline: false, failedAt: now(), failures: release.failures + 1 };
          rephase();
          publish();
        });
      } else if (allowMetered) {
        // (T2091) a release only known from an earlier start: its manifest is read first
        if (release?.phase === "waiting-wifi" && !pending && started) void service.check({ feeds: false });
        else maybeStage();
      }
    },
    onFeedChange(on) { feedListeners.add(on); return () => { feedListeners.delete(on); }; },
  };
  return service;
}
