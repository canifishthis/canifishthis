/**
 * T215 (NATIVE) — open our copy of the synopsis with the entry highlighted. The release's PDF is downloaded ONCE per release
 * (it is named by its sha256) into the app's document directory, the highlight is appended, and (T354) the result
 * opens in the app's own viewer at the page (`PdfViewer.native.tsx`).
 * `synopsisPdf.web.ts` is the browser's.
 */
import { DownloadTask, File, Paths } from "expo-file-system";
import type { SourceBox } from "@app/core";
import { synopsisPath } from "@app/data/release";
import { appendHighlight } from "./appendPdf";
import { getPdfView, showPdf } from "./pdfView";
import { getSynopsisNet, type SynopsisSource } from "./synopsisSource";
import type { LoadHooks } from "./synopsisLoad";
import { now, reportFailure } from "@app/core";

// (T285) the document directory, not the cache: the OS may empty the cache, and the rule book must open offline
// (owner 2026-10-29) the same file a first install streams it to (`synopsisPath`): the book opens offline from the start
const held = (s: SynopsisSource) => new File(Paths.document, synopsisPath(s.sha256));
/** (T254) whether the release's copy is already in the cache directory (nothing to offer: it opens at once) */
export const synopsisHeld = (s: SynopsisSource): boolean => { try { return held(s).exists; } catch { return false; } };

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * (T1375, kind 6ec2270d5d4ecda6 "Destination already exists") THE BOOK ARRIVED WHILE THIS DOWNLOAD RAN. A first install
 * (or an update naming new book bytes) streams the book to the same path (`synopsisPath`) and places it once its sha256
 * is the manifest's. A reader who opened the book before that started this download; the install placing the book first
 * made `part.move(f)` refuse (SDK 58's move never replaces), on every retry, so the open failed with the book on disk.
 * Whatever is at the path now is kept: the install's (sha256-checked) or an earlier open's (size-checked, as this one
 * would be). This download's `.part` is dropped, and the line says so. Its size is checked as any held copy's is
 * (`markedCopy`).
 */
function placedMeanwhile(f: File, part: File, hooks: Partial<LoadHooks>): File {
  if (part.exists) part.delete();
  console.info(`[synopsis] ${synopsisName(f)} was placed during this download (by the install or another open): that copy opens`);
  hooks.onProgress?.(f.size, f.size);
  return f;
}
const synopsisName = (f: File) => f.uri.slice(f.uri.lastIndexOf("/") + 1);

/**
 * The release's PDF, on disk: the cached file when it is there, else downloaded (and kept for the release's life).
 * (T285) THROUGH expo-file-system's native DownloadTask straight to a `.part` — `fetch` held the whole 25 MB body on the
 * Java heap (the T262 OOM; a phone with a small heap failed the open as "couldn't load"). Tried again with backoff; an
 * offline spell is waited out; a file of the wrong size is thrown away, never kept.
 */
async function downloadSynopsis(s: SynopsisSource, hooks: Partial<LoadHooks> = {}, tries = 3): Promise<File> {
  const f = held(s);
  if (f.exists) return f;
  const net = getSynopsisNet();
  const part = new File(Paths.document, `synopsis-${s.sha256.slice(0, 16)}.part`);
  let last: unknown = null;
  let url = s.url;
  let moved = false;
  for (let i = 0; i < tries; i++) {
    if (hooks.signal?.aborted) throw new Error("cancelled");
    if (i > 0) await wait(1500 * 2 ** (i - 1));
    if (f.exists) return placedMeanwhile(f, part, hooks);
    if (net?.online && !net.online()) await net.waitOnline?.(hooks.signal);
    if (part.exists) part.delete();
    const task = new DownloadTask(url, part, { signal: hooks.signal, sessionType: "foreground",   // (T313) iOS: as install.native.ts
      // (T722, T718) iOS hands Int64s (BigInt in JS): numbers here, as Android's already are
      onProgress: (p) => {
        const written = Number(p.bytesWritten), total = Number(p.totalBytes);
        hooks.onProgress?.(written, total > 0 ? total : (s.bytes > 1 ? s.bytes : null));
      } });
    try {
      if (!(await task.downloadAsync())) throw new Error(`${url}: the download stopped`);
      if (s.bytes > 1 && part.size !== s.bytes) throw new Error(`${url}: ${part.size} bytes, expected ${s.bytes}`);
      if (f.exists) return placedMeanwhile(f, part, hooks);
      await part.move(f);                     // (T446) a promise since SDK 58: f is whole only after it
      hooks.onProgress?.(f.size, f.size);
      return f;
    } catch (e) {
      last = e;
      if (hooks.signal?.aborted) throw e;
      console.warn(`synopsis download: attempt ${i + 1} failed`, e);
      // (T285) 404: this release's copy is gone (a newer release replaced it); the same bytes are under the live one
      if (!moved && s.alternate && /404/.test(String((e as Error)?.message ?? e) + String((e as Error)?.cause ?? ""))) {
        moved = true;
        const alt = await s.alternate().catch((err) => { reportFailure(err); return null; });
        if (alt && alt !== url) { url = alt; i--; }
      }
    } finally { try { task.release(); } catch { /* already released */ } }
  }
  if (part.exists) part.delete();
  throw last instanceof Error ? last : new Error(String(last));
}

/** The release's PDF bytes (from the cached file; downloaded first when it is not there). */
export async function loadSynopsis(s: SynopsisSource, _fetchImpl: typeof fetch = fetch, hooks: Partial<LoadHooks> = {}): Promise<Uint8Array> {
  return (await downloadSynopsis(s, hooks)).bytes();
}

/**
 * The held book with `boxes` highlighted on their own pages, as a cache file; null: nothing to mark (the book itself
 * opens). (T354) The copy is made natively and a few hundred bytes are written on its end (`appendPdf.ts`): the book
 * never enters JS. A release without the index, a held file of another size or a failed write THROWS (the card says
 * so): never the book quietly unmarked.
 */
async function markedCopy(s: SynopsisSource, cached: File, boxes: readonly SourceBox[]): Promise<File | null> {
  if (!boxes.length) return null;
  if (!s.append) throw new Error("synopsis: this release ships no page index (synopsis.append)");
  if (cached.size !== s.bytes) throw new Error(`synopsis: the held copy is ${cached.size} bytes, the index is for ${s.bytes}`);
  const tail = appendHighlight(s.append, s.bytes, boxes);
  if (!tail) return null;                          // no box on a page of the book: the page opens unmarked
  const f = marked();
  // (T360) the same marks on the same book again (a reader back on a water's rule-book link): the copy on disk is it,
  // not a second 12 MB write. Compared exactly (the book's sha256 and every byte of the tail).
  if (written && written.sha256 === s.sha256 && sameBytes(written.tail, tail) && f.exists && f.size === s.bytes + tail.length)
    return f;
  written = null;                                  // from here until the write is whole, the file is unknown
  if (f.exists) f.delete();
  await cached.copy(f);
  await f.write(tail, { append: true });   // (T446) a promise since SDK 58
  written = { sha256: s.sha256, tail };
  return f;
}
/** The marked copy's one file, in the cache folder. */
const marked = () => new File(Paths.cache, "synopsis-open.pdf");
/** (T360) what `synopsis-open.pdf` holds now, this run (the book's sha256 and the tail appended); null: unknown */
let written: { sha256: string; tail: Uint8Array } | null = null;
const sameBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);

