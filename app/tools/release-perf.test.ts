/**
 * P08: THE RELEASE ANSWERS LIKE THE BUNDLE, AND FAST (MINIMAL-PACKAGING §3).
 *
 *   parity   every single-file read (`packages/data/src/release/queries.ts`) gives the bundle query's rows on sampled
 *            keys; the climatology within float16 (clim/3 decoded to clim/2's float16, T686); every sampled down/2
 *            pointer decoded from its block (T975: the only form a release carries).
 *   plans    every keyed read plans a SEARCH on its primary key or an index, never a SCAN.
 *   speed    p95 on the laptop (node:sqlite ≈ native): A1 / A3 / A5 / A6 / A7 / A9 ≤ 2 ms, A2 ≤ 5 ms.
 *
 * DATA, so Tier 2: set RELEASE_DIR (a data/release/<r> folder) and BUNDLE (the bundle it was cut from), e.g.
 *   RELEASE_DIR=data/release/r-… BUNDLE=data/generated/bundle/bundle.sqlite pnpm -C app exec vitest run release-perf
 * Without them the suite says so and checks nothing (it cannot run in CI, which holds no data).
 */
import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { namedRelease } from "../conformance/src/fixtureRelease";
import { CROSS, fileFor, RELEASE_QUERIES, type PackName } from "../packages/data/src/release/queries";
import { decodeDownBlock, decodeNear, DOWN_BLOCK_BITS, downSlot, unclim3 } from "../packages/data/src/release/packed";

const ROOT = resolve(__dirname, "../..");
const REL = namedRelease();   // (T667) the release this Tier 2 run named ($RELEASE_DIR), through the one helper
const BUNDLE = process.env.BUNDLE ? resolve(ROOT, process.env.BUNDLE) : null;
const live = REL !== null && BUNDLE !== null;

type Row = Record<string, unknown>;
const tmp = live ? mkdtempSync(join(tmpdir(), "release-")) : "";
const files: Record<string, DatabaseSync> = {};
function open(name: string): DatabaseSync {
  if (!files[name]) {
    const m = JSON.parse(readFileSync(join(REL!, "manifest.json"), "utf8"));
    const p = join(tmp, `${name}.sqlite`);
    writeFileSync(p, gunzipSync(readFileSync(join(REL!, "..", m.files[name].url))));
    files[name] = new DatabaseSync(p, { readOnly: true });
  }
  return files[name]!;
}
const bundle = () => (files.__bundle ??= new DatabaseSync(BUNDLE!, { readOnly: true }));
/** (T182) the file holding a query's table in THIS release (a release cut before the split: the old file). */
const at = (file: PackName): string =>
  fileFor(JSON.parse(readFileSync(join(REL!, "manifest.json"), "utf8")).files, file);

/**
 * (T1605, owner 2026-12-16 "Apply T941 in test (Rec.)") The release's core cases an all-caps item name as the water page
 * shows it (`case_core_names`, T941: "MOSS POTHOLE" LAKES -> "Moss Pothole" Lakes); the bundle keeps the source's
 * spelling. So the bundle side of ITEM is put through that SAME function, and the names are still compared exactly.
 */
let cased: Record<string, string> | null = null;
function casedNames(): Record<string, string> {
  return cased ??= JSON.parse(execFileSync(join(ROOT, ".venv/bin/python"), ["-c", `
import json, sqlite3, sys
from pipeline.deliver.bundle.place_names import case_core_names
src = sqlite3.connect("file:" + sys.argv[1] + "?mode=ro", uri=True)
con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE item (item_id TEXT PRIMARY KEY, name TEXT, name_key TEXT)")
con.executemany("INSERT INTO item (item_id, name) VALUES (?, ?)", src.execute("SELECT item_id, name FROM item"))
print(json.dumps({i: after for i, _, after in case_core_names(con)}))
`, BUNDLE!], { cwd: ROOT, maxBuffer: 1 << 28 }).toString());
}

/** A seeded sample of a column's values (deterministic: every nth row). */
function sample(sql: string, n: number): unknown[] {
  const all = bundle().prepare(sql).all().map((r) => Object.values(r as Row)[0]);
  const step = Math.max(1, Math.floor(all.length / n));
  return all.filter((_, i) => i % step === 0).slice(0, n);
}

const f16clim = (b: Uint8Array): number[] => {
  const out: number[] = [];
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  for (let i = 0; i < b.length; i += 11) {
    out.push(b[i]!);
    for (let k = 0; k < 5; k++) out.push(f16(dv.getUint16(i + 1 + 2 * k, true)));
  }
  return out;
};
function f16(h: number): number {
  const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 0x1f, m = h & 0x3ff;
  if (e === 0) return s * m * 2 ** -24;
  if (e === 31) return m ? NaN : s * Infinity;
  return s * (1 + m / 1024) * 2 ** (e - 15);
}
const f32clim = (b: Uint8Array): number[] => {
  const out: number[] = [];
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  for (let i = 0; i < b.length; i += 21) {
    out.push(b[i]!);
    for (let k = 0; k < 5; k++) out.push(dv.getFloat32(i + 1 + 4 * k, true));
  }
  return out;
};

