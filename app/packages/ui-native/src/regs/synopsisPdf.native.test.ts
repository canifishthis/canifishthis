// @vitest-environment node
// (T285) the phone's open of the synopsis: native download to disk (no fetch body on the Java heap); (T354) the marked
// copy made natively + the append, shown in the app's own viewer; a missing index or a failed write is THROWN.
import { beforeEach, describe, expect, it, vi } from "vitest";

const files = new Map<string, { bytes: Uint8Array }>();
/** (T1375) the install placing the verified book at its path (`synopsisPath`) while the open's own download runs */
const BOOK = `doc/synopsis-${"ab".repeat(8)}.pdf`;
/** the install's bytes are its own (this download writes 1 2 3 4), so a test can tell whose copy opened */
const INSTALLS = [9, 8, 7, 6];
const placeBook = () => files.set(BOOK, { bytes: new Uint8Array(INSTALLS) });
let tasks = 0;
const urls: string[] = [];

vi.mock("expo-file-system", () => {
  const later = (f: () => void) => new Promise<void>((r) => setTimeout(() => { f(); r(); }, 0));
  class File {
    uri: string; constructor(dir: string, name: string) { this.uri = `${dir}/${name}`; }
    get exists() { return files.has(this.uri); }
    get size() { return files.get(this.uri)?.bytes.length ?? 0; }
    get contentUri() { return `content://ca.test.FileSystemFileProvider/${this.uri}`; }
    create() { files.set(this.uri, { bytes: new Uint8Array() }); }
    // (T446) as SDK 58: `write` and `move` are promises whose work lands AFTER the call returns — an unawaited one is caught
    write(b: Uint8Array, o?: { append?: boolean }) { return later(() => this.put(b, o)); }
    put(b: Uint8Array, o?: { append?: boolean }) { const was = o?.append ? files.get(this.uri)?.bytes ?? new Uint8Array() : new Uint8Array(); files.set(this.uri, { bytes: new Uint8Array([...was, ...b]) }); }
    async copy(to: File) { files.set(to.uri, { bytes: files.get(this.uri)!.bytes }); }
    delete() { files.delete(this.uri); }
    // (T1375) as SDK 58: a move onto an existing file is REFUSED unless asked to overwrite
    move(to: File, o?: { overwrite?: boolean }) {
      if (files.has(to.uri) && !o?.overwrite)
        return Promise.reject(new Error("Call to function 'FileSystemFile.move' has been rejected.\n→ Caused by: Destination already exists"));
      return later(() => { files.set(to.uri, files.get(this.uri)!); files.delete(this.uri); });
    }
    async bytes() { return files.get(this.uri)!.bytes; }
  }
  class DownloadTask {
    constructor(private url: string, private to: File, private o: { onProgress?: (p: { bytesWritten: number | bigint; totalBytes: number | bigint }) => void }) {}
    // (T722) a url with "/ios/" reports as iOS does: Int64s, BigInt in JS
    async downloadAsync() { tasks++; urls.push(this.url); if (this.url.includes("/placed/")) placeBook(); if (this.url.includes("/placed-cut/")) throw new Error("the line dropped"); if (this.url.includes("/gone/")) throw Object.assign(new Error("rejected"), { cause: "HTTP 404" }); const b = new Uint8Array([1, 2, 3, 4]); this.to.put(b); this.o.onProgress?.(this.url.includes("/ios/") ? { bytesWritten: 4n, totalBytes: 4n } : { bytesWritten: 4, totalBytes: 4 }); return this.to; }
    release() {}
  }
  return { File, DownloadTask, Paths: { cache: "cache", document: "doc" } };
});

import { dropMarkedCopy, loadSynopsis, openHighlighted, synopsisHeld } from "./synopsisPdf.native";
import { closePdf, getPdfView } from "./pdfView";

/** an index for the 4-byte test book: 9 pages, page 9's /Annots array is object 20 and holds one link */
const INDEX = { v: 2, startxref: 0, size: 30, root: [1, 0], info: null, id: null,
                page: Array.from({ length: 9 }, (_, i) => [10 + i, 0, 20 + i, 0, i === 8 ? "5 0 R" : ""]) } as never;
const S = { url: "https://data.test/synopsis.pdf", sha256: "ab".repeat(32), bytes: 4, append: INDEX };
const BOX = [{ pdf: 9, box: [0, 0, 1, 1], size: [576, 756] }] as never;
const text = (uri: string) => new TextDecoder("latin1").decode(files.get(uri)!.bytes);

