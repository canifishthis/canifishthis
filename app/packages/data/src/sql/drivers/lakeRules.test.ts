/** (T2200) What the release says of lakes that may be one search result: their stretches' rules, the book's notes and DFO's salmon, by the app's own SQL. */
import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";
import type { ReleaseLoader } from "../../release/loader";
import { makeReleaseSource } from "../../release/source";
import type { Row } from "../db";

const BLOCK = 4096;
/** [item, stretches with their answer key] */
const LAKES: [string, [sid: number, akey: number][]][] = [
  ["a", [[1, 7]]], ["b", [[BLOCK + 2, 7]]], ["c", [[3, 300]]], ["d", [[4, 7], [5, 300]]], ["e", [[6, 0]]], ["noted", [[8, 7]]], ["salmon", [[9, 7]]], ["bank", [[10, 7]]]];
function source(notes = true) {
  const core = new DatabaseSync(":memory:"), sid = new DatabaseSync(":memory:");
  core.exec("CREATE TABLE item (ord INTEGER PRIMARY KEY, item_id TEXT); CREATE TABLE item_section (sid INTEGER, ord INTEGER)");
  if (notes) core.exec("CREATE TABLE section_note (sid INTEGER PRIMARY KEY, note TEXT); INSERT INTO section_note VALUES (8, 'Mostly outside the reserve.')");
  sid.exec("CREATE TABLE section_akey (block INTEGER PRIMARY KEY, b BLOB)");
  const blocks = new Map<number, Uint8Array>();
  LAKES.forEach(([item, sections], ord) => {
    core.prepare("INSERT INTO item VALUES (?, ?)").run(ord, item);
    for (const [s, k] of sections) {
      core.prepare("INSERT INTO item_section VALUES (?, ?)").run(s, ord);
      const b = blocks.get(s >> 12) ?? blocks.set(s >> 12, new Uint8Array(BLOCK * 2)).get(s >> 12)!;
      b[2 * (s % BLOCK)] = k & 255; b[2 * (s % BLOCK) + 1] = k >> 8;
    }
  });
  for (const [block, b] of blocks) sid.prepare("INSERT INTO section_akey VALUES (?, ?)").run(block, b);
  const on = (db: DatabaseSync) => ({ all: async (sql: string, ...p: unknown[]) => db.prepare(sql).all(...p as never[]) as Row[],
                                      get: async (sql: string, ...p: unknown[]) => db.prepare(sql).get(...p as never[]) as Row | undefined });
  const regions: unknown[] = [];
  const loader = { release: "r-1", manifest: { files: { core: {}, "regs-sid": {} } }, db: async (n: string) => on(n === "core" ? core : sid),
    shippedSalmon: async (r: unknown) => { regions.push(r); return { chainOf: (s: number) => (s === 9 ? 5 : 0), payload: { p: { x: { bk: { 10: 1 } } }, unmapped: [{ chain: 0 }], chains: [{ l: ["x"] }] } }; } } as unknown as ReleaseLoader;
  return { source: makeReleaseSource(loader), regions };
}

it("lakes under the same rules read the same; another rule, a note, other salmon rules or a salmon place of one bank alone make them differ", async () => {
  const { source: s, regions } = source(), got = await s.lakeRules(LAKES.map(([i]) => i), ["7A"]), rules = (i: string) => got.get(i)!.rules;
  expect(rules("a")).toBe(rules("b"));                                        // in two blocks of the file
  expect(new Set(["a", "c", "d", "noted", "salmon", "bank"].map(rules)).size).toBe(6);
  expect([got.get("d")!.sections, got.has("e"), got.has("gone")]).toEqual([[4, 5], false, false]);   // no key: the release does not say
  expect(regions).toEqual([["7a"]]);
});
it("a release cut before the notes still answers", async () => {
  expect((await source(false).source.lakeRules(["a", "noted"], [])).size).toBe(2);
});
