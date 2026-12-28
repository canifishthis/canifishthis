/**
 * (T230) THE PROVINCIAL IN-SEASON CHANGES, over HTTP: `{base}/index.json` (the T225 worker's `inseason-feed/1`) and
 * `{base}/matches.json` (`inseason-links/4`, ONE file for every release, T673; `pipeline.regs.inseason.publish`) — the local tile server's
 * `/feeds/inseason/` in dev, R2's `feeds/inseason/` in production, the same bytes.
 *
 * THE LAST CAPTURE IS KEPT, as for the DFO feed: every whole pair this device reads is written to `store`; offline, or
 * when a fetch fails, the last capture answers. A feed fetched without its links (links missing or unreadable) is
 * kept with the captured links, never with none: an outage of one file must not turn matched changes into the
 * "not on the map yet" notice. Asked once per `ttlMs`; every answer resolves, never rejects.
 *
 * (T1658) CHANGES WITH NO LINKS ARE ASKED FOR AGAIN SOON. A device with no captured links whose `matches.json` did not come
 * places no change on any water: that answer stands for `INSEASON_RETRY_MS` (doubling to `INSEASON_RETRY_MAX_MS` while it
 * keeps failing), never for the hour, and the water pages say so meanwhile (core `inSeasonUnplaced`). The same where the
 * retry gets the links and loses `index.json`, and where a fresh device got no index at all.
 */
import { INSEASON_FAILURES, inSeasonFeedRefusal, inSeasonRowsRefused, isFeedTooNew, parseInSeasonFeed, reported, parseInSeasonLinks,
         type FeedGate, type InSeasonFeed, type InSeasonLinks } from "@app/core";

export interface InSeasonStore { read(): string | null; write(text: string): void }
export interface InSeasonData {
  readonly feed: InSeasonFeed; readonly links: InSeasonLinks | null;
  /** (T1994, r82-lost-3) there are no links because their file did not come, and it is asked for again: which changes are on the map is not
   *  known yet. Absent with `links` null: the file came and this app cannot read it (reported; the bell lists every change, T673). */
  readonly linksLost?: true;
}
export interface InSeasonSource {
  /** The newest pair: fetched now, else the last captured, else null. */
  latest(): Promise<InSeasonData | null>;
  /** (T1960) The last captured pair, read from this device now, with no request: what a page shows while `latest()` is asked. */
  saved?(): InSeasonData | null;
  /** (T231) The update service saw the feed move: forget what is held, so the next `latest()` fetches the pair. */
  refresh?(): void;
  /**
   * (T548) The update service's apply: the index it fetched, THROWING when it is not a readable `inseason-feed/1` (a
   * format bump; T548 item 4: a row the app cannot read is dropped, not the feed) — so the service shows and reports it and does not mark the feed seen —
   * else as `refresh`.
   */
  offer?(text: string): void;
  /**
   * (T700) Why the newest fetch could not be READ (an index in a format this app does not read), or null: the inbox
   * shows a line for it (`INBOX_WORDS.failure`) while the capture answers. Offline is not one. It is also reported.
   */
  failure?(): string | null;
  /** (T548 L5) the newest fetch was refused for its ROWS (more than half unreadable): how many of how many; else null */
  failureRows?(): { readonly unread: number; readonly of: number } | null;
}

export const INSEASON_TTL_MS = 60 * 60_000;
/** (T1658) how soon a feed read without its links is read again, and the longest wait while it keeps failing */
export const INSEASON_RETRY_MS = 30_000, INSEASON_RETRY_MAX_MS = 5 * 60_000;

