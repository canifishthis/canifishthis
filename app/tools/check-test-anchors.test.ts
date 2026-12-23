/**
 * (T667 work item 4) The test-anchor scanner (`check-test-anchors.mjs`, the rule is its header) finds one planted
 * offender of each kind, leaves a test on its own data alone, and FAILS on every offender (owner D4: no baseline, no
 * list of excused files; switched on 2026-11-11 when the offender list reached zero). `--report` only counts.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { basename } from "node:path";
import { ITEM_ID_KINDS } from "../packages/data/src/itemId";
import { miniReleaseDir } from "../packages/data/src/sql/drivers/releaseDir";
// @ts-expect-error a .mjs tool, no types
import { INSTEAD, KINDS, committedReleaseIds, isDigest, main, realReleaseIds, report, scan, scanSource, strict, totals } from "./check-test-anchors.mjs";

type Hit = [number, string, string];
const hits = (src: string, committed: string[] = []): Hit[] => scanSource(src, "planted.test.tsx", committed);
const kinds = (src: string, committed: string[] = []): string[] => hits(src, committed).map((h) => h[1]);

/** a test block that follows the regs fixture release */
const FIXTURE = `import { openRegsFixture } from "@app/data/release/node";\n`;
const inFixture = (body: string) => `${FIXTURE}describe("on the fixture", () => { const l = openRegsFixture();\n${body}\n});`;

