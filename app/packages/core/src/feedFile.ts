/** A FILE THAT A FEED'S INDEX NAMES (T2165, T2178): beside it under the feed's own address, held to its size and hash. */
export interface FeedFile { readonly url: string; readonly bytes: number; readonly sha256: string }

const MOST_BYTES = 4_000_000;

/** `v` as such a file; throws on anything else, `what` first (the feed and the file, in words). */
export function feedFileOf(v: unknown, what: string): FeedFile {
  const fail = (why: string): never => { throw new Error(`${what} ${why}`); };
  if (!v || typeof v !== "object" || Array.isArray(v)) return fail("is no file");
  const { url, bytes, sha256 } = v as Record<string, unknown>;
  // one name in one folder at most, never another host or a way up
  if (typeof url !== "string" || !/^[\w-]+(\/[\w-]+)?\.json$/.test(url)) return fail(`url is ${JSON.stringify(url)}`);
  if (typeof sha256 !== "string" || !/^[0-9a-f]{64}$/.test(sha256)) return fail(`sha256 is ${JSON.stringify(sha256)}`);
  if (typeof bytes !== "number" || !Number.isInteger(bytes) || bytes < 1 || bytes > MOST_BYTES) return fail(`bytes is ${JSON.stringify(bytes)}`);
  return { url, bytes, sha256 };
}
