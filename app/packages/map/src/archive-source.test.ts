/**
 * (T1680) ONE LOST REQUEST COSTS ONE REQUEST. Each test says the change that makes it fail.
 */
import { describe, expect, it } from "vitest";
import type { RangeResponse, Source } from "pmtiles";
import { SharedSource } from "./archive-source";

const bytes = (n: number): RangeResponse => ({ data: new ArrayBuffer(n) });
/** a source whose answers are given by hand, one per request */
function byHand() {
  const asked: { range: string; signal: AbortSignal | undefined; ok(r: RangeResponse): void; fail(e: Error): void }[] = [];
  const src: Source = { getKey: () => "atlas", getBytes: (o, l, signal) => new Promise((ok, fail) => {
    asked.push({ range: `${o}+${l}`, signal, ok, fail });
    signal?.addEventListener("abort", () => { fail(signal.reason as Error); });
  }) };
  return { asked, src };
}

describe("a range of the archive", () => {
  it("asked for twice at once is one request with two answers (fails without the flights)", async () => {
    const { asked, src } = byHand();
    const s = new SharedSource(src);
    const both = Promise.all([s.getBytes(10, 4, new AbortController().signal), s.getBytes(10, 4, new AbortController().signal)]);
    expect(asked.map((a) => a.range)).toEqual(["10+4"]);
    asked[0]!.ok(bytes(4));
    expect((await both).map((r) => r.data.byteLength)).toEqual([4, 4]);
    void s.getBytes(10, 4);
    expect(asked).toHaveLength(2);   // a finished read is not kept here: that is the browser's cache
  });

  it("that failed is asked for again by the next caller (fails if a failed flight stays)", async () => {
    const { asked, src } = byHand();
    const s = new SharedSource(src);
    const lost = s.getBytes(0, 8);
    asked[0]!.fail(new TypeError("Failed to fetch"));
    await expect(lost).rejects.toThrow("Failed to fetch");
    const next = s.getBytes(0, 8);
    asked[1]!.ok(bytes(8));
    expect((await next).data.byteLength).toBe(8);
  });

  it("goes on for the caller that stays when another leaves, and stops when the last one leaves", async () => {
    const { asked, src } = byHand();
    const s = new SharedSource(src);
    const a = new AbortController(), b = new AbortController();
    const pa = s.getBytes(10, 4, a.signal), pb = s.getBytes(10, 4, b.signal);
    a.abort();
    await expect(pa).rejects.toMatchObject({ name: "AbortError" });
    expect(asked[0]!.signal!.aborted).toBe(false);
    b.abort();
    await expect(pb).rejects.toMatchObject({ name: "AbortError" });
    expect(asked[0]!.signal!.aborted).toBe(true);
    const c = s.getBytes(10, 4, new AbortController().signal);   // never joined to the stopped one
    asked[1]!.ok(bytes(4));
    expect((await c).data.byteLength).toBe(4);
  });

  it("that came short is asked for once more past the browser's cache (fails without the length check)", async () => {
    const plain = byHand(), fresh = byHand();
    const got = new SharedSource(plain.src, fresh.src).getBytes(135940, 10980);
    plain.asked[0]!.ok(bytes(3324));
    await Promise.resolve(); await Promise.resolve();
    fresh.asked[0]!.ok(bytes(10980));
    expect((await got).data.byteLength).toBe(10980);
  });

  it("that came short twice is refused by name, never handed on as a tile", async () => {
    const s = new SharedSource({ getKey: () => "atlas", getBytes: async () => bytes(3324) });
    await expect(s.getBytes(135940, 10980)).rejects.toThrow("tile archive atlas: 3324 of 10980 bytes came for the range at 135940, twice");
  });

  it("from the start of an archive smaller than the first read is the whole archive", async () => {
    const s = new SharedSource({ getKey: () => "mini", getBytes: async () => bytes(5000) });
    expect((await s.getBytes(0, 16384)).data.byteLength).toBe(5000);
  });
});