describe("synopsisPdf.native (T285, T354)", () => {
  beforeEach(() => { files.clear(); tasks = 0; urls.length = 0; closePdf(); vi.spyOn(console, "warn").mockImplementation(() => {}); });

  it("downloads natively once, keeps the file, marks a copy and shows it in the app at the page", async () => {
    expect(synopsisHeld(S)).toBe(false);
    await openHighlighted(S, 9, BOX);
    expect(tasks).toBe(1);
    expect(synopsisHeld(S)).toBe(true);
    expect(getPdfView()).toMatchObject({ uri: "cache/synopsis-open.pdf", page: 9, failed: null });
    const marked = files.get("cache/synopsis-open.pdf")!.bytes;
    expect([...marked.slice(0, 4)]).toEqual([1, 2, 3, 4]);
    // page 9's own /Annots array again, its link kept, the highlight added; the page itself is not rewritten
    expect(text("cache/synopsis-open.pdf")).toMatch(/\n28 0 obj\n\[5 0 R 30 0 R\]\nendobj/);
    expect(text("cache/synopsis-open.pdf")).not.toMatch(/\n18 0 obj/);
    // offline: the held copy opens with no download
    await openHighlighted(S, 9, BOX);
    expect(tasks).toBe(1);
  });
  it("(T360) the same marks again reuse the marked copy on disk; other marks write it again", async () => {
    const copies = vi.spyOn((await import("expo-file-system")).File.prototype, "copy");
    await openHighlighted(S, 9, BOX);
    await openHighlighted(S, 9, BOX);
    expect(copies).toHaveBeenCalledTimes(1);
    const other = [{ pdf: 9, box: [0, 0, 2, 2], size: [576, 756] }] as never;
    await openHighlighted(S, 9, other);
    expect(copies).toHaveBeenCalledTimes(2);
    expect(text("cache/synopsis-open.pdf")).toMatch(/\n28 0 obj\n\[5 0 R 30 0 R\]\nendobj/);
    files.delete("cache/synopsis-open.pdf");                 // the OS emptied the cache: written again
    await openHighlighted(S, 9, other);
    expect(copies).toHaveBeenCalledTimes(3);
    copies.mockRestore();
  });
  it("(T360) a double tap: the opens run one after another, each shown with its own marks (never written under another)", async () => {
    const fs = (await import("expo-file-system")).File.prototype as unknown as { copy(to: unknown): Promise<void>; write(b: Uint8Array, o?: unknown): Promise<void> };
    const log: string[] = [];
    const copy = fs.copy, write = fs.write;
    const spies = [
      vi.spyOn(fs, "copy").mockImplementation(async function (this: unknown, to) { log.push("copy"); await new Promise((r) => setTimeout(r, 0)); return copy.call(this, to); }),
      vi.spyOn(fs, "write").mockImplementation(async function (this: unknown, b, o) { log.push("write"); return write.call(this, b, o); }),
      vi.spyOn(console, "info").mockImplementation((l: string) => { log.push(`show ${/p\.(\d+)/.exec(l)?.[1]}`); }),
    ];
    const other = [{ pdf: 9, box: [0, 0, 2, 2], size: [576, 756] }] as never;
    const shown: string[] = [];
    const one = openHighlighted(S, 9, BOX).then(() => shown.push(text("cache/synopsis-open.pdf")));
    const two = openHighlighted(S, 8, other).then(() => shown.push(text("cache/synopsis-open.pdf")));
    await Promise.all([one, two]);
    expect(log).toEqual(["copy", "write", "show 9", "copy", "write", "show 8"]);
    expect([shown[0] !== shown[1], getPdfView()?.page]).toEqual([true, 8]);
    spies.forEach((x) => x.mockRestore());
  });
  it("(T360) a failed open does not stop the next one", async () => {
    await expect(openHighlighted({ ...S, append: null }, 9, BOX)).rejects.toThrow(/no page index/);
    await openHighlighted(S, 9, BOX);
    expect(getPdfView()?.page).toBe(9);
  });
  it("no box: the held book itself, at the page", async () => {
    await openHighlighted(S, 1, []);
    expect(getPdfView()).toMatchObject({ uri: `doc/synopsis-${S.sha256.slice(0, 16)}.pdf`, page: 1 });
    expect(files.has("cache/synopsis-open.pdf")).toBe(false);
  });
  it("a release with no index, or a held copy of another size: thrown, never the book quietly unmarked", async () => {
    await expect(openHighlighted({ ...S, append: null }, 9, BOX)).rejects.toThrow(/no page index/);
    expect(getPdfView()).toBeNull();
    await expect(openHighlighted({ ...S, bytes: 99 }, 9, BOX)).rejects.toThrow();
    expect(getPdfView()).toBeNull();
  });
  it("a 404 on the release's own copy (the release was replaced): the same bytes from the live release", async () => {
    const gone = { ...S, url: "https://data.test/release/gone/synopsis.pdf", alternate: async () => "https://data.test/release/live/synopsis.pdf" };
    await openHighlighted(gone, 9, BOX);
    expect(urls).toEqual([gone.url, "https://data.test/release/live/synopsis.pdf"]);
    expect(getPdfView()?.page).toBe(9);
  });

  // (T1375, kind 6ec2270d5d4ecda6) a reader opened the book while a first install was still streaming it to the same path
  it("(T1375) the install places the book during this download: that copy opens, the move never meets it, no retry", async () => {
    const warn = vi.mocked(console.warn);
    const placed = { ...S, url: "https://data.test/placed/synopsis.pdf" };
    await openHighlighted(placed, 9, BOX);
    expect([tasks, warn.mock.calls.length]).toEqual([1, 0]);
    expect(getPdfView()).toMatchObject({ uri: "cache/synopsis-open.pdf", page: 9, failed: null });
    // the install's copy is what stays and what opens, never overwritten by this download's
    expect([...files.get(BOOK)!.bytes]).toEqual(INSTALLS);
    expect([...files.get("cache/synopsis-open.pdf")!.bytes.slice(0, 4)]).toEqual(INSTALLS);
    expect([...files.keys()].filter((k) => k.endsWith(".part"))).toEqual([]);
  });
  it("(T1375) a try that failed while the install placed the book: the next try opens that copy, no second download", async () => {
    const cut = { ...S, url: "https://data.test/placed-cut/placed/synopsis.pdf" };
    await openHighlighted(cut, 9, BOX);
    expect(tasks).toBe(1);
    expect(getPdfView()).toMatchObject({ page: 9, failed: null });
    expect([...files.get("cache/synopsis-open.pdf")!.bytes.slice(0, 4)]).toEqual(INSTALLS);
    expect([...files.keys()].filter((k) => k.endsWith(".part"))).toEqual([]);
  });

  it("(T722) iOS's Int64 progress (BigInt in JS) reaches the hooks as numbers; Android's numbers pass as they are", async () => {
    for (const url of ["https://data.test/ios/synopsis.pdf", "https://data.test/android/synopsis.pdf"]) {
      files.clear();
      const seen: unknown[] = [];
      await loadSynopsis({ ...S, url }, fetch, { onProgress: (n, of) => seen.push([n, of]) });
      expect(seen[0]).toEqual([4, 4]);
      expect(seen.flat().every((v) => typeof v === "number")).toBe(true);
    }
  });

  it("(T1584) the marked copy is deleted once the viewer closed, the book kept; the next open writes it again", async () => {
    const copies = vi.spyOn((await import("expo-file-system")).File.prototype, "copy");
    copies.mockClear();
    await openHighlighted(S, 9, BOX);
    expect(files.has("cache/synopsis-open.pdf")).toBe(true);
    closePdf();
    await dropMarkedCopy();
    expect(files.has("cache/synopsis-open.pdf")).toBe(false);
    expect(synopsisHeld(S)).toBe(true);                 // the book itself stays: it opens offline
    // the same marks again: not the T360 reuse (the copy is gone), a fresh copy
    await openHighlighted(S, 9, BOX);
    expect(copies).toHaveBeenCalledTimes(2);
    expect(files.has("cache/synopsis-open.pdf")).toBe(true);
    // nothing to delete: resolves
    closePdf();
    await dropMarkedCopy();
    await dropMarkedCopy();
  });
  it("(T1584 review) a drop queued behind an open keeps the copy that open shows; dropped once the viewer closes", async () => {
    // a double tap, then back as the first viewer appears: the drop runs after the second open, which shows the copy
    const open = openHighlighted(S, 9, BOX);
    const drop = dropMarkedCopy();
    await open;
    await drop;
    expect(getPdfView()).toMatchObject({ uri: "cache/synopsis-open.pdf" });
    expect(files.has("cache/synopsis-open.pdf")).toBe(true);
    closePdf();
    await dropMarkedCopy();
    expect(files.has("cache/synopsis-open.pdf")).toBe(false);
  });
  it("(T1584) a failed delete rejects, named, and the next open is not held by it", async () => {
    await openHighlighted(S, 9, BOX);
    closePdf();
    const del = vi.spyOn((await import("expo-file-system")).File.prototype, "delete").mockImplementationOnce(() => { throw new Error("read-only"); });
    await expect(dropMarkedCopy()).rejects.toThrow(/synopsis-open\.pdf could not be deleted: read-only/);
    del.mockRestore();
    await openHighlighted(S, 9, BOX);
    expect(getPdfView()).toMatchObject({ uri: "cache/synopsis-open.pdf" });
  });
});