/** Parameters to try each read with, drawn from the bundle. */
function params(name: string): unknown[][] {
  switch (name) {
    case "ITEM": case "SECTIONS_FOR_ITEM":
      return sample("SELECT item_id FROM item ORDER BY ord", 200).map((v) => [v]);
    case "ITEM_FOR_SECTION": return sample("SELECT sid FROM item_section ORDER BY sid", 400).map((v) => [v]);
    case "SEARCH": return ["vedder", "creek", "lake", "fraser", "ko", "a", "salmon", "x_y"].map((q) => [q, 20]);
    case "SEARCH_PLACES": return ["vic", "hope", "prince", "fort", "a"].map((q) => [q, 20]);
    case "SEARCH_POINTERS": return ["tee pee", "cameron", "garbutt", "marshall", "a", "x_y"].map((q) => [q, 60]);
    case "GAUGE_FOR_SECTION": return sample("SELECT sid FROM section_gauge ORDER BY sid", 300).map((v) => [v]);
    case "GAUGE_POINTS": return [[]];
    case "LAKE_GAUGES": return sample("SELECT DISTINCT item_id FROM lake_gauge ORDER BY item_id", 100).map((v) => [v]);
    case "CLIM_PARAMETERS": return sample("SELECT station FROM gauge ORDER BY station", 200).map((v) => [v]);
    case "CLIMATOLOGY":
      return bundle().prepare("SELECT station, parameter FROM gauge_clim ORDER BY station, parameter").all()
        .filter((_, i) => i % 10 === 0).map((r) => [(r as Row).station, (r as Row).parameter]);
    default: throw new Error(`no parameters for ${name}`);
  }
}

// (T768 item 3) a run that NAMED a release but gave no BUNDLE checked nothing, and said nothing: it says so now, in the
// test's own name and on the console, so the release's output shows the parity + speed checks did not run
const unchecked = REL !== null && BUNDLE === null;
it(`release parity + perf${unchecked ? ` — NOT RUN: RELEASE_DIR is set but BUNDLE is not (the bundle it was cut from)` : ""}`, () => {
  if (unchecked) console.warn("release-perf NOT RUN: RELEASE_DIR is set but BUNDLE is not");
});

