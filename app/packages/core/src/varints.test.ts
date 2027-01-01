import { describe, expect, it } from "vitest";
import { decodeMethod } from "./method";
import { decodeSalmonShard } from "./salmon";
import { varints } from "./varints";

const enc = (...ns: number[]): number[] => ns.flatMap((n) => {
  const out: number[] = [];
  for (let v = n; ; v = Math.floor(v / 128)) { if (v < 128) return [...out, v]; out.push((v % 128) + 128); }
});

describe("varints", () => {
  const ns = [0, 1, 127, 128, 300, 16383, 16384, 2 ** 32 - 1, 2 ** 40 + 5];
  it("reads numbers of every length from where it is told, and says where they end", () => {
    const b = Uint8Array.from([9, 9, ...enc(...ns), 77]), out = new Float64Array(ns.length);
    expect(varints(b, 2, out, ns.length)).toBe(b.length - 1);
    expect([...out]).toEqual(ns);
  });
  it("bytes that end before the last number are never read as one", () => {
    const b = Uint8Array.from(enc(5, 300));
    expect(varints(b.subarray(0, 2), 0, new Float64Array(2), 2)).toBe(-1);   // inside a number
    expect(varints(b.subarray(0, 1), 0, new Float64Array(2), 2)).toBe(-1);   // between two
  });
});

describe("the files read many numbers at a time", () => {
  const handles = "0102030405060708", digest = [1, 2, 3, 4, 5, 6, 7, 8];
  const N = 5000;                                                            // more runs than two steps hold
  it("a salmon slice: every run in its place, over steps; a cut or longer file is refused", () => {
    const runs = Array.from({ length: N }, (_, i) => [i % 3, 1 + (i % 200), i % 700]);
    const b = Uint8Array.from([0x42, 0x43, 0x53, 0x52, 1, ...digest, 1, 0x36, ...enc(N, ...runs.flat())]);
    const s = decodeSalmonShard(b, handles);
    let end = 0;
    runs.forEach(([gap, len, chain], i) => {
      expect([s.starts[i], s.lens[i], s.chain[i]]).toEqual([end + gap!, len, chain]);
      end += gap! + len!;
    });
    expect([s.region, s.starts.length, s.top]).toEqual(["6", N, 699]);
    expect(() => decodeSalmonShard(b.subarray(0, b.length - 1), handles)).toThrow("truncated");
    expect(() => decodeSalmonShard(Uint8Array.from([...b, 0]), handles)).toThrow("1 trailing bytes");
  });
  it("the method file: every section finds its run's profile, over steps; a run with no profile is refused", () => {
    const file = (last: number) => Uint8Array.from([0x42, 0x43, 0x4d, 0x54, 1, ...digest,
      ...enc(2, 1, 366 * 4 + 1, 1, 366 * 4 + 2, N), ...enc(...Array.from({ length: N }, () => 1)),
      ...enc(...Array.from({ length: N }, () => 2)), ...enc(...Array.from({ length: N - 1 }, (_, i) => i % 2), last)]);
    const f = decodeMethod(file(1), handles);
    for (let i = 0; i < N; i++) expect([0, 1, 2].map((k) => f.profileOf(3 * i + k))).toEqual([null, i % 2, i % 2]);
    expect(f.profileOf(3 * N + 1)).toBe(null);
    expect(f.profileClassOn(1, 366)).toBe("fly");
    expect(() => decodeMethod(file(2), handles)).toThrow("names no profile");
    expect(() => decodeMethod(file(1).subarray(0, 9000), handles)).toThrow("truncated");
  });
});
