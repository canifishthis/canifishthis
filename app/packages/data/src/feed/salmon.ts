/**
 * (T211 part 2) THE LIVE DFO SALMON FEED, over HTTP: `{base}/index.json` (`dfo-feed/3`, `pipeline/regs/dfo_salmon/
 * live.py`) — the local tile server's `/feeds/dfo/` in dev, R2's `feeds/dfo/` in production, the same bytes.
 *
 * THE LAST CAPTURE IS KEPT (owner 2026-10-27). Every feed this device reads whole is written to `store` (a small file on
 * a phone, a browser storage key on the web); offline, or when the fetch fails, the last capture answers — with its own
 * time on the card. Only a device that has never captured one reads the release's salmon file alone. A capture that is
 * not a whole `dfo-feed/3` is never kept and never read.
 *
 * Asked once per `ttlMs` (the publisher runs every 6 h in season); every answer resolves, never rejects.
 *
 * (T521) ONE LOAD PATH for DFO's places no curated location knows: when the index counts any (`unplaced`), its
 * `unplaced.json` is read beside it, in the same fetch, and kept in the same capture (`unplacedRows`). A failed read
 * is reported (`reportFailure`) and the feed answers without the rows — the card's feed line says how many could not
 * be read (`salmonFeedLine`), never an empty list passed off as none.
 */
import type { Region } from "../pack.generated";
import { openProbe } from "../openProbe";
import { isFeedTooNew, reportFailure, parseDfoUnplaced, parseSalmonFeed, pickSalmon, SALMON_FEED_FORMAT, type FeedGate, type SalmonFacts,
         type SalmonFeed, loadOnceBy, runSliced, SEARCH_SLICE_MS, type Steps } from "@app/core";

export interface SalmonFeedStore { read(): string | null; write(text: string): void }
export interface SalmonFeedSource {
  /** The newest feed: fetched now, else the last captured, else null. */
  latest(): Promise<SalmonFeed | null>;
  /**
   * (T231) The update service fetched a changed feed whole: take it (kept as the capture, answered from now on without a
   * fetch). Throws when it is not a whole `dfo-feed/3`: nothing is changed.
   */
  offer?(text: string): void;
  /** (T1747) The last feed captured on this device, read now with no network; null: none. */
  captured?(): SalmonFeed | null;
  /** (T231) Bumped by every feed taken (`offer`): what holds an answer built from the feed asks again when it moves. */
  version?(): number;
  /** (T1671) Told when the feed grew by itself: DFO's not-yet-placed list came on a later try. */
  onMore?(fn: () => void): void;
}

export const SALMON_FEED_TTL_MS = 60 * 60_000;
/** (T1671) the not-yet-placed list that could not be read is asked again after this long, and at most `UNPLACED_TRIES` times */
export const UNPLACED_RETRY_MS = 2 * 60_000, UNPLACED_TRIES = 5;