/** (T360) one open at a time: a double tap must not write the marked copy (or the download's `.part`) under another */
let opening: Promise<unknown> = Promise.resolve();

/**
 * Open the synopsis at PDF page `pdf` with `boxes` highlighted, IN THE APP (T354, owner 2026-11-03): the viewer opens the
 * file at the page, the highlight on the page in its place. Throws when the book cannot be had or marked: the caller's
 * card says so (Retry, gov.bc.ca).
 */
export async function openHighlighted(s: SynopsisSource, pdf: number, boxes: readonly SourceBox[],
                                      hooks: Partial<LoadHooks> = {}): Promise<void> {
  const run = opening.then(async () => {
    const t0 = now();
    const cached = await downloadSynopsis(s, hooks);
    const t1 = now();
    const copy = await markedCopy(s, cached, boxes);
    // what opened, for the test bed (logcat) and a report: the page, the boxes it was handed, marked or plain, and how
    // long the book (held or fetched) and the marked copy took
    console.info(`[synopsis] open PDF p.${pdf}: ${boxes.length} box(es) → ${copy ? "highlighted copy" : "plain book"}`
      + ` (book ${t1 - t0} ms, copy ${now() - t1} ms)`);
    showPdf((copy ?? cached).uri, Math.max(1, pdf));
  });
  // the next open waits for this one to END, failed or not (this one's failure is its own caller's to say)
  opening = run.catch(() => undefined);
  return run;
}

/**
 * (T1584) THE MARKED COPY DELETED: it is a whole copy of the book (11.7 MB) the OS rarely empties, so it goes when the
 * viewer closes (`PdfViewer.native.tsx`), and at start one an earlier run left (the app ended with the book open, or a
 * build before this). The next marked open writes it again (T360's reuse still holds while it is open). In line with the
 * opens (`opening`): never under a copy being written. A copy the viewer shows NOW is kept: a drop queued behind an
 * open (a double tap, then back as the first viewer appears) must not delete what that open just showed. A file that
 * cannot be deleted REJECTS, named (the caller logs and reports it).
 */
export function dropMarkedCopy(): Promise<void> {
  const run = opening.then(() => {
    const f = marked();
    if (getPdfView()?.uri === f.uri) return;
    written = null;
    if (!f.exists) return;
    try { f.delete(); } catch (e) {
      throw new Error(`synopsis: the marked copy ${f.uri} could not be deleted: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
    }
  });
  opening = run.catch(() => undefined);
  return run;
}
