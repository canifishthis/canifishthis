/**
 * T215 (WEB) — open our copy of the synopsis with the entry highlighted, at its page. The PDF is fetched from the release
 * (immutable, named by content: the browser's HTTP cache keeps it after the first open), the highlight annotation is
 * written, and the bytes open as a blob URL at `#page=<pdf>`. The window is opened BEFORE the async work, inside the press,
 * so a popup blocker allows it. `synopsisPdf.ts` is the phone's.
 */
import { SYNOPSIS_WORDS, type SourceBox } from "@app/core";
import { fetchResilient } from "@app/data";
import { getSynopsisNet, type SynopsisSource } from "./synopsisSource";
import type { LoadHooks } from "./synopsisLoad";
import { appendHighlight } from "./appendPdf";

const joined = (a: Uint8Array, b: Uint8Array) => { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };

/** (T254) the copies opened whole this session (the HTTP cache holds them: a second open asks nothing) */
const opened = new Set<string>();
export const synopsisHeld = (s: SynopsisSource): boolean => opened.has(s.sha256);

/** "%PDF": the body is the file itself, so a Range into it means what it says (a cut download resumes) */
const isPdf = (h: Uint8Array) => h.length >= 4 && h[0] === 0x25 && h[1] === 0x50 && h[2] === 0x44 && h[3] === 0x46;

/**
 * The PDF bytes, read as a stream so `onProgress` can say how far (Content-Length, else the manifest's byte count; null
 * total when neither). (T254) Through `fetchResilient`: a stalled download is cut and RESUMED from where it stopped
 * (`Range`), tried again with backoff, and waits out an offline spell — 25 MB on one bar is never started over.
 */
export async function loadSynopsis(s: SynopsisSource, fetchImpl: typeof fetch = fetch, hooks: Partial<LoadHooks> = {}): Promise<Uint8Array> {
  const net = getSynopsisNet();
  const total = s.bytes > 1 ? s.bytes : null;
  const out = await fetchResilient(s.url, {
    fetchImpl, signal: hooks.signal, wireBytes: total, init: { cache: "force-cache" }, resumable: isPdf,
    meter: net?.meter ?? null, isOnline: net?.online, waitOnline: net?.waitOnline,
    onProgress: (got, len) => hooks.onProgress?.(got, len ?? total),
  });
  opened.add(s.sha256);
  return out;
}

/** Open the synopsis with `boxes` highlighted. Throws when it cannot: the caller falls back to the plain link. */
export async function openHighlighted(s: SynopsisSource, pdf: number, boxes: readonly SourceBox[],
                                      hooks: Partial<LoadHooks> = {}): Promise<void> {
  const win = window.open("", "_blank");
  // (T1673) a browser inside another app may give no new window, or this page's own: 25 MB would come and then nothing open, or
  // the page be written over. Nothing is fetched and the page stays; the loading card offers Retry and the Province's own PDF.
  if (!win || win === window) throw new Error("synopsis: this browser opened no new window for the book");
  // the new tab is blank until the bytes arrive: say so in it
  try { win.document.body.textContent = SYNOPSIS_WORDS.loading; } catch { /* a blocked write is only a missing label */ }
  try {
    // (T354) the phone's mark: the release's index, a few hundred bytes after the book (`appendPdf.ts`), the highlight
    // on the page in its place. No index, or bytes of another size: thrown (the card says so), never the book unmarked.
    if (!s.append) throw new Error("synopsis: this release ships no page index (synopsis.append)");
    const bytes = await loadSynopsis(s, fetch, hooks);
    if (bytes.length !== s.bytes) throw new Error(`synopsis: ${bytes.length} bytes, the index is for ${s.bytes}`);
    const tail = appendHighlight(s.append, bytes.length, boxes);
    const out = tail ? joined(bytes, tail) : bytes;
    const url = `${URL.createObjectURL(new Blob([out as BlobPart], { type: "application/pdf" }))}#page=${pdf}`;
    win.location.href = url;
  } catch (e) {
    win.close();
    throw e;
  }
}


/** (T1584) Nothing on the web: the browser's tab is the viewer, and it keeps no marked copy (the phone's drops its own). */
export async function dropMarkedCopy(): Promise<void> {}