export function httpSalmonFeed(base: string, store?: SalmonFeedStore, fetchImpl: typeof fetch = fetch,
                               opts: { ttlMs?: number; now?: () => number;
                                       /** (T676 item 2) refuses an index newer than this app: the capture answers */
                                       gate?: FeedGate } = {}): SalmonFeedSource {
  const ttl = opts.ttlMs ?? SALMON_FEED_TTL_MS, now = opts.now ?? Date.now;
  let held: { at: number; p: Promise<SalmonFeed | null> } | null = null;
  const root = base.replace(/\/$/, "");
  /** a capture, its kept unplaced rows checked as a fresh read is (`parseDfoUnplaced`) */
  const readFeed = (text: string): SalmonFeed | null => {
    const raw = JSON.parse(text) as { unplacedRows?: unknown };
    const f = parseSalmonFeed(raw);
    return f && raw.unplacedRows !== undefined ? { ...f, unplacedRows: parseDfoUnplaced(raw.unplacedRows) } : f;
  };
  const captured = (): SalmonFeed | null => {
    try { const t = store?.read(); return t ? readFeed(t) : null; } catch { return null; }
  };
  /** (T521) the index's unplaced places read beside it, and the whole kept as the capture */
  const complete = async (f: SalmonFeed, tries = 1): Promise<SalmonFeed> => {
    let out: SalmonFeed = f;
    if (f.unplaced !== 0) {
      try {
        const r = await fetchImpl(`${root}/unplaced.json`, { cache: "no-store" });
        if (!r.ok) throw new Error(`dfo unplaced.json: HTTP ${r.status}`);
        out = { ...f, unplacedRows: parseDfoUnplaced(JSON.parse(await r.text())) };
      } catch (e) { reportFailure(e); /* the feed answers without them; its line says how many were not read */
        if (tries < UNPLACED_TRIES) setTimeout(() => void again(f, tries + 1), UNPLACED_RETRY_MS); }
    } else out = { ...f, unplacedRows: [] };
    // (T1671) a slow read of an older feed (a retry above all) never lands on a newer one kept meanwhile
    const kept = captured();
    if (kept && kept.at > out.at) return out;
    try { store?.write(JSON.stringify(out)); } catch { /* a cache: a refused write only costs the next offline open */ }
    return out;
  };
  /** (T1671) the list asked for again, for the feed still held; read: the feed is taken anew, as an offered one is */
  const again = async (f: SalmonFeed, tries: number): Promise<void> => {
    const was = held;
    if (!was || (await was.p)?.at !== f.at) return;           // a newer feed came meanwhile, with its own list
    const got = await complete(f, tries);
    if (!got.unplacedRows || held !== was) return;
    held = { at: was.at, p: Promise.resolve(got) };
    version += 1;
    more?.();
  };
  let version = 0, more: (() => void) | null = null;
  const get = async (): Promise<SalmonFeed | null> => {
    try {
      const r = await fetchImpl(`${root}/index.json`, { cache: "no-store" });
      // (T676) an HTTP refusal (a 404, a 500) is REPORTED, as in-season's is (T368); the capture answers meanwhile. The
      // hourly re-ask does not flood: the crash reporter sends one error once a run (digits folded, so every status is
      // one report) and at most `maxPerRun` a run (ui/crashReport.ts)
      if (!r.ok) throw new Error(`dfo index.json: HTTP ${r.status}`);
      const raw: unknown = JSON.parse(await r.text());
      opts.gate?.check(raw, "dfo");     // (T676 item 2) an index for a newer app: the capture answers, the prompt is up
      const f = parseSalmonFeed(raw);
      // (T556) a body that came back but is not a feed this app reads (another format: a bump this build predates) is
      // REPORTED, as in-season's is (T548); the capture — else the release's salmon file — answers meanwhile
      if (!f) throw new Error(`dfo index.json: not a readable ${SALMON_FEED_FORMAT} feed — refused`);
      const was = captured();
      if (!was || f.at >= was.at) return await complete(f);
    } catch (e) {
      // offline, or not a feed: the capture answers, its age said; (T368) not offline: reported. (T676 item 2) A feed for
      // a newer app is a known state, not a failure: the gate holds it for the update prompt
      if (!isFeedTooNew(e)) reportFailure(e);
    }
    return captured();
  };
  return {
    latest() {
      const t = now();
      // (T1762) read at a time still to come: the phone's clock was ahead then, and is put right
      if (!held || t - held.at > ttl || held.at > t) held = { at: t, p: get() };
      return held.p;
    },
    offer(text) {
      const raw: unknown = JSON.parse(text);
      opts.gate?.check(raw, "dfo");     // (T676 item 2) throws for a newer app: the service keeps it unseen and says so
      const f = parseSalmonFeed(raw);
      if (!f) throw new Error("not a dfo-feed/3 feed");
      held = { at: now(), p: complete(f) };   // (T521) its unplaced places read beside it, as a fetch does
      version += 1;
    },
    captured,
    version: () => version,
    onMore: (fn) => { more = fn; },
  };
}

