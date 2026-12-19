/**
 * (T409) THE WEB'S BYTE CHECK, in the browser's own code: sha256 by WebCrypto (`crypto.subtle.digest`) and a stored `.gz`
 * body (a host that does not send `Content-Encoding`) ungzipped by `DecompressionStream`, both off the page's main
 * thread. Read by the web's release source (`source.web.ts`, against the manifest) and, (T1169 3) the web opener
 * (`open.web.ts`, the sql.js engine's wasm against the fingerprint the app was built with). Only `*.web.ts` files import
 * it: the phone keeps `fetchVerified` (Hermes has neither API).
 */
import { reportFailure } from "@app/core";
import { VerifyError } from "../../fetchVerified";

/** What a file must be: its raw (decoded) length and the sha256 of those bytes, lowercase hex. */
export type Expect = { bytes: number; sha256: string };

/** gzip's first two bytes: the stored `.gz` itself came (the host did not decode it) */
export const isGzip = (b: Uint8Array): boolean => b.length >= 2 && b[0] === 0x1f && b[1] === 0x8b;

/** (T409) A browser API the check needs and does not have: an error, reported — the JS hash is not a quiet second way. */
class WebVerifyUnsupported extends Error {}
function needs<T>(what: string, v: T | undefined): T {
  if (v) return v;
  const e = new WebVerifyUnsupported(`release check: this browser has no ${what}; the release files cannot be checked`);
  reportFailure(e);
  throw e;
}

const hex = (b: ArrayBuffer): string => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");

/**
 * (T409) `verify` in the browser's own code: the raw file, or `VerifyError` naming the difference. `says` names who
 * holds the expected bytes in the refusal's words ("the manifest" for a release file, "the app" for the engine).
 */
export async function verifyWeb(url: string, body: Uint8Array, expect: Expect, says: string): Promise<Uint8Array> {
  const subtle = needs("WebCrypto (crypto.subtle)", (globalThis as { crypto?: Crypto }).crypto?.subtle);
  let raw = body;
  if (isGzip(body)) {
    const DS = needs("DecompressionStream", (globalThis as { DecompressionStream?: typeof DecompressionStream }).DecompressionStream);
    raw = new Uint8Array(await new Response(new Blob([body as BlobPart]).stream().pipeThrough(new DS("gzip"))).arrayBuffer());
  }
  if (raw.length !== expect.bytes)
    throw new VerifyError(`${url}: ${raw.length} bytes, ${says} says ${expect.bytes}`);
  const got = hex(await subtle.digest("SHA-256", raw as BufferSource));
  if (got !== expect.sha256)
    throw new VerifyError(`${url}: sha256 ${got.slice(0, 12)}…, ${says} says ${expect.sha256.slice(0, 12)}…`);
  return raw;
}
