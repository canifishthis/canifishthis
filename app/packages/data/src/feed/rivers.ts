/**
 * (T2165) THE RIVER LISTS OF THE GAUGE FEED, kept on the device (core riverLists.ts says what they are). Nothing writes them yet: while the
 * index names none, this asks for nothing and answers null, and the app reads the release's own lists.
 *
 * TAKEN AT A START, NEVER IN THE MIDDLE OF ONE. A release that is opened takes the lists the device holds then and keeps to them, so nothing
 * waits for the network and the map and the sheet never read two. A new file is fetched behind (verified), checked whole, kept, and used from
 * the next start. When the index names none any more, the kept file is dropped, and the next start reads the release's own.
 *
 * What the model points say moves with the feed: `points` answers what this session last read and never waits; a new file is told (`onPoints`).
 *
 * A file that cannot be used is REPORTED and never kept (W46); what the app then reads is the release's lists, as without a feed.
 */
import { decodeRiverLists, decodeRiverPoints, isEnvironment, loadOnceBy, reportFailure, reportOnce, riversRef, trimTrailingSlashes,
         type FeedFile, type RiverLists, type RiverPoints, type RiversRef } from "@app/core";
import { fetchVerifiedResilient } from "../net/verified";

/** The kept lists as text ("" and null: none). */
export interface RiverStore { read(): Promise<string | null>; write(text: string): Promise<void> }

export interface RiverFeed {
  /** The lists kept for this cut of the sections, or null; the same answer while the app runs. Never rejects. */
  lists(handles: string): Promise<RiverLists | null>;
  /** An index the feed itself just gave (never a kept one). */
  note(index: unknown): void;
  /** What the model points last said; null while no lists are in use or none was read. */
  points(): RiverPoints | null;
}

const decoder = new TextDecoder();

export function httpRivers(base: string, store: RiverStore, fetchImpl: typeof fetch = fetch,
                           opts: { onPoints?: () => void; sleep?: (ms: number) => Promise<void> } = {}): RiverFeed {
  const root = trimTrailingSlashes(base);
  const json = async (f: FeedFile): Promise<unknown> =>
    JSON.parse(decoder.decode(await fetchVerifiedResilient(`${root}/${f.url}`, f, { fetchImpl, ...(opts.sleep ? { sleep: opts.sleep } : {}) })));
  /** the sections in use, once a release asked; the sha of what the device keeps */
  let mine: string | null = null, kept: string | null = null;
  let last: RiversRef | null | undefined;   // undefined: no index of the feed's own yet
  let held: { sha256: string; points: RiverPoints } | null = null;
  let inUse = false;
  /** a file being fetched, and the ones this session could not use (not asked for again) */
  const coming = new Set<string>(), bad = new Set<string>();

  const once = async (f: FeedFile, take: (doc: unknown) => Promise<void> | void): Promise<void> => {
    if (coming.has(f.sha256) || bad.has(f.sha256)) return;
    coming.add(f.sha256);
    try { await take(await json(f)); } catch (e) {
      if (!isEnvironment(e)) bad.add(f.sha256);
      reportFailure(e);   // the line down is not reported (T368), and the next index asks again
    } finally { coming.delete(f.sha256); }
  };

  /** What the newest index asks for, once a release has said which sections are in use. */
  const follow = (): void => {
    if (last === undefined || mine === null) return;
    const ref = last, handles = mine;
    if (ref === null) {
      held = null;
      if (kept !== null) { kept = null; store.write("").catch(reportFailure); }
      return;
    }
    // lists for another cut of the sections: this device's own stay until it takes that release (as the run timing's do)
    if (ref.section_handles !== handles) return;
    const { lists, points } = ref;
    if (lists.sha256 !== kept) void once(lists, async (doc) => {
      decodeRiverLists(doc, handles);
      await store.write(JSON.stringify({ sha256: lists.sha256, doc }));
      kept = lists.sha256;
    });
    if (points && inUse && points.sha256 !== held?.sha256) void once(points, (doc) => {
      held = { sha256: points.sha256, points: decodeRiverPoints(doc) };
      opts.onPoints?.();
    });
  };

  const answers = loadOnceBy<string, RiverLists | null>();
  const open = async (handles: string): Promise<RiverLists | null> => {
    let lists: RiverLists | null = null;
    try {
      const text = await store.read();
      if (text) {
        const k = JSON.parse(text) as { sha256?: unknown; doc?: { section_handles?: unknown } };
        // kept for the sections before a data update: not a failure, and the feed's next file replaces it
        if (k.doc?.section_handles === handles) lists = decodeRiverLists(k.doc, handles);
        kept = typeof k.sha256 === "string" && lists ? k.sha256 : "";
      }
    } catch (e) { kept = ""; reportFailure(e); }
    mine = handles;
    inUse = lists !== null;
    follow();
    return lists;
  };

  return {
    lists: (handles) => answers.get(handles, () => open(handles)),
    note(index) {
      try { last = riversRef(index); } catch (e) { reportOnce(`river lists: ${e instanceof Error ? e.message : String(e)}`, e); return; }
      follow();
    },
    points: () => (inUse ? held?.points ?? null : null),
  };
}