export function httpInSeason(base: string, store?: InSeasonStore, fetchImpl: typeof fetch = fetch,
                             opts: { ttlMs?: number; now?: () => number;
                                     /** (T676 item 2) refuses an index newer than this app: the capture answers */
                                     gate?: FeedGate } = {}): InSeasonSource {
  const ttl = opts.ttlMs ?? INSEASON_TTL_MS, now = opts.now ?? Date.now;
  const root = base.replace(/\/$/, "");
  let held: { at: number; ttl: number; p: Promise<InSeasonData | null> } | null = null;
  /** (T1658) a file of the newest read did not come (no answer, not another format's), and how many reads in a row left the
   *  answer without its links for that: EITHER file, since a read that gets the links and loses the index places nothing too */
  let fileLost = false, lostRuns = 0;
  let failure: string | null = null;
  let failureRows: { unread: number; of: number } | null = null;
  /** (T1692) the index the update service handed over, until one is fetched here: it has already reached this phone */
  let offered: unknown = null;
  const pair = (feed: InSeasonFeed, links: InSeasonLinks | null, lost: boolean): InSeasonData =>
    ({ feed, links, ...(!links && lost && feed.rows.length ? { linksLost: true as const } : {}) });
  const captured = (): InSeasonData | null => {
    try {
      const t = store?.read();
      if (!t) return null;
      const j = JSON.parse(t) as { feed?: unknown; links?: unknown; linksUnread?: unknown };
      const feed = parseInSeasonFeed(j.feed);
      return feed ? pair(feed, parseInSeasonLinks(j.links), j.links == null && !j.linksUnread) : null;
    } catch { return null; }
  };
  // (T368) OFFLINE reads as "nothing new": the captured copy below answers, its age with it. An HTTP refusal or a body
  // that will not parse answers the same way but is REPORTED (and shown: the update service's own check of this feed
  // fails on the sync badge) — never a silent "no in-season changes".
  const getJson = async (name: string): Promise<unknown> => {
    try {
      const r = await fetchImpl(`${root}/${name}`, { cache: "no-store" });
      if (!r.ok) throw new Error(`in-season ${name}: HTTP ${r.status}`);
      return JSON.parse(await r.text());
    } catch (e) { return reported(null)(e); }
  };
  const tooNew = (f: unknown): boolean => {
    try { opts.gate?.check(f, "inseason"); return false; } catch (e) { if (isFeedTooNew(e)) return true; throw e; }
  };
  const get = async (): Promise<InSeasonData | null> => {
    const [fetched, l] = await Promise.all([getJson("index.json"), getJson("matches.json")]);
    fileLost = fetched === null || l === null;     // (T1692) the handed-over index may answer meanwhile: the read is still asked again soon
    // (T1692) the line was cut after the update service read the new index: that copy answers, so a new notice shows
    // now and not at the next hourly read. Its links may be missing, and then it is in the bell's list
    if (fetched !== null) offered = null;
    const f = fetched ?? offered;
    // (T676 item 2) an index for a newer app: not a failure (no line, no report), the capture answers, the prompt is up
    if (f !== null && tooNew(f)) { failure = null; failureRows = null; return captured(); }
    const feed = parseInSeasonFeed(f);
    // (T548) a body that came back but is not a feed this app reads is REPORTED; the capture answers meanwhile.
    // (T700) and held as this source's `failure()`, for the inbox's line, until a readable one comes back
    // (T548 L5) the words say why: a format, a missing field, or more than half the rows (how many, which)
    if (f !== null && !feed) {
      failure = `in-season index.json: ${inSeasonFeedRefusal(f) ?? "refused"} — refused`;
      const rows = inSeasonRowsRefused(f);
      failureRows = rows ? { unread: rows.unread, of: rows.of } : null;
      reported(null)(new Error(failure));
    } else if (feed) { failure = null; failureRows = null; }
    // (T548 item 4) a row it could not read was dropped, the rest kept: REPORTED (a fresh read only; the capture's own
    // dropped rows were reported when it was read)
    if (feed?.unread) reported(null)(new Error(INSEASON_FAILURES.unreadRows(feed.unreadRows ?? [])));
    const was = captured();
    if (!feed || (was && feed.fetchedAt < was.feed.fetchedAt)) return was;
    // (T520) links that came back but will not read (another format, a notice it cannot place) are REPORTED, naming the
    // format seen (T673: an app older or newer than the file); the captured links answer meanwhile, so matched changes
    // do not turn into the "not on the map yet" notice — with none captured, every change is in that notice (the bell)
    const read = parseInSeasonLinks(l);
    if (l !== null && !read) reported(null)(new Error(INSEASON_FAILURES.unreadableLinks((l as { format?: unknown } | null)?.format)));
    const links = read ?? was?.links ?? null;
    try { store?.write(JSON.stringify({ feed: f, links, ...(!links && l !== null ? { linksUnread: true } : {}) })); } catch { /* a cache: costs only the next offline open */ }
    return pair(feed, links, l === null);
  };
  return {
    latest() {
      const t = now();
      // (T1762) read at a time still to come: the phone's clock was ahead then, and is put right
      if (!held || t - held.at > held.ttl || held.at > t) {
        const mine: { at: number; ttl: number; p: Promise<InSeasonData | null> } = { at: t, ttl, p: get().then((d) => {
          lostRuns = !d?.links && fileLost ? lostRuns + 1 : 0;
          if (lostRuns) mine.ttl = Math.min(ttl, INSEASON_RETRY_MAX_MS, INSEASON_RETRY_MS * 2 ** (lostRuns - 1));
          return d;
        }) };
        held = mine;
      }
      return held.p;
    },
    saved: captured,
    refresh() { held = null; },
    failure: () => failure,
    failureRows: () => failureRows,
    offer(text) {
      const raw: unknown = JSON.parse(text);
      opts.gate?.check(raw, "inseason");   // (T676 item 2) throws for a newer app: the service keeps it unseen and says so
      const why = inSeasonFeedRefusal(raw);   // (T548 L5) the words say why (the rows: how many of how many, which)
      if (why) throw new Error(why);
      offered = raw;
      held = null;
    },
  };
}
