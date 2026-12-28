/**
 * (T254) A RELEASE FILE OVER A BAD LINE: `fetchVerified`'s promise (the bytes are the manifest's, or it throws) through
 * the gate (its turn in low-bandwidth mode), the resilient download (timeouts, retries, resume) and the activity store
 * (what the screens say while it comes). A file whose bytes do not verify is fetched once more WHOLE (a resume that
 * joined two different files can never be accepted: the sha says so), then refused.
 */
import { verify, verifyAsync, VerifyError } from "../fetchVerified";
import { fetchResilient, type ResilientOptions } from "./fetch";
import type { FetchPriority } from "./policy";
import type { Net } from "./index";

/** gzip's first two bytes: the body is the stored `.gz` itself (not decoded on the way), so a Range means what it says */
export const isGzip = (head: Uint8Array): boolean => head.length >= 2 && head[0] === 0x1f && head[1] === 0x8b;
/** A typical release file's gzip ratio, for the meter when the server does not say the encoded length. */
const GZ_RATIO = 0.35;

export interface VerifiedVia {
  net: Net;
  /** the activity / gate key (the release file's name) */
  key: string;
  priority: FetchPriority;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  /** (T866) the try's timeouts and the backoff's wait, as `fetchResilient` takes them (default: by size; a real wait) */
  limits?: ResilientOptions["limits"];
  sleep?: ResilientOptions["sleep"];
}

/**
 * (T256 item 4) THE SAME DOWNLOAD WITHOUT AN APP `Net` (a phone's first install, `install.native.ts`): per-size timeouts,
 * retries with backoff, Range resume of a stored gzip body, then `verify`; bytes that do not verify are fetched once
 * more whole, then refused. `isOnline` / `waitOnline`: an offline spell is waited out instead of spending tries.
 */
export async function fetchVerifiedResilient(url: string, expect: { bytes: number; sha256: string },
                                             o: Pick<ResilientOptions, "fetchImpl" | "signal" | "isOnline" | "waitOnline" |
                                                       "sleep" | "rand" | "onRetry" | "onProgress"> = {}): Promise<Uint8Array> {
  const once = async (resumable: boolean) => verifyAsync(url, await fetchResilient(url, {
    ...o, wireBytes: Math.round(expect.bytes * GZ_RATIO), resumable: (head) => resumable && isGzip(head) }), expect);
  try { return await once(true); }
  catch (e) { if (!(e instanceof VerifyError)) throw e; return once(false); }
}

export async function fetchVerifiedVia(url: string, expect: { bytes: number; sha256: string }, o: VerifiedVia): Promise<Uint8Array> {
  const { net, key } = o;
  net.activity.queued(key, o.priority, null);
  return net.gate.run(key, o.priority, async () => {
    net.activity.started(key);
    const once = async (resumable: boolean) => {
      let decoded = false, wireLen: number | null = null;
      const body = await fetchResilient(url, {
        fetchImpl: o.fetchImpl, signal: o.signal, limits: o.limits, sleep: o.sleep, meter: net.meter, wireBytes: Math.round(expect.bytes * GZ_RATIO),
        isOnline: net.online, waitOnline: net.waitOnline,
        resumable: (head) => resumable && isGzip(head),
        wireScale: (res, head) => {
          const len = Number(res.headers?.get?.("content-length"));
          wireLen = len > 0 ? len : null;
          decoded = !isGzip(head);
          // the browser decoded a gzip body: the wire carried (encoded / decoded) of each byte handed over
          return decoded ? (wireLen !== null && wireLen < expect.bytes ? wireLen / expect.bytes : GZ_RATIO) : 1;
        },
        onProgress: (loaded) => net.activity.progress(key, loaded, decoded ? expect.bytes : wireLen),
        onRetry: (e) => net.activity.retry(key, e.attempt),
      });
      return verify(url, body, expect);
    };
    try {
      let raw: Uint8Array;
      try { raw = await once(true); }
      catch (e) { if (!(e instanceof VerifyError)) throw e; raw = await once(false); }
      net.activity.done(key);
      return raw;
    } catch (e) {
      net.activity.failed(key, e instanceof Error ? e.message : String(e));
      throw e;
    }
  });
}
