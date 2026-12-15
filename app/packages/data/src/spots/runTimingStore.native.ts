/**
 * (T199) The last captured run timing on a phone: one file beside the app's other feed captures.
 * (T1584) Kept GZIPPED, `feeds/runtiming.json.gz`: the capture is ~5.8 MB of JSON and ~1.1 MB gzipped (T1576). Both
 * ways go a slice at a time (`ungzipAsync`, `gzipAsync`), the screen's turn between, so a capture never holds the JS
 * thread. The gzipped file is written to a `.part` and moved into place whole (as `store.native.ts` `fileStore`), so a
 * torn write never stands in its place, nor beside a good plain capture. The plain `runtiming.json` an older build
 * wrote is read once more and rewritten gzipped at once (the feed may not change for days, so waiting for the next
 * capture would keep the plain file that long); the gzipped capture in place deletes it, at each write and at each
 * read (a plain file an older build wrote beside it later, as on a shared test phone).
 * A read or a delete that fails is logged and reported (the read then answers null: the capture is a cache, the feed
 * is asked anyway). Each read logs how long it took (`[runtiming] capture read …`), the test bed's before/after.
 */
import { Directory, File, Paths } from "expo-file-system";
import { now, reportFailure } from "@app/core";
import type { RunTimingStore } from "../feed/runtiming";
import { gzipAsync, ungzipAsync } from "../fetchVerified";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** the failure named and logged; the caller reports it (W46) */
const named = (what: string, e: unknown): Error => {
  const err = new Error(`run timing: ${what}: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
  console.warn(err.message);
  return err;
};

export function openRunTimingStore(): RunTimingStore {
  const dir = new Directory(Paths.document, "feeds");
  const gz = () => new File(dir, "runtiming.json.gz");
  /** what a build before T1584 wrote: read until the first gzipped capture deletes it */
  const plain = () => new File(dir, "runtiming.json");
  /** the plain file gone; a delete that fails is reported (W46), the gzipped capture stands */
  const dropPlain = () => {
    const p = plain();
    if (!p.exists) return;
    try { p.delete(); } catch (e) { reportFailure(named(`the old plain capture ${p.uri} could not be deleted`, e)); }
  };
  const store: RunTimingStore = {
    async read() {
      const t0 = now();
      try {
        const z = gz();
        if (z.exists) {
          const bytes = await z.bytes();
          const text = decoder.decode(await ungzipAsync(bytes));
          console.info(`[runtiming] capture read: ${bytes.length} bytes gzipped, ${text.length} chars, ${now() - t0} ms`);
          dropPlain();   // a plain file beside it: an older build wrote it after this one (a downgrade, a shared test phone)
          return text;
        }
        const p = plain();
        if (!p.exists) return null;
        const text = p.textSync();
        console.info(`[runtiming] capture read: ${text.length} chars plain (a build before T1584), ${now() - t0} ms`);
        // rewritten gzipped now, behind the answer; a failure is logged and reported (the plain file then stays)
        void store.write(text).catch((e: unknown) => { reportFailure(named("the plain capture could not be rewritten gzipped", e)); });
        return text;
      } catch (e) { reportFailure(named("the kept capture could not be read", e)); return null; }
    },
    async write(text) {
      if (!dir.exists) dir.create({ intermediates: true });
      const part = new File(dir, "runtiming.json.gz.part");
      if (part.exists) part.delete();
      await part.write(await gzipAsync(encoder.encode(text)));   // (T446) a promise since SDK 58
      const to = gz();
      if (to.exists) to.delete();
      part.moveSync(to);
      dropPlain();
    },
  };
  return store;
}
