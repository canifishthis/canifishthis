/**
 * (T199) THE RUN TIMING, over HTTP: `{base}/index.json` (runtiming-index/1) and the two files it names — the runs and
 * the paint index — each fetched VERIFIED against the index's decoded bytes and sha256 (`fetchVerified`). The local tile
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
import { fetchVerified } from "../fetchVerified";

/** Whole text under one name — async, because a few MB does not belong in localStorage. */
export interface RunTimingStore { read(): Promise<string | null>; write(text: string): Promise<void> }

export interface RunTimingData {
  readonly facts: RunTimingFacts;
  /** "live": fetched now; "capture": the last capture (offline, or the origin failed) */
  readonly from: "live" | "capture";
}
export interface RunTimingSource {
  /**
   * The newest whole set: fetched now, else the last captured, else null. (T1316) `handles`: the section handles of the
   * tiles the device draws NOW (null: the device's own, `opts.handles`); a set held for another atlas is asked again, not answered from the hour's hold.
   */
  latest(handles?: string | null): Promise<RunTimingData | null>;
}

const RUN_TIMING_TTL_MS = 60 * 60_000;

interface Captured { index: unknown; runs: unknown; paint: unknown }

const decoder = new TextDecoder();

export function httpRunTiming(base: string, store?: RunTimingStore, fetchImpl: typeof fetch = fetch,
                              opts: { ttlMs?: number; now?: () => number; handles?: () => string | null;
                                      /** (T676 item 2) refuses an index newer than this app: the capture answers */
                                      gate?: FeedGate } = {}): RunTimingSource {
  const root = base.replace(/\/$/, "");
  const ttl = opts.ttlMs ?? RUN_TIMING_TTL_MS, now = opts.now ?? Date.now;
  let held: { at: number; p: Promise<RunTimingData | null>; got?: string; drawn: string | null } | null = null;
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
    try { await store?.write(JSON.stringify(raw)); } catch { /* a cache: costs only the next offline open */ }
  };
  const json = async (url: string, f: RunTimingIndex["files"]["runs"]): Promise<unknown> =>
    JSON.parse(decoder.decode(await fetchVerified(`${root}/${url}`, f, undefined, fetchImpl)));
  const get = async (drawn: string | null): Promise<RunTimingData | null> => {
    // (T1013) the capture is read WHILE the index is asked for, not before it: the two waits overlap
    const wasP = captured();
    let index: RunTimingIndex | null = null;
    let rawIndex: unknown = null;
    try {
      const r = await fetchImpl(`${root}/index.json`, { cache: "no-store" });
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
    const was = await wasP;
    if (!index) return was ? { facts: was.facts, from: "capture" } : null;
    // (T552 item 6) a capture of the device's own atlas is kept over a set bound to another
    const mine = drawn;
    if (mine !== null && was && was.facts.handles === mine && index.section_handles !== mine) {
      return { facts: was.facts, from: "capture" };
    }
    const same = was && JSON.stringify(parseRunTimingIndex(was.raw.index)?.files) === JSON.stringify(index.files);
    if (same) return { facts: was.facts, from: "live" };
    try {
      const [runs, paint] = await Promise.all([json(index.files.runs.url, index.files.runs),
                                               json(index.files.paint.url, index.files.paint)]);
      const raw: Captured = { index: rawIndex, runs, paint };
      const f = facts(raw);
      if (!f) return was ? { facts: was.facts, from: "capture" } : null;
      // (T1013) THE ANSWER DOES NOT WAIT FOR THE CAPTURE: the map paints from `f` now, and the few MB are written after
      // (a phone's first Runs tab waited for the string and the file before its first coloured line)
      void writeCapture(raw);
      return { facts: f, from: "live" };
    } catch (e) {
      reportFailure(e);   // (T368) the capture answers, said as captured; reported unless offline
      return was ? { facts: was.facts, from: "capture" } : null;
    }
  };
  return {
    latest(handles) {
      // (T1316) the release in use: what the caller says, else the device's own (`opts.handles`)
      const drawn = handles ?? opts.handles?.() ?? null;
      // a set held for another atlas than the one drawn now is not the answer after a data update: asked again
      // (a read still in flight is judged by the atlas it was started for)
      const wrong = held !== null && drawn !== null && (held.got ?? held.drawn) !== drawn;
      if (!held || wrong || now() - held.at > ttl) {
        const p = get(drawn);
        const h: NonNullable<typeof held> = { at: now(), p, drawn };
        held = h;
        // (T552 item 5) a null answer is never held: the next ask tries again
        void p.then((v) => { if (v === null && held === h) held = null; else if (v) h.got = v.facts.handles; });
      }
      return held.p;
    },
  };
}
