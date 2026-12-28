/**
 * (T199) THE RUN TIMING, over HTTP: `{base}/index.json` (runtiming-index/1) and the two files it names — the runs and
 * the paint index — each fetched VERIFIED against the index's decoded bytes and sha256 (`fetchVerified`). (T1955, owner 2026-12-25)
 * They are the size of a release file (827 kB), so they come as one does (`fetchVerifiedResilient`): cut only when nothing comes, and
 * gone on with from there. Under one limit of 30 s for the whole file, below about 275 kbit/s they never came. The local tile
 * server's `/runtiming/` in dev, R2's `runtiming/` on the data origin; the same bytes. NOT the release.
 *
 * READ LAZILY: nothing is asked until `latest()` is (the Map tab's Run timing mode, first chosen). THE LAST CAPTURE IS
 * KEPT: every whole set this device reads is written to `store` (the files are a few MB: the web keeps them in the
 * Cache API, a phone in a file); offline, or when a fetch fails, the last capture answers. An index whose files are
 * the capture's is answered from the capture without fetching them again. Every answer resolves, never rejects.
 *
 * (T552 item 5) ASKED AGAIN, like the other feeds: once per `ttlMs` (`RUN_TIMING_TTL_MS`, the salmon feed's hour), and
 * a null answer (the first ask offline with no capture) is never held — the next `latest()` asks again, so a Runs tab
 * opened once with no signal fills when the signal is back, and a new release's run timing is read without a restart.
 *
 * (T552 item 6) THE DEVICE'S OWN ATLAS WINS. `runtiming/index.json` is one key bound to ONE atlas (the newest release's,
 * published before its pointer flips). Given `handles` (the section handles of the tiles this device draws), a capture
 * bound to them is never overwritten by an index bound to another atlas: it answers, said as the capture, until the
 * device takes that release. With no capture of its own atlas the new set is read as before (the tab says "out of date").
 */
import { isFeedTooNew, reportFailure, checkRunTiming, parseRunTimingIndex, RunTimingFacts, type FeedGate,
         type RunTimingIndex } from "@app/core";
import { timedFetch } from "../net/timeout";
import { SAVED_AFTER_MS } from "./http";
import { fetchVerifiedResilient } from "../net/verified";

/** Whole text under one name — async, because a few MB does not belong in localStorage. */
export interface RunTimingStore { read(): Promise<string | null>; write(text: string): Promise<void> }

export interface RunTimingData {
  readonly facts: RunTimingFacts;
  /** "live": fetched now; "capture": the last capture (offline, or the origin failed) */
  readonly from: "live" | "capture";
  /** (T2002) the capture answered because the line is slow: the ask goes on, and this is its answer (never a rejection) */
  readonly coming?: Promise<RunTimingData | null>;
}
export interface RunTimingSource {
  /** The newest whole set: fetched now, else the last captured, else null. */
  /**
   * `handles`: the section handles of the tiles the device draws NOW, said by the asker (the one place that knows, in the same
   * render as the tiles); else the source's own `opts.handles`. `fresh`: skip the hour's hold (a sync found something new).
   */
  latest(ask?: { handles?: string | null; fresh?: boolean }): Promise<RunTimingData | null>;
}

const RUN_TIMING_TTL_MS = 60 * 60_000;

interface Captured { index: unknown; runs: unknown; paint: unknown }

const decoder = new TextDecoder();

