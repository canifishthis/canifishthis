/**
 * (T1358, T1357) THE ACCESS TAGS, READ. Two pins, as `waterFacts.test.ts` has for the water facts:
 *   - THE DECODER (`@app/core` `decodeAccessTags`) refuses what is not the file: another atlas's handles, another core's items,
 *     a wrong magic, a wrong version, a frame index past the frames, trailing bytes, a truncated file, a frame with chips and
 *     no sentence.
 *   - THE LOADER on the mini release: `accessTags()` by the manifest's presence (no entry: null, nothing fetched), checked
 *     against core's items digest (a core with none: refused), a failed read REJECTS and the next ask reads again.
 */
import { describe, expect, it } from "vitest";
import { ACCESS_TAGS_MAGIC, ACCESS_TAGS_VERSION, AccessTagsError, decodeAccessTags } from "@app/core";
import { accessTagsFixture, openMiniRelease } from "../sql/drivers/releaseDir";
import type { Db } from "../sql/db";

const FIX = accessTagsFixture();
const bin = () => FIX.bin.slice();
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const OK = { handles: hex(FIX.bin.subarray(5, 13)), items: hex(FIX.bin.subarray(13, 21)) };

/** A file of the layout from frames / parts / sections, written by hand here (the decoder's refusals need bytes Python never writes) */
function craft(frames: object[], parts: [ord: number, pieces: number[], frame: number][], sids: [number, number][] = [],
               head = bin().subarray(0, 21)): Uint8Array {
  const out: number[] = [...head];
  const uv = (n: number) => { while (n >= 128) { out.push((n & 127) | 128); n = Math.floor(n / 128); } out.push(n); };
  uv(frames.length);
  for (const f of frames) { const b = new TextEncoder().encode(JSON.stringify(f)); uv(b.length); out.push(...b); }
  uv(parts.length);
  let prev = 0;
  for (const [o, pieces, fr] of parts) { uv(o - prev); prev = o; uv(pieces.length); uv(pieces[0]!); for (let i = 1; i < pieces.length; i++) uv(pieces[i]! - pieces[i - 1]!); uv(fr); }
  uv(sids.length);
  let s = 0;
  for (const [sid] of sids) { uv(sid - s); s = sid; }
  for (const [, fr] of sids) uv(fr);
  return Uint8Array.from(out);
}
const EMPTY = { tags: [], text: "" };
const CHIP = { tier: "no_access", tag: "No public access", warn: true, areas: [] };

describe("the decoder's refusals (T1358)", () => {
  it("the generated magic and version are the fixture's", () => {
    expect([...FIX.bin.subarray(0, 4)]).toEqual([...ACCESS_TAGS_MAGIC]);
    expect(FIX.bin[4]).toBe(ACCESS_TAGS_VERSION);
  });

  it("a crafted file of the layout decodes (the helper is the layout)", () => {
    const f = decodeAccessTags(craft([EMPTY, { tags: [CHIP], text: "Closed." }], [[3, [0], 1], [3, [0, 1], 0]]), OK);
    expect([f.part(3, [0]).text, f.part(3, [1, 0]).text]).toEqual(["Closed.", ""]);
  });

  it("refuses another atlas's handles, another core's items, a wrong magic, a wrong version", () => {
    expect(() => decodeAccessTags(bin(), { ...OK, handles: "ffffffffffffffff" })).toThrow(/cut for section handles/);
    expect(() => decodeAccessTags(bin(), { ...OK, items: "ffffffffffffffff" })).toThrow(/another core/);
    const magic = bin(); magic[0] = 0;
    expect(() => decodeAccessTags(magic, OK)).toThrow(AccessTagsError);
    const version = bin(); version[4] = 2;
    expect(() => decodeAccessTags(version, OK)).toThrow(/magic \/ version/);
  });

  it("refuses a frame index past the frames, trailing bytes, and a truncated file", () => {
    expect(() => decodeAccessTags(craft([EMPTY], [[0, [0], 5]]), OK)).toThrow("access-tags: frame index 5 of 1");
    expect(() => decodeAccessTags(Uint8Array.from([...bin(), 0]), OK)).toThrow(/1 trailing bytes/);
    expect(() => decodeAccessTags(bin().subarray(0, bin().length - 3), OK)).toThrow(AccessTagsError);
  });

  it("refuses a frame with chips and no sentence, and a tag of a tier the contract does not have", () => {
    expect(() => decodeAccessTags(craft([EMPTY, { tags: [CHIP], text: "" }], []), OK)).toThrow(/has tags and no sentence/);
    expect(() => decodeAccessTags(craft([EMPTY, { tags: [{ ...CHIP, tier: "royal" }], text: "x" }], []), OK)).toThrow(/a tag that is not one/);
  });
});

