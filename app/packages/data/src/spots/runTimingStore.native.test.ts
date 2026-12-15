// @vitest-environment node
/**
 * (T1584) the phone's run timing capture kept gzipped: written whole, read back the same; the plain file an older build
 * wrote is read until the first gzipped write deletes it; a failed read or delete is logged and reported.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const files = new Map<string, Uint8Array>();
let deleteFails = false;
let writeFails = false;
vi.mock("expo-file-system", () => {
  class Directory {
    uri: string; constructor(base: string, name: string) { this.uri = `${base}/${name}`; }
    get exists() { return true; }
    create() {}
  }
  class File {
    uri: string; constructor(d: Directory, name: string) { this.uri = `${d.uri}/${name}`; }
    get exists() { return files.has(this.uri); }
    textSync() { return new TextDecoder().decode(files.get(this.uri)!); }
    async bytes() { return files.get(this.uri)!; }
    async write(b: Uint8Array | string) {
      const bytes = typeof b === "string" ? new TextEncoder().encode(b) : b;
      if (writeFails) { files.set(this.uri, bytes.subarray(0, 10)); throw new Error("disk full"); }   // torn, then thrown
      files.set(this.uri, bytes);
    }
    moveSync(to: File) { files.set(to.uri, files.get(this.uri)!); files.delete(this.uri); }
    delete() { if (deleteFails) throw new Error("busy"); files.delete(this.uri); }
  }
  return { Directory, File, Paths: { document: "doc" } };
});
const reported: unknown[] = [];
vi.mock("@app/core", async (orig) => ({ ...(await orig<object>()), reportFailure: (e: unknown) => { reported.push(e); } }));

import { openRunTimingStore } from "./runTimingStore.native";
import { gzipAsync, ungzipAsync } from "../fetchVerified";

const GZ = "doc/feeds/runtiming.json.gz", PLAIN = "doc/feeds/runtiming.json";
const BIG = JSON.stringify({ index: { v: 1 }, runs: Array.from({ length: 8_000 }, (_, i) => ({ id: i, w: `water ${i % 97}` })), paint: {} });

describe("run timing store (native, T1584)", () => {
  beforeEach(() => {
    files.clear(); deleteFails = false; writeFails = false; reported.length = 0;
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("writes the capture gzipped and reads it back the same", async () => {
    const s = openRunTimingStore();
    expect(await s.read()).toBeNull();
    await s.write(BIG);
    const z = files.get(GZ)!;
    expect([z[0], z[1]]).toEqual([0x1f, 0x8b]);
    expect(z.length).toBeLessThan(BIG.length / 4);
    expect(new TextDecoder().decode(await ungzipAsync(z))).toBe(BIG);
    expect(await s.read()).toBe(BIG);
    expect(reported).toEqual([]);
  });

  it("reads an older build's plain capture once and rewrites it gzipped at once (the plain file deleted)", async () => {
    files.set(PLAIN, new TextEncoder().encode("{\"old\":1}"));
    const s = openRunTimingStore();
    expect(await s.read()).toBe("{\"old\":1}");
    await vi.waitFor(() => expect(files.has(PLAIN)).toBe(false));
    expect(files.has(GZ)).toBe(true);
    expect(await s.read()).toBe("{\"old\":1}");
    await s.write(BIG);
    expect(await s.read()).toBe(BIG);
  });

  it("a plain capture that cannot be deleted is logged and reported; the gzipped one is written", async () => {
    files.set(PLAIN, new TextEncoder().encode("{}"));
    deleteFails = true;
    await openRunTimingStore().write(BIG);
    expect(files.has(GZ)).toBe(true);
    expect(String(reported[0])).toMatch(/runtiming\.json could not be deleted: busy/);
    expect(console.warn).toHaveBeenCalled();
  });

  it("(T1584 device) a plain file an older build wrote beside the gzipped capture is deleted at the read; the gz answers", async () => {
    const s = openRunTimingStore();
    await s.write(BIG);
    files.set(PLAIN, new TextEncoder().encode("{\"stale\":1}"));
    expect(await s.read()).toBe(BIG);
    expect(files.has(PLAIN)).toBe(false);
    expect(reported).toEqual([]);
    files.set(PLAIN, new TextEncoder().encode("{}"));
    deleteFails = true;
    expect(await s.read()).toBe(BIG);
    expect(String(reported[0])).toMatch(/runtiming\.json could not be deleted: busy/);
  });

  it("a capture that cannot be read (a torn gzip) is reported and answers null", async () => {
    const z = await gzipAsync(new TextEncoder().encode(BIG));
    files.set(GZ, z.subarray(0, 100));
    expect(await openRunTimingStore().read()).toBeNull();
    expect(String(reported[0])).toMatch(/could not be read/);
  });

  it("gzipAsync is ungzipAsync's twin, a slice at a time or in one, empty too", async () => {
    const bytes = new TextEncoder().encode(BIG);
    for (const slice of [1 << 16, 1 << 18, bytes.length + 1]) expect(await ungzipAsync(await gzipAsync(bytes, slice))).toEqual(bytes);
    const empty = await gzipAsync(new Uint8Array());
    expect([empty[0], empty[1]]).toEqual([0x1f, 0x8b]);
    expect(await ungzipAsync(empty)).toEqual(new Uint8Array());
  });

  it("(T1584 review) a gz write that fails leaves no torn .gz: the good plain capture still answers, and the write rejects", async () => {
    files.set(PLAIN, new TextEncoder().encode("{\"old\":1}"));
    writeFails = true;
    const s = openRunTimingStore();
    await expect(s.write(BIG)).rejects.toThrow(/disk full/);
    expect(files.has(GZ)).toBe(false);
    expect(files.has(PLAIN)).toBe(true);
    expect(await s.read()).toBe("{\"old\":1}");
    writeFails = false;
    await s.write(BIG);                                   // the next write replaces the torn .part
    expect(await s.read()).toBe(BIG);
    expect([...files.keys()].filter((k) => k.endsWith(".part"))).toEqual([]);
  });

  it("(T1584) a plain capture that cannot be rewritten gzipped is reported, and stays to answer", async () => {
    files.set(PLAIN, new TextEncoder().encode("{\"old\":1}"));
    writeFails = true;
    expect(await openRunTimingStore().read()).toBe("{\"old\":1}");
    await vi.waitFor(() => expect(String(reported[0])).toMatch(/could not be rewritten gzipped: disk full/));
    expect(files.has(PLAIN)).toBe(true);
    expect(files.has(GZ)).toBe(false);
  });
});
