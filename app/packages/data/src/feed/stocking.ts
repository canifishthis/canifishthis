/**
 * (T200) THE STOCKED FISH, over HTTP: `{base}/index.json` (`stocking-feed/1`, the feeds worker's once-a-day copy of GoFishBC's
 * list), R2's `feeds/stocking/` on the data origin. NOT the release.
 *
 * THE LAST CAPTURE IS KEPT, as for the other feeds, and is answered AT ONCE (`kept`): the page never waits for the network when it
 * has a copy. A fetch that fails, or an index this app does not read, leaves the capture.
 * NO FILE (404) IS NOT A FAILURE: the feed is not published yet, or was taken back. The app then shows no stocking it has not
 * already kept, and reports nothing.
 */
import { isFeedTooNew, parseStockingFeed, reportFailure, stockingFeedRefusal, type FeedGate, type StockingFeed } from "@app/core";

export interface StockingStore { read(): string | null; write(text: string): void }
export interface StockingSource {
  /** the last capture, at once; null: none on this device */
  kept(): StockingFeed | null;
  /** the newest: fetched at most once an hour, else the capture, else null. Never rejects. */
  latest(): Promise<StockingFeed | null>;
  /** the last ask got no answer (not: there is no file). True until one does: the page asks again. */
  lost(): boolean;
  /** (T2211) "Try again": an ask still on its way is given up, so the next `latest` sends a new one */
  resend(): void;
  /** a stocking alert was opened: the check that made it may have put a newer capture on the device. It is taken now, and the next
   *  `latest` asks the network again, also within the hour. Tells the listeners. */
  look(): void;
  /** `useSyncExternalStore`: how many times it was told to look */
  subscribe(listener: () => void): () => void;
  looks(): number;
}

const STOCKING_TTL_MS = 60 * 60_000;

export function httpStocking(base: string, store?: StockingStore, fetchImpl: typeof fetch = fetch,
                             opts: { ttlMs?: number; now?: () => number; gate?: FeedGate } = {}): StockingSource {
  const url = `${base.replace(/\/$/, "")}/index.json`, ttl = opts.ttlMs ?? STOCKING_TTL_MS, now = opts.now ?? Date.now;
  let held: { at: number; p: Promise<StockingFeed | null>; ctl: AbortController } | null = null;
  /** the feed in hand and its text: an unchanged file answers the same object, so nothing on screen moves */
  let mine: { text: string; feed: StockingFeed } | null = null;
  let looked = false, lost = false, looks = 0;
  const listeners = new Set<() => void>();
  const kept = (): StockingFeed | null => {
    if (!looked) adopt();
    return mine?.feed ?? null;
  };
  /** the device's copy, when it is newer than the one in hand */
  const adopt = (): void => {
    looked = true;                                    // a damaged copy is said once, not at every ask
    const text = store?.read();
    if (!text || text === mine?.text) return;
    try {
      const raw: unknown = JSON.parse(text), feed = parseStockingFeed(raw);
      if (!feed) throw new Error(`the kept stocking index: ${stockingFeedRefusal(raw)}`);
      if (!mine || feed.checkedAt > mine.feed.checkedAt) mine = { text, feed };
    } catch (e) { reportFailure(e); }
  };
  /** reads the index into `mine`; throws when it cannot be had or read */
  const read = async (got: { answer: boolean }, signal: AbortSignal): Promise<void> => {
    const r = await fetchImpl(url, { cache: "no-store", signal });
    if (r.status === 404) return;
    if (!r.ok) throw new Error(`stocking index.json: HTTP ${r.status}`);
    const text = await r.text(), was = kept();
    got.answer = true;                                // what follows is a fault of the file: asking again gives the same
    if (mine?.text === text) return;
    const raw: unknown = JSON.parse(text);
    opts.gate?.check(raw, "stocking");
    const feed = parseStockingFeed(raw);
    if (!feed) throw new Error(`stocking index.json: ${stockingFeedRefusal(raw)}`);
    if (feed.unread) reportFailure(new Error(`stocking index.json: ${feed.unread} rows unreadable, dropped`));
    if (was && feed.checkedAt < was.checkedAt) return;   // an older copy from a cache on the way
    mine = { text, feed };
    try { store?.write(text); } catch (e) { reportFailure(e); }   // costs the next offline open
  };
  return {
    kept,
    lost: () => lost,
    resend() { const h = held; if (!h || !lost) return; held = null; h.ctl.abort(); },
    look() { adopt(); held = null; looks += 1; for (const l of [...listeners]) l(); },
    subscribe(l) { listeners.add(l); return () => { listeners.delete(l); }; },
    looks: () => looks,
    latest() {
      const t = now();
      if (!held || t - held.at > ttl || held.at > t) {
        const got = { answer: false }, ctl = new AbortController();
        const h: NonNullable<typeof held> = { at: t, ctl, p: read(got, ctl.signal).then(() => { if (held === h) lost = false; }, (e: unknown) => {
          if (ctl.signal.aborted) return;             // given up for a new one (`resend`)
          if (isFeedTooNew(e)) return;                // the gate raises the update prompt
          reportFailure(e);                           // (says nothing when it is only the line that is down)
          if (held === h) { held = null; lost = !got.answer; }               // asked again next time, not in an hour
        }).then(kept) };
        held = h;
      }
      return held.p;
    },
  };
}
