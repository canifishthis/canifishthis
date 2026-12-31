/**
 * (T2165) THE RIVER LISTS OF THE GAUGE FEED, kept on the device (core riverLists.ts says what they are). Nothing writes them yet: while the
 * index names none, this asks for nothing and answers null, and the app reads the release's own lists.
 *
 * TAKEN AT A START, NEVER IN THE MIDDLE OF ONE. A release that is opened takes the lists the device holds then and keeps to them, so nothing
 * waits for the network and the map and the sheet never read two. A new file is fetched behind (verified), checked whole, kept, and used from
 * the next start. When the index names none for these sections any more, the kept file is dropped, also one still on its way, and the next
 * start reads the release's own.
 *
 * What the model points say moves with the feed: `points` answers what this session last read and never waits; a new file is told (`onPoints`).
 * It counts only for the lists it was named with, and goes at once when the index stops naming it.
 *
 * A file that cannot be used is REPORTED and never kept (W46); what the app then reads is the release's lists, as without a feed.
 */
import { decodeRiverLists, decodeRiverPoints, environmentError, isEnvironment, loadOnceBy, reportFailure, reportOnce, riversRef, trimTrailingSlashes,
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

export function httpRivers(base: string, store: RiverStore | null, fetchImpl: typeof fetch = fetch,
                           opts: { onPoints?: () => void; sleep?: (ms: number) => Promise<void> } = {}): RiverFeed {
  const root = trimTrailingSlashes(base);
  const json = async (f: FeedFile): Promise<unknown> =>
    JSON.parse(decoder.decode(await fetchVerifiedResilient(`${root}/${f.url}`, f, { fetchImpl, ...(opts.sleep ? { sleep: opts.sleep } : {}) })));
  /** the sections in use, once a release asked; the sha of what the device keeps */
  let mine: string | null = null, kept: string | null = null;
  let index: { readonly of: unknown } | null = null;   // the feed's own newest; null: none yet
  /** what the newest index names for the sections in use */
  let ref: RiversRef | null = null;
  let held: { sha256: string; points: RiverPoints } | null = null;
  /** the sha of the lists in use this session, "" while none are */
  let using = "";
  /** one write after the other, so a file taken back is never written over the taking back; a failed one is reported and the next start asks again */
  let line = Promise.resolve();
  const keep = (text: string): Promise<void> => (line = line.then(() => store?.write(text)).catch(reportFailure));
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
    if (!store || !index || mine === null) return;
    const handles = mine;
    try { ref = riversRef(index.of, handles); } catch (e) {
      ref = null;
      reportOnce(`river lists: ${e instanceof Error ? e.message : String(e)}`, e);
    }
    // the model's word goes at once when it is taken back, or is another file's: a list in use counts only the points given with it
    if (!ref?.points || ref.lists.sha256 !== using) held = null;
    if (ref === null) {
      // TAKEN BACK: also a file on its way is not kept (below), and the next start reads the release's own
      if (kept !== null) { kept = null; void keep(""); }
      return;
    }
    const { lists, points } = ref;
    if (lists.sha256 !== kept) void once(lists, async (doc) => {
      decodeRiverLists(doc, handles);
      if (ref?.lists.sha256 !== lists.sha256) return;   // the index moved on while it came
      kept = lists.sha256;
      await keep(JSON.stringify({ sha256: lists.sha256, doc }));
    });
    if (points && lists.sha256 === using && points.sha256 !== held?.sha256) void once(points, (doc) => {
      const got = decodeRiverPoints(doc);
      if (ref?.points?.sha256 !== points.sha256 || ref.lists.sha256 !== using) return;   // the index moved on while it came
      held = { sha256: points.sha256, points: got };
      opts.onPoints?.();
    });
  };

  /** the device's answer, or a failure after 3 s: a store that hangs must not hold the rivers' colours */
  const soon = async (read: Promise<string | null>): Promise<string | null> => {
    let late: ReturnType<typeof setTimeout> | undefined;
    try { return await Promise.race([read, new Promise<null>((_, no) => { late = setTimeout(() => { no(environmentError(new Error("river lists: the device gave no answer in 3 s"))); }, 3000); })]); } finally { clearTimeout(late); }
  };
  const answers = loadOnceBy<string, RiverLists | null>();
  const open = async (handles: string): Promise<RiverLists | null> => {
    let lists: RiverLists | null = null;
    try {
      const text = store ? await soon(store.read()) : null;
      if (text) {
        const k = JSON.parse(text) as { sha256?: unknown; doc?: { section_handles?: unknown } };
        // kept for the sections before a data update: not a failure, and the feed's next file replaces it
        if (k.doc?.section_handles === handles) lists = decodeRiverLists(k.doc, handles);
        kept = typeof k.sha256 === "string" && lists ? k.sha256 : "";
      }
    } catch (e) { if (!isEnvironment(e)) kept = ""; reportFailure(e); }   // a device that refuses its store keeps nothing to drop
    mine = handles;
    using = (lists && kept) || "";
    follow();
    return lists;
  };

  return {
    lists: (handles) => answers.get(handles, () => open(handles)),
    note(next) {
      index = { of: next };
      follow();
    },
    points: () => held?.points ?? null,
  };
}