describe("T667 test anchors: what is found", () => {
  it("one planted offender of each kind", () => {
    const planted: Record<string, string> = {
      path: `const REPO = "."; const d = join(REPO, "data/release");`,
      pointer: `const p = join(__dirname, "../../data/release", "LATEST");`,
      env: `const REL = process.env.RELEASE_DIR;`,
      "raw-section": inFixture(`mount("conditions", 578 as SectionId, l);`),
      "raw-part": inFixture(`mount("gnis:2936", 2, l);`),
      "release-id": inFixture(`expect(l.manifest.data_release).toBe("r-303b4007a70a");`),
      digest: inFixture(`expect(l.manifest.handles).toBe("d5242c0c9f1e77aa");`),
      absent: inFixture(`expect(g.exit).not.toHaveProperty("at");`),
    };
    expect(Object.keys(planted).sort()).toEqual([...KINDS].sort());
    for (const [kind, src] of Object.entries(planted)) expect(kinds(src), kind).toContain(kind);
    expect(kinds(planted.env!)).toEqual(["env"]);
    expect(kinds(planted["raw-section"]!)).toEqual(["raw-section"]);
    expect(kinds(planted["raw-part"]!)).toEqual(["raw-part"]);
  });

  it("(T1103, T1413) a part number after a water id of any kind the app reads (a `wsc:` one too)", () => {
    const ids: Record<keyof typeof ITEM_ID_KINDS, string> = { gnis: "gnis:2936", wbk: "wbk:329504244", wsc: "wsc:100-019698-831000", blk: "blk:-12" };
    expect(Object.keys(ids).sort()).toEqual(Object.keys(ITEM_ID_KINDS).sort());
    for (const id of Object.values(ids)) {
      expect(hits(inFixture(`mount("${id}", 2, l);`)), id).toEqual([[3, "raw-part", `"${id}", 2`]]);
      // part 0 is the mouth end, and the helper's own call names a blue line: neither is one
      expect(hits(inFixture(`mount("${id}", 0, l);\nconst p = names.partAt("${id}", 356362759, 1200);`)), id).toEqual([]);
    }
  });

  it("the other spellings: sectionLine(n), keyed values, arrays, .lake(item, n), ../ paths, env[...]", () => {
    expect(hits(inFixture(`await st.sectionLine(316756);\nopen({ tapSid: 1236847, partIx: 3 });\nconst s = [9001, 9002] as SectionId[];\nawait names.lake("wbk:329504244", 1);`)))
      .toEqual([[3, "raw-section", "sectionLine(316756)"], [4, "raw-section", "tapSid: 1236847"], [4, "raw-part", "partIx: 3"],
                [5, "raw-section", "[9001, 9002] as SectionId[]"], [6, "raw-part", "lake(…, 1)"]]);
    expect(kinds(`const p = resolve(__dirname, "../../..", "data/generated/bundle/bundle.sqlite");`)).toEqual(["path"]);
    expect(kinds(`const p = "../../data/curated/waters/cuts.json";`)).toEqual(["path"]);
    expect(kinds(`const r = env["RELEASE_DIR"];`)).toEqual(["env"]);
    expect(kinds(inFixture(`expect(m.tiles).toBe("d768d6e135e62b99.c9f9604f12bf");`))).toEqual(["digest"]);
  });

  it("(T680) a section or part number typed into an expected string, where the file's own template puts one", () => {
    // r-483b295de57c: the re-cut moved 578 to 586 and this failed only in CI, after the push
    const mock = `vi.mock("x", () => ({ Panel: ({ section }) => \`panel for \${section} at \${lat}\`,\n` +
      `  Regs: (p) => \`regs on \${p.item} part \${p.part}\` }));\n`;
    expect(hits(mock + inFixture(`expect(t).toEqual(["Unnamed · R1", "panel for 578 at 49.1"]);\nexpect(r).toBe("regs on gnis:8634 part 3");`)))
      .toEqual([[5, "raw-section",'"panel for 578 at " typed where `panel for ${section} at ${lat}` puts it'],
                [6, "raw-part", '" part 3" typed where `regs on ${p.item} part ${p.part}` puts it']]);
    // inside a longer expected string, and in a template's literal text too
    expect(kinds(mock + inFixture("expect(x).toBe(`Map | panel for 586 at ${lat} | no bar`);"))).toEqual(["raw-section"]);
  });

  it("(T768 / T993 item 10, 0.8.5 stop 9) a field's absence asserted on what a release holds: every spelling", () => {
    // the next release adds the field within its format (T985 water_exit lon/lat, additive in water/3) and fails these
    const said = [
      `expect(g.exit).not.toHaveProperty("at");`,
      `expect("at" in g.exit).toBe(false);`,
      `expect("at" in g.exit).toEqual(false);`,
      `expect("at" in g.exit).toBeFalsy();`,
      `expect("at" in g.exit).not.toBe(true);`,
      `expect("at" in g.exit).not.toBeTruthy();`,
      `expect(Object.hasOwn(g.exit, "at")).toBe(false);`,
      `expect(g.exit.hasOwnProperty("at")).toStrictEqual(false);`,
      `expect(Object.keys(g.exit)).toEqual(["item", "name", "part"]);`,
      `expect(Object.keys(row).sort()).toStrictEqual(["down_ord", "down_part", "ord"]);`,
      `expect(Object.getOwnPropertyNames(await read())).toEqual(["ord"]);`,
      `await expect(load()).resolves.not.toHaveProperty("at");`,
      // (review) the spellings the first cut missed
      `expect(Object.keys(g.exit)).not.toContain("at");`,
      `expect(Object.keys(g.exit).includes("at")).toBe(false);`,
      `expect(Reflect.has(g.exit, "at")).toBe(false);`,
      `expect(Object.prototype.hasOwnProperty.call(g.exit, "at")).toBe(false);`,
    ];
    for (const s of said) expect(hits(inFixture(s)), s).toEqual([[3, "absent", s.replace(/^await |;$/g, "").slice(0, 70)]]);
  });

  it("(T768 / T993 item 10) the near misses: a field present, a value, a list the code declares, a test on its own data", () => {
    const fine = [
      `expect(g.exit).toHaveProperty("at");`,                                   // present
      `expect("at" in g.exit).toBe(true);`,
      `expect("at" in g.exit).not.toBe(false);`,
      `expect(Object.keys(g.exit)).toEqual(expect.arrayContaining(["item", "name", "part"]));`,
      `expect(g.exit).toMatchObject({ item: "gnis:3062", part: 1 });`,
      `expect(Object.keys(c)).toEqual([...CELL_COLUMNS.slice(2)]);`,            // the code's own list is the contract
      `expect(Object.keys(c)).toEqual([]);`,                                     // nothing typed
      `expect(g.exit?.at).toBeUndefined();`,                                     // a value (header: not one)
      `expect(Object.keys(names)).toEqual(Object.keys(want));`,
      `expect(Object.keys(g.exit)).toContain("at");`,                          // present
      `expect(Object.keys(g.exit).includes("at")).toBe(true);`,
      `expect(names).not.toContain("Vedder River");`,                            // a value list, not a field list
      `expect(g.exit).toEqual({ item: "gnis:3062", name: "Vedder River", part: 1 });`,
    ];
    for (const s of fine) expect(hits(inFixture(s)), s).toEqual([]);
    // the same shape assertions in a block on its own data name that data (a pin counts only where a release is followed)
    expect(hits(`describe("own", () => { const row = { ord: 1 }; expect(row).not.toHaveProperty("at");\n` +
      `expect(Object.keys(row)).toEqual(["ord"]); expect("at" in row).toBe(false); });`)).toEqual([]);
  });

  it("a committed fixture release's id typed out is found in any file", () => {
    const src = `const dir = join(root, "r-1a2b3c4d5e6f");`;
    expect(kinds(src)).toEqual([]);
    expect(hits(src, ["r-1a2b3c4d5e6f"])).toEqual([[1, "release-id", "r-1a2b3c4d5e6f"]]);
  });

});