const handlesOf = (l: ReturnType<typeof openMiniRelease>) => l.handles;
async function itemsOf(l: ReturnType<typeof openMiniRelease>): Promise<string> {
  return String((await (await l.db("core")).get("SELECT v FROM meta WHERE k = 'items_digest'"))?.v);
}
/** the mini release with an `access-tags` entry (the manifest names the access file's bytes; `bytes` serves ours) */
async function withTags(over: (b: Uint8Array) => Uint8Array = (b) => b, db?: (n: string, d: Db) => Db) {
  const base = openMiniRelease();
  const head = Uint8Array.from([...FIX.bin.subarray(0, 5), ...Buffer.from(handlesOf(base), "hex"), ...Buffer.from(await itemsOf(base), "hex")]);
  const good = craft([EMPTY, { tags: [CHIP], text: "Closed." }], [[0, [0], 1]], [], head);
  let reads = 0;
  const loader = openMiniRelease({
    manifest: (m) => ({ ...m, files: { ...m.files, "access-tags": m.files.access! } }),
    bytes: (n, b) => (n === "access-tags" ? (reads++, over(good)) : b),
    ...(db ? { db: db as never } : {}),
  });
  return { loader, reads: () => reads };
}

describe("accessTags() on the mini release (T1358)", () => {
  it("reads the file the manifest names, against core's items digest, decoded once", async () => {
    const { loader } = await withTags();
    const f = await loader.accessTags();
    expect(f!.part(0, [0])).toEqual({ tags: [CHIP], text: "Closed." });
    expect(await loader.accessTags()).toBe(f);
  });

  it("absent: a release naming no access-tags file answers null and fetches nothing", async () => {
    const loader = openMiniRelease({ manifest: (m) => ({ ...m, files: Object.fromEntries(
      Object.entries(m.files).filter(([k]) => k !== "access-tags")) }) });
    expect([await loader.accessTags(), loader.opened()]).toEqual([null, []]);
  });

  it("core with no items_digest REJECTS; another core's REJECTS (never null)", async () => {
    const none = await withTags(undefined, (n, d) => (n !== "core" ? d : {
      ...d, get: async (sql: string, ...p: (string | number | null)[]) => (sql.includes("items_digest") ? undefined : d.get(sql, ...p)) } as Db));
    await expect(none.loader.accessTags()).rejects.toThrow(/core has no items_digest/);
    const other = await withTags(undefined, (n, d) => (n !== "core" ? d : {
      ...d, get: async (sql: string, ...p: (string | number | null)[]) =>
        (sql.includes("items_digest") ? { v: "ffffffffffffffff" } : d.get(sql, ...p)) } as Db));
    await expect(other.loader.accessTags()).rejects.toThrow(/another core/);
  });

  it("a failed read is forgotten: the next ask reads again", async () => {
    let first = true;
    const t = await withTags((b) => { if (first) { first = false; return b.subarray(0, b.length - 2); } return b; });
    await expect(t.loader.accessTags()).rejects.toThrow(AccessTagsError);
    expect((await t.loader.accessTags())!.part(0, [0]).text).toBe("Closed.");
    expect(t.reads()).toBe(2);
  });
});
