/**
 * (T2178) THE RIVERS' CLARITY FROM THE GAUGE FEED (core riverClarity.ts says what it is). While the index names no file this asks for nothing
 * and answers null.
 *
 * READ ONLY WHEN ASKED FOR: `latest` fetches the file the newest index names for the sections in use, verified and checked whole, and keeps it on
 * the device. With no signal the kept one answers, while it is still current: a reader at a river has often none. TAKEN BACK at once when the
 * feed's own index names none for these sections any more. A file that cannot be used is reported, never kept, and not asked for again.
 */
import { clarityCurrent, clarityRef, decodeRiverClarity, isEnvironment, loadOnceBy, now as clockNow, reportFailure, reportOnce, trimTrailingSlashes,
         type FeedFile, type RiverClarity } from "@app/core";
import { fetchVerifiedResilient } from "../net/verified";
import type { RiverStore } from "./rivers";

export interface ClarityFeed {
  /** An index the feed itself just gave (never a kept one). */
  note(index: unknown): void;
  /** Is there something to ask for, by the newest index? A tab is offered only then. */
  offered(handles: string): boolean;
  /** The newest answer that may still be read, or null. Never rejects. */
  latest(handles: string): Promise<RiverClarity | null>;
}

interface Held { readonly sha256: string; readonly clarity: RiverClarity }
const decoder = new TextDecoder();

export function httpClarity(base: string, store: RiverStore | null, fetchImpl: typeof fetch = fetch,
                            opts: { sleep?: (ms: number) => Promise<void> } = {}): ClarityFeed {
  const root = trimTrailingSlashes(base);
  let index: { readonly of: unknown } | null = null;   // the feed's own newest; null: none yet
  let held: Held | null = null;
  /** the device's copy was dropped this session, or never was one */
  let dropped = false;
  /** one read a file; one that can't be used fails the same way again, so that failure is kept and told once */
  const files = loadOnceBy<string, Held>({ newest: 2, keep: (e) => !isEnvironment(e) });

  /** undefined: the index has not come, so nothing is known; null: it names none */
  const named = (handles: string) => {
    if (!index) return undefined;
    try { return clarityRef(index.of, handles); } catch (e) {
      reportOnce(e instanceof Error ? e.message : String(e), e);
      return null;
    }
  };
  const keep = async (text: string): Promise<void> => { try { await store?.write(text); } catch (e) { reportFailure(e); } };
  const readKept = async (handles: string): Promise<void> => {
    try {
      const text = await store?.read();
      if (!text) return;
      const k = JSON.parse(text) as { sha256: string; doc: { section_handles?: unknown } };
      if (k.doc.section_handles === handles) held ??= { sha256: k.sha256, clarity: decodeRiverClarity(k.doc, handles) };
    } catch (e) { reportFailure(e); }
  };
  const fetched = (f: FeedFile, handles: string): Promise<Held> => files.get(f.sha256, async () => {
    const doc: unknown = JSON.parse(decoder.decode(await fetchVerifiedResilient(`${root}/${f.url}`, f, { fetchImpl, ...(opts.sleep ? { sleep: opts.sleep } : {}) })));
    const clarity = decodeRiverClarity(doc, handles);
    dropped = false;
    void keep(JSON.stringify({ sha256: f.sha256, doc }));
    return { sha256: f.sha256, clarity };
  });

  return {
    note(next) { index = { of: next }; },
    offered: (handles) => !!named(handles),
    async latest(handles) {
      const file = named(handles);
      if (file === null) {
        held = null;
        if (!dropped) { dropped = true; void keep(""); }
        return null;
      }
      if (!held || held.clarity.section_handles !== handles) { held = null; await readKept(handles); }
      if (file && held?.sha256 !== file.sha256) {
        try { held = await fetched(file, handles); } catch (e) { reportOnce(`river clarity ${file.sha256}`, e); }   // the one it has answers
      }
      if (named(handles) === null) return null;   // taken back while it came
      const c = held?.clarity;
      return c && c.section_handles === handles && clarityCurrent(c, clockNow()) ? c : null;
    },
  };
}