describe("T667 test anchors: what is left alone", () => {
  it("a test on its own data: numbers, ids and digests name that data", () => {
    const own = `import { makeFixtureSource } from "@app/data/fixture";
// REPO/data/release and r-303b4007a70a and 578 as SectionId in a comment are not code
const UNNAMED = 99_999 as SectionId;
describe("own data", () => {
  it("reads data/release in its title only", () => {
    const tmp = mkdtempSync("x"); mkdirSync(join(tmp, "data/release"));
    writeFileSync(join(tmp, "data/release", "LATEST"), "r-303b4007a70a");
    open({ item: "gnis:2936", partIx: 2, tapSid: 12, handles: "d5242c0c9f1e77aa" }); mount("gnis:2936", 2, UNNAMED);
    expect(reason).toBe("no release on this machine (data/release/r-*)");
  });
});`;
    expect(hits(own)).toEqual([]);
  });

  it("a pin counts only in the block that follows a release — directly, or through a module-level name", () => {
    const mixed = `${FIXTURE}import type { SectionId } from "@app/data";
const FREE = 99_999 as SectionId;
const VEDDER = 1236847 as SectionId;
let store: unknown;
beforeAll(async () => { store = await openRegsStore(openRegsFixture()); });
async function mount(sid: SectionId, loader?: ReturnType<typeof openRegsFixture>) { return [sid, loader]; }
describe("own data", () => { it("a", () => { mount(FREE); mount(7 as SectionId); }); });
describe("the fixture, through the store", () => { it("b", () => { read(store, VEDDER, 8 as SectionId); }); });`;
    // FREE and 7 are the synthetic block's (mount names the reader only in a type); VEDDER and 8 are the fixture block's
    expect(hits(mixed)).toEqual([[4, "raw-section", "1236847 as SectionId"], [9, "raw-section", "8 as SectionId"]]);
  });

  it("0 names nothing; invented ids and digests are not pins; a name through the helper is the allowed way", () => {
    expect(hits(inFixture(`open({ sid: 0, partIx: 0 }); mount("gnis:3062", 0); const none = 0 as SectionId;`))).toEqual([]);
    expect(hits(inFixture(`const a = "r-000000000001", b = "r-aaaaaaaaaaaa", c = "0123456789abcdef", d = "0000000000000000.000000000000";`))).toEqual([]);
    expect(hits(inFixture(`const names = sectionNames(l);\nconst h = await names.stream(354088147, 0);\n` +
      `const p = await names.part("gnis:2936", "skeena_river__tidal_boundary", "skeena_river__exchamsiks_river_into_skeena_river");\n` +
      `mount("gnis:2936", p, l); await mount("conditions", h as SectionId, l);`))).toEqual([]);
    // a committed data file by name (`repoData`, conformance/src/repoData.ts) is no path read; the typed path still is
    expect(hits(`const p = repoData("curated/waters/cuts.json"); expect(text).toContain(repoData("source/osm/places.json"));`)).toEqual([]);
    expect(kinds(`expect(text).toContain("data/curated/waters/cuts.json");`)).toEqual(["path"]);
    expect(realReleaseIds("r-303b4007a70a r-000000000001")).toEqual(["r-303b4007a70a"]);
    expect([isDigest("d5242c0c9f1e77aa"), isDigest("fedcba9876543210"), isDigest("aaaaaaaaaaaaaaaa")]).toEqual([true, false, false]);
  });

  it("(T680 near misses) the name through the helper, a label that only reads like the slot, 0, a block on its own data", () => {
    const mock = `vi.mock("x", () => ({ Panel: ({ section }) => \`panel for \${section} at \${lat}\`,\n` +
      `  Regs: (p) => \`regs on \${p.item} part \${p.part}\`, Row: ({ n }) => \`row \${n} at x\` }));\n`;
    expect(hits(mock + inFixture(
      "expect(t).toBe(`panel for ${unnamed} at 49.1`); expect(r).toBe(`regs on gnis:8634 part ${twoUp}`);\n" +
      `expect(l).toEqual(["Vedder → Slesse, part 1 of 5 · Chilliwack River", "panel for 0 at 49.1", "row 7 at x"]);`))).toEqual([]);
    // the same strings in a block on its own data name that data
    expect(hits(mock + `describe("own", () => { expect(t).toBe("panel for 578 at 49.1"); });`)).toEqual([]);
  });

  it("an invented tiles id is two counting runs; one real half is a real id", () => {
    expect(hits(inFixture(`const t = "0123456789abcdef.0123456789ab", u = "fedcba9876543210.0123456789ab";`))).toEqual([]);
    expect(["d768d6e135e62b99.0123456789ab", "0123456789abcdef.c9f9604f12bf", "d768d6e135e62b99.c9f9604f12bf"].map(isDigest))
      .toEqual([true, true, true]);
    expect(kinds(inFixture(`expect(m.tiles).toBe("0123456789abcdef.c9f9604f12bf");`))).toEqual(["digest"]);
  });

  it("the stream key in the helper's partAt(item, key, metre) is a name; every other number after a water id is a part", () => {
    expect(hits(inFixture(`const names = sectionNames(l);\nconst p = await names.partAt("gnis:2936", 360216952, 1017);`))).toEqual([]);
    // NEAR MISSES, each still a raw part: @app/core's partAt(g, item, PART) (no receiver, the water id second), a
    // method of that shape, the helper's name with another arity, any other call, and .lake(item, n)
    const still: [string, string][] = [
      [`const i = partAt(g, "gnis:3137", 3);`, `"gnis:3137", 3`],
      [`const i = nav.partAt(g, "gnis:3137", 3);`, `"gnis:3137", 3`],
      [`const i = partAt("gnis:3137", 3, 1017);`, `"gnis:3137", 3`],
      [`const i = names.partAt("gnis:3137", 3);`, `"gnis:3137", 3`],
      [`const i = names.partAt("gnis:3137", 3, 1017, 4);`, `"gnis:3137", 3`],
      [`const i = names.part("gnis:3137", 3, 1017);`, `"gnis:3137", 3`],
      [`const i = names.partAt(x, "gnis:3137", 3);`, `"gnis:3137", 3`],
      [`const i = await names.lake("gnis:3137", 3);`, `lake(…, 3)`],
    ];
    for (const [src, what] of still) expect(hits(inFixture(`const names = sectionNames(l);\n${src}`)), src).toEqual([[4, "raw-part", what]]);
  });
});