describe.skipIf(!live)("release parity + perf (Tier 2: RELEASE_DIR + BUNDLE)", () => {
  for (const [name, q] of Object.entries(RELEASE_QUERIES)) {
    it(`${name}: the release answers like the bundle`, () => {
      const rq = open(at(q.file)).prepare(q.sql);
      const bq = bundle().prepare(q.bundle);
      for (const p of params(name)) {
        const want = bq.all(...(p as never[]));
        const got = rq.all(...(p as never[]));
        if (name === "CLIMATOLOGY") {
          const g = got.map((r) => f16clim(unclim3((r as Row).bands as Uint8Array)));
          const w = want.map((r) => f32clim((r as Row).bands as Uint8Array));
          expect(g.length).toBe(w.length);
          g.forEach((arr, i) => arr.forEach((v, k) => {
            const x = w[i]![k]!;
            expect(Math.abs(v - x) <= Math.max(Math.abs(x) * 1e-3, 1e-4)).toBe(true);
          }));
        } else {
          const recased = (rows: unknown[]) => name !== "ITEM" ? rows
            : rows.map((r) => ({ ...(r as Row), name: casedNames()[String((r as Row).item_id)] ?? (r as Row).name }));
          expect([name, p, got]).toEqual([name, p, recased(want)]);
        }
      }
    });
  }

  it("(T686) down/2: every sampled pointer, decoded from its block as the reader does, is the bundle's", () => {
    const rq = open(at(CROSS.DOWN_BLOCK.file)).prepare(CROSS.DOWN_BLOCK.sql);
    const bq = bundle().prepare("SELECT down_sid FROM section_down WHERE sid = ?");
    for (const v of sample("SELECT sid FROM section_down ORDER BY sid", 400)) {
      const s = Number(v), k = Math.floor(s / 2 ** DOWN_BLOCK_BITS), r = rq.get(k) as Row | undefined;
      const b = r ? decodeDownBlock(k, r.b as Uint8Array) : null, i = b ? downSlot(b, s) : -1;
      expect([s, b && i >= 0 ? [{ down_sid: b.down[i] }] : []]).toEqual([s, bq.all(s)]);
    }
  });

  it("every keyed read plans a SEARCH, never a SCAN", () => {
    const keyed = ["ITEM", "SECTIONS_FOR_ITEM", "ITEM_FOR_SECTION", "GAUGE_FOR_SECTION", "LAKE_GAUGES",
                   "CLIM_PARAMETERS", "CLIMATOLOGY"];
    const reads: [string, { file: string; sql: string }, unknown[]][] = [
      ...keyed.map((n) => [n, RELEASE_QUERIES[n]!, params(n)[0]!] as [string, { file: string; sql: string }, unknown[]]),
      // (T686) down/2 is read by block
      ["DOWN_BLOCK", CROSS.DOWN_BLOCK, [0]]];
    for (const [n, q, p0] of reads) {
      const plan = open(at(q.file as PackName)).prepare(`EXPLAIN QUERY PLAN ${q.sql}`).all(...(p0 as never[]))
        .map((r) => String((r as Row).detail));
      expect([n, plan.filter((d) => /^SCAN /.test(d))]).toEqual([n, []]);
    }
  });

  const p95 = (fn: () => void, n = 300): number => {
    const t: number[] = [];
    for (let i = 0; i < n; i++) { const s = performance.now(); fn(); t.push(performance.now() - s); }
    t.sort((a, b) => a - b);
    return t[Math.floor(n * 0.95)]!;
  };

  it("the hot reads are within budget (p95, laptop)", () => {
    const sids = sample("SELECT sid FROM item_section ORDER BY sid", 300) as number[];
    const core = open("core"), water = open("water"), sid = open("regs-sid"), cond = open("conditions");
    const r2 = open("regs-2"), near = open("near");
    const A1 = core.prepare(RELEASE_QUERIES.ITEM_FOR_SECTION!.sql);
    const A1b = water.prepare("SELECT part_ix FROM part_section WHERE ord = ? AND sid = ?");
    const ords = core.prepare("SELECT ord FROM item_section WHERE sid = ?");
    const A2c = r2.prepare("SELECT * FROM cell WHERE akey = ? AND s = ?");
    const A2f = r2.prepare("SELECT j FROM ladder_frame WHERE id = ?");
    const cells = r2.prepare("SELECT akey, s, ladder FROM cell").all() as Row[];
    const A3 = sid.prepare("SELECT b FROM section_akey WHERE block = ?");
    const A5 = core.prepare(RELEASE_QUERIES.SEARCH!.sql);
    // (T686) near/2: one town's blob, decoded (the reader's `nearPlace`)
    const A6 = ((q) => ({ all: (id: number) => { const r = q.get(id) as Row | undefined; return r ? decodeNear(r.b as Uint8Array) : null; } }))(
      near.prepare(CROSS.NEAR_TOWN_BLOB.sql));
    const A7 = cond.prepare(RELEASE_QUERIES.GAUGE_FOR_SECTION!.sql);
    const A9 = water.prepare("SELECT sid FROM part_section WHERE ord = ?");
    let i = 0;
    const next = <T>(xs: T[]) => xs[(i++) % xs.length]!;
    const t = {
      A1: p95(() => { const s = next(sids); A1.get(s); const o = ords.get(s) as Row | undefined;
                      if (o) A1b.get(o.ord as number, s); }),
      A2: p95(() => { const c = next(cells); A2c.get(c.akey as number, c.s as number); A2f.get(c.ladder as number); }),
      A3: p95(() => A3.get(next(sids) >> 12)),
      A5: p95(() => A5.all(next(["ved", "cre", "lak", "fra", "kok"]), 20), 100),
      A6: p95(() => A6.all(next([1, 50, 200, 900, 1500]))),
      A7: p95(() => A7.get(next(sids))),
      A9: p95(() => A9.all(next([1, 100, 2000, 9000]))),
    };
    const budget: Record<string, number> = { A1: 2, A2: 5, A3: 2, A5: 2, A6: 2, A7: 2, A9: 2 };
    /*
     * KNOWN OVER, ACCEPTED WITH DEBOUNCE (owner decision 2026-10-20). A5 is the app's search, which matches a substring
     * ANYWHERE in a name (`LIKE '%q%'`): a full scan of 19.6k names + 2.9k aliases. Measured on the laptop: the bare
     * name scan alone is 1.9 ms p95, the whole search 5.4 ms (6.7 ms before `item.pieces`). The 2 ms budget was measured
     * on a PREFIX search (MINIMAL-PACKAGING §3 A5). The owner accepted ~5 ms (≈ 27–54 ms on a phone) over a trigram
     * index (≈ +1 MB, over the core gate) or prefix-only matching (changes what search finds), PROVIDED the box does not
     * query on every keystroke: `useSearch` waits `SEARCH_DEBOUNCE_MS` (200 ms) after the last one, pinned in
     * packages/ui/src/search.debounce.render.test.tsx (a burst of keystrokes -> exactly one search). A5 stays held to
     * this 12 ms regression ceiling (8 until T1605) instead of the 2 ms budget, so a slower search still fails here.
     */
    // (T1605, owner 2026-12-16 "Raise to 12 ms") 8 -> 12 ms: r-b533cb47afd5 measures 9-11 ms on the laptop.
    const KNOWN_OVER: Record<string, number> = { A5: 12 };
    const over = Object.entries(t).filter(([k, v]) => v > (KNOWN_OVER[k] ?? budget[k]!));
    console.log("release p95 (ms):", Object.fromEntries(Object.entries(t).map(([k, v]) => [k, +v.toFixed(3)])));
    expect(over).toEqual([]);
  });
});