export function httpRunTiming(base: string, store?: RunTimingStore, fetchImpl: typeof fetch = fetch,
                              opts: { ttlMs?: number; now?: () => number; handles?: () => string | null;
                                      /** (T676 item 2) refuses an index newer than this app: the capture answers */
                                      gate?: FeedGate;
                                      /** the wait between two tries of a file (a test's own) */
                                      sleep?: (ms: number) => Promise<void> } = {}): RunTimingSource {
  const timed = timedFetch(fetchImpl);   // the index is small: 30 s for all of it
  const root = base.replace(/\/$/, "");
  const ttl = opts.ttlMs ?? RUN_TIMING_TTL_MS, now = opts.now ?? Date.now;
  let held: { at: number; p: Promise<RunTimingData | null>; handles: string | null; /** (T2002) its slow answer is still coming */ coming: boolean } | null = null;
  /** (T733 review) the last live answer and the index files it came from: a re-read that finds the feed unchanged answers this
   *  same object, so a check behind the shown answer (`useRunTiming`'s recheck) moves nothing on the map */
  let lastLive: { files: string; handles: string | null; v: RunTimingData } | null = null;
  const live = (files: string, handles: string | null, v: RunTimingData): RunTimingData => {
    if (lastLive && lastLive.files === files && lastLive.handles === handles) return lastLive.v;
    lastLive = { files, handles, v };
    return v;
  };
  const facts = (c: Captured): RunTimingFacts | null => {
    const index = parseRunTimingIndex(c.index);
    if (!index) return null;
    const { runs, paint } = checkRunTiming(c.runs, c.paint, index);
    return new RunTimingFacts(index, runs, paint);
  };
  const captured = async (): Promise<{ raw: Captured; facts: RunTimingFacts } | null> => {
    try {
      const t = await store?.read();
      if (!t) return null;
      const raw = JSON.parse(t) as Captured;
      const f = facts(raw);
      return f ? { raw, facts: f } : null;
    } catch { return null; }
  };
  const writeCapture = async (raw: Captured): Promise<void> => {
    // a cache: a failed write costs only the next offline open, and is logged and reported (W46, T1584)
    try { await store?.write(JSON.stringify(raw)); } catch (e) {
      console.warn("run timing: the capture could not be kept", e);
      reportFailure(e);
    }
  };
  const json = async (url: string, f: RunTimingIndex["files"]["runs"]): Promise<unknown> =>
    JSON.parse(decoder.decode(await fetchVerifiedResilient(`${root}/${url}`, f, { fetchImpl, sleep: opts.sleep })));
  type Kept = Awaited<ReturnType<typeof captured>>;
  const get = async (mine: string | null, inMemory: RunTimingData | null, wasP: Promise<Kept>): Promise<RunTimingData | null> => {
    let index: RunTimingIndex | null = null;
    let rawIndex: unknown = null;
    try {
      const r = await timed(`${root}/index.json`, { cache: "no-store" });
      if (r.ok) {
        rawIndex = JSON.parse(await r.text());
        opts.gate?.check(rawIndex, "runtiming");   // (T676 item 2) an index for a newer app: the capture answers
        index = parseRunTimingIndex(rawIndex);
      }
    } catch (e) {
      // offline: the capture answers (T368: anything else is reported too); (T676 item 2) an index for a newer app is a
      // known state, held by the gate for the update prompt, not a failure
      if (!isFeedTooNew(e)) reportFailure(e);
    }
    const read = await wasP;
    const was = inMemory ? { facts: inMemory.facts, raw: null } : read;
    if (!index) return was ? { facts: was.facts, from: "capture" } : null;
    // (T552 item 6) a capture of the device's own atlas is kept over a set bound to another
    if (mine !== null && was && was.facts.handles === mine && index.section_handles !== mine) {
      return { facts: was.facts, from: "capture" };
    }
    const files = JSON.stringify(index.files);
    if (lastLive && lastLive.files === files && lastLive.handles === mine) return lastLive.v;
    const same = !!read && JSON.stringify(parseRunTimingIndex(read.raw.index)?.files) === files;
    if (same) return live(files, mine, { facts: read!.facts, from: "live" });
    try {
      const [runs, paint] = await Promise.all([json(index.files.runs.url, index.files.runs),
                                               json(index.files.paint.url, index.files.paint)]);
      const raw: Captured = { index: rawIndex, runs, paint };
      const f = facts(raw);
      if (!f) return was ? { facts: was.facts, from: "capture" } : null;
      // (T1013) THE ANSWER DOES NOT WAIT FOR THE CAPTURE: the map paints from `f` now, and the few MB are written after
      // (a phone's first Runs tab waited for the string and the file before its first coloured line)
      void writeCapture(raw);
      return live(files, mine, { facts: f, from: "live" });
    } catch (e) {
      reportFailure(e);   // (T368) the capture answers, said as captured; reported unless offline
      return was ? { facts: was.facts, from: "capture" } : null;
    }
  };
  /**
   * (T2002, owner 2026-12-25: "The copy shows after 3 seconds. The new one takes its place when it comes.") The capture answers
   * once the ask has taken `SAVED_AFTER_MS`, as the gauges' and the salmon's does; the ask goes on (`coming`). With no
   * capture, or with one of another atlas than the device draws (it paints nothing), the ask is waited for.
   */
  const soon = async (mine: string | null): Promise<RunTimingData | null> => {
    // (T1013) the capture is read WHILE the index is asked for, not before it: the two waits overlap
    // (T733 review) an answer already in memory stands in for the capture: reading back and parsing the few-MB capture held
    // the JS thread ~300 ms on n1_pixel_b, which a re-read behind the shown answer (useRunTiming's recheck) must not cost
    const inMemory = lastLive?.v ?? null;
    const wasP: Promise<Kept> = inMemory ? Promise.resolve(null) : captured();
    const all = get(mine, inMemory, wasP);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const first = await Promise.race([all, new Promise<"late">((r) => { timer = setTimeout(() => { r("late"); }, SAVED_AFTER_MS); })]);
    clearTimeout(timer);
    if (first !== "late") return first;
    const was = inMemory?.facts ?? (await wasP)?.facts;
    return was && (mine === null || was.handles === mine) ? { facts: was, from: "capture", coming: all } : all;
  };
  return {
    latest(ask) {
      // (T552 item 5) the device took another release (its tiles' handles moved): the hour's hold is for the old atlas
      const handles = ask?.handles !== undefined ? ask.handles : opts.handles?.() ?? null;
      // (T2002) one is on its way down a slow line: a second ask would only take half of that line
      if (held?.coming && held.handles === handles) return held.p;
      const t = now();   // (T1762) `held.at > t`: read while the phone's clock was ahead, which is put right
      if (!held || ask?.fresh || t - held.at > ttl || held.at > t || held.handles !== handles) {
        const p = soon(handles);
        const h = { at: t, p, handles, coming: false };
        held = h;
        // (T2002) the slow answer is in: the hour's hold is its
        void p.then((v) => {
          if (!v?.coming) return;
          h.coming = true;
          void v.coming.then((next) => { h.coming = false; if (next) h.p = Promise.resolve(next); });
        });
        // (T552 item 5) a null answer is never held: the next ask tries again
        void p.then((v) => { if (v === null && held === h) held = null; });
      }
      return held.p;
    },
  };
}