describe("T667 test anchors: the guard", () => {
  /** a git tree of two test files, one offending */
  function tree(): string {
    const app = mkdtempSync(join(tmpdir(), "anchors-"));
    mkdirSync(join(app, "t"));
    writeFileSync(join(app, "t/bad.test.ts"), `const REPO = ".";\nconst d = join(REPO, "data/release");\n`);
    writeFileSync(join(app, "t/ok.test.ts"), `it("a", () => { expect(1).toBe(1); });\n`);
    execFileSync("git", ["init", "-q"], { cwd: app });
    return app;
  }

  it("the guard fails on an offender, naming the hit and what to write instead; --report only counts; clean, it passes", () => {
    const app = tree(), found = scan(app);
    expect(Object.keys(found)).toEqual(["t/bad.test.ts"]);
    expect(totals(found).path).toEqual([1, 1]);
    expect(report(found, 2)).toContain("test anchors (app): 1 of 2 test files offend");
    const out: string[] = [], log = (s: string) => { out.push(s); };
    expect(main(["--report"], app, log)).toBe(0);
    expect(out.join("\n")).not.toContain("Instead:");
    expect([main([], app, log), main(["--strict"], app, log), main(["--json"], app, log)]).toEqual([1, 1, 1]);
    const said = out.join("\n");
    expect(said).toContain("t/bad.test.ts:2  path: data/release");
    expect(said).toContain(`  path: ${INSTEAD.path}`);
    expect(said).toContain("liveRelease()");
    expect(said).toContain("no list of excused files");
    expect(said).not.toContain("  raw-section:");                    // advice for the kinds hit, only
    expect(Object.keys(INSTEAD).sort()).toEqual([...KINDS].sort());
    writeFileSync(join(app, "t/bad.test.ts"), `it("b", () => { expect(2).toBe(2); });\n`);
    expect(main([], app, log)).toBe(0);
  });

  it("the guard is on unless a run only reports", () => {
    expect([strict([]), strict(["--strict"]), strict(["--json"]), strict(["--list"]), strict(["--report"])])
      .toEqual([true, true, true, true, false]);
  });
});

describe("T667 slice 8: the mini release is anchor (b)", () => {
  it("its id is a committed fixture release's, and a test on it follows a release", () => {
    expect(committedReleaseIds()).toContain(basename(miniReleaseDir()));
    // a section number typed beside openMiniRelease() is a pin; the same number in a test on its own data is not
    const on = `import { openMiniRelease } from "@app/data/release/node";\n` +
      `it("x", async () => { const l = openMiniRelease(); expect(await f(l)).toBe(12 as SectionId); });`;
    expect(kinds(on)).toEqual(["raw-section"]);
    expect(kinds(`it("x", () => { expect(g()).toBe(12 as SectionId); });`)).toEqual([]);
  });
});