/** (T1747) The salmon answer with no word from the network: the release's files under the last feed captured on this device. */
export interface SalmonOnDevice { salmonOnDevice(regions?: readonly Region[]): Promise<SalmonFacts | null> }

/**
 * The release loader with the feed laid over its salmon (`pickSalmon`), so the card (`loader.salmon()`) and the map
 * (`source.salmonFacts()`) read ONE answer. Asked once per loader: the Standard / Salmon toggle never re-fetches. Every
 * other read is the loader's own (delegated, not copied).
 */
/**
 * (T287) The same release facts under the same capture answer with the same object: a re-render over the same loader
 * hands the map the facts it is drawing, and nothing is relabelled.
 */
/** (T1949) The same capture: DFO's file of that time, with the same not-yet-placed list. */
const sameFeed = (a: SalmonFeed | null, b: SalmonFeed | null): boolean =>
  a === b || (!!a && !!b && a.at === b.at && a.unplacedRows?.length === b.unplacedRows?.length);
const PICKED = new WeakMap<SalmonFacts, { live: SalmonFeed | null; out: SalmonFacts }>();
function picked(f: SalmonFacts, live: SalmonFeed | null): SalmonFacts {
  const was = PICKED.get(f);
  // (T1949) the saved closures drawn first and a live answer that says the same: one object, so the map paints once
  if (was && sameFeed(was.live, live)) return was.out;
  // (T716) timed in the test bed's build: the composition is once per release head and feed (`withSalmonFeed`)
  const out = openProbe.work("dfo pick", () => pickSalmon(f, live));
  PICKED.set(f, { live, out });
  return out;
}

function* chainSteps(f: SalmonFacts): Steps<SalmonFacts> {
  for (let c = 0; c < f.chains; c++) { void f.payload.chains[c]; yield; }
  return f;
}
/**
 * The map's answer, every chain of it made ready in slices. Each is made when first read (T716), and the map reads them all in the one
 * render that is handed the facts: 1,161 chains held a slow phone for seconds, and a water tapped then waited. A page reads its own few.
 */
const forMap = (f: SalmonFacts): Promise<SalmonFacts> => openProbe.workAsync("salmon chains", () => runSliced(chainSteps(f), SEARCH_SLICE_MS));

export function withLiveSalmon<L extends { salmon(regions?: readonly Region[]): Promise<SalmonFacts | null> }>(
  loader: L, feed?: SalmonFeedSource): L & Partial<SalmonOnDevice> {
  if (!feed) return loader;
  // per set of slices asked (a page's region; every one for the map): the feed is fetched once (`latest`) either way
  const live = loadOnceBy<string, SalmonFacts | null>();
  let version = 0;
  const out = Object.create(loader) as L & SalmonOnDevice;
  // it stands in only while the feed is on its way: it never takes the place of an answer kept already (`picked`)
  out.salmonOnDevice = async (regions) => {
    const f = await loader.salmon(regions), kept = feed.captured?.() ?? null;
    if (!f) return f;
    const saved = PICKED.has(f) && !sameFeed(PICKED.get(f)!.live, kept) ? pickSalmon(f, kept) : picked(f, kept);
    return regions ? saved : forMap(saved);
  };
  out.salmon = (regions?: readonly Region[]) => {
    // (T231) keyed by the feed's version too: a feed the update service took is read at the next ask
    const at = feed.version?.() ?? 0;
    // (T1706) an older version is never asked for again: kept, each held its own copy of the salmon (1.8 MB an update)
    if (at !== version) { live.clear(); version = at; }
    const key = regions ? [...regions].sort().join(",") : "*";
    return live.get(key, () => loader.salmon(regions).then(async (f) => {
      if (!f) return f;
      const now = picked(f, await feed.latest().catch(() => null));
      return regions ? now : forMap(now);
    }));
  };
  return out;
}
