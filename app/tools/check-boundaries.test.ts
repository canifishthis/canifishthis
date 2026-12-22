/**
 * THE TWO GATES THAT SCAN THE WHOLE TREE, tested together in ONE FILE because they cannot
 * be tested apart.
 *
 * Each test writes a fixture into a scratch tree under the OS temp dir (`inScratch`, T156) and runs the real checker
 * over it through `CHECK_ROOT`. They used to write into the real workspace, where other suites walking packages/ in
 * parallel workers met a half-deleted fixture (ENOENT); the scratch trees end that. The file still keeps both gates
 * together, and the fixture names (`_bnd*` / `_plat*`) stay unique so a failure is legible.
 *
 * Every case below was a real bug during authoring: a bare side-effect import, a multiline
 * import that swallowed the statement above it, an import read out of a doc comment, and a
 * banned API read out of the comment explaining why the file does not call it.
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";

const ROOT = new URL("..", import.meta.url).pathname;

/*
 * FIXTURES ARE WRITTEN OUTSIDE THE APP TREE (T156).
 *
 * Both gates scan a whole tree, and so do other suites (check-colours, one-speaker, no-localhost) that vitest runs in
 * parallel workers. A fixture written into packages/ was on disk while their walks listed it and gone when they read
 * it: ENOENT on `_plat.web.ts`, a flake that appeared only when they ran together. So each case gets a scratch tree
 * under the OS temp dir — the app's `layers.json` and the fixture, nothing else — and the real gate runs on it through
 * `CHECK_ROOT`. The real tree is checked as is by each gate's "passes on a clean tree".
 */
/** (T1154, T1433) The map's engine folder, as the app has it (Mapbox's): the engine rule fails a tree without it (W46). */
const ENGINE_DIR = "packages/map/src/native/mapbox";
const ENGINE_DIRS = [ENGINE_DIR];

function inScratch<T>(files: Record<string, string>, run: (root: string) => T, { engine = true } = {}): T {
  const root = mkdtempSync(join(tmpdir(), "app-gate-"));
  try {
    copyFileSync(`${ROOT}layers.json`, join(root, "layers.json"));
    if (engine) for (const d of ENGINE_DIRS) mkdirSync(join(root, d), { recursive: true });
    for (const [f, src] of Object.entries(files)) {
      mkdirSync(dirname(join(root, f)), { recursive: true });
      writeFileSync(join(root, f), src);
    }
    return run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

/** Run one gate over `root`; its exit code and what it said on stderr. */
function runGate(tool: string, root: string): { status: number; stderr: string } {
  try {
    execFileSync("node", [`${ROOT}tools/${tool}`], { stdio: "pipe", env: { ...process.env, CHECK_ROOT: root } });
    return { status: 0, stderr: "" };
  } catch (e: any) {
    return { status: e.status ?? 1, stderr: String(e.stderr ?? "") };
  }
}

/** One gate over a scratch tree holding `files`; its exit code. */
const gate = (tool: string, files: Record<string, string>): number =>
  inScratch(files, (root) => runGate(tool, root).status);

const check = (file: string, source: string): number => gate("check-boundaries.mjs", { [file]: source });

describe("the fixtures (T156)", () => {
  it("are written outside the app tree, where no other suite walks", () => {
    // mutation: `inScratch` making its tree under ROOT -> fails
    const file = "packages/ui-native/src/_plat.web.ts";
    inScratch({ [file]: "export const a = 1;\n" }, (root) => {
      expect(root.startsWith(ROOT)).toBe(false);
      expect(existsSync(join(root, file))).toBe(true);
      expect(existsSync(`${ROOT}${file}`)).toBe(false);
    });
  });

  it("reach the gate: each gate reports a scratch tree's violation under its own path", () => {
    // mutation: a gate ignoring CHECK_ROOT (it walks the clean real tree instead) -> fails
    expect(inScratch({ "packages/core/src/_bnd.ts": 'import "react-native";\n' },
      (root) => runGate("check-boundaries.mjs", root).stderr.split("\n")[0])).toBe("✗ packages/core/src/_bnd.ts");
    expect(inScratch({ "packages/ui-native/src/_plat.ts": "export const el = document.body;\n" },
      (root) => runGate("check-platform.mjs", root).stderr.split("\n")[0])).toBe(
      '✗ packages/ui-native/src/_plat.ts: uses "document." in shared code — DOM is absent in React Native');
  });
});

describe("layer boundaries", () => {
  it("passes on a clean tree", () => {
    expect(execFileSync("node", [`${ROOT}tools/check-boundaries.mjs`]).toString())
      .toContain("clean");
  });

  it.each([
    ["bare side-effect import", "packages/ui/src/_bnd.ts", 'import "react-native";\n'],
    ["dynamic import", "packages/core/src/_bnd.ts", 'export const f = () => import("maplibre-gl");\n'],
    ["require()", "packages/data/src/_bnd.ts", 'const x = require("react-dom");\n'],
    ["multiline named import", "packages/core/src/_bnd.ts", 'import {\n a,\n b\n} from "react";\n'],
    ["a test file cannot smuggle one in", "packages/core/src/_bnd.test.ts",
      'import "react-native";\nimport { it } from "vitest";\n'],
  ])("rejects: %s", (_name, file, src) => {
    expect(check(file, src)).toBe(1);
  });

  it.each([
    ["vitest inside a test file", "packages/core/src/_bnd.test.ts", 'import { it } from "vitest";\n'],
    ["data -> core", "packages/data/src/_bnd.ts", 'import { freshness } from "@app/core";\nexport const f = freshness;\n'],
    ["ui -> react", "packages/ui/src/_bnd.ts", 'import { useState } from "react";\nexport const f = useState;\n'],
  ])("allows: %s", (_name, file, src) => {
    expect(check(file, src)).toBe(0);
  });
});

describe("nested layers", () => {
  it("lets an inner layer allow what its parent forbids", () => {
    // `packages/data` may not name a database; its drivers directory is the one place that
    // may. Before most-specific matching, an inner layer could only ever be STRICTER than
    // the layer around it, which makes a driver impossible to express — and the workaround
    // was always going to be weakening the outer rule for everyone.
    const spec = JSON.parse(readFileSync(
      fileURLToPath(new URL("../layers.json", import.meta.url)), "utf8"));
    const outer = spec.layers["packages/data"].mayImport;
    const inner = spec.layers["packages/data/src/sql/drivers"].mayImport;
    expect(outer).not.toContain("node:sqlite");
    expect(inner).toContain("node:sqlite");
    // and the real tree passes, which is the actual assertion
  });
});

describe("(T1154, T1433) the map engine stays in its folder", () => {
  // the engine's folder exists in each tree, as in the app: the rule learns the engine folders from native/
  const ENGINE = { "packages/map/src/native/mapbox/View.tsx": "export const View = 1;\n" };
  const shell = (file: string, src: string): number => gate("check-boundaries.mjs", { ...ENGINE, [file]: src });

  it.each([
    // the three mutations the ticket names, each a rule of its own
    ["the SDK imported by the phone map", "packages/map/src/native/PhoneMap.tsx",
      'import { MapView } from "@rnmapbox/maps";\nexport const x = MapView;\n'],
    ["the phone's entry reaching past the phone map into the engine folder", "packages/map/src/Map.native.tsx",
      'import "./native/mapbox/View";\n'],
    // (T1433) the web map never reaches the phone's engine
    ["the web map reaching into the engine folder", "packages/map/src/web/_bnd.ts",
      'export { View } from "../native/mapbox/View";\n'],
    ["the SDK named in a lazy load", "packages/map/src/native/probe.ts",
      'export const sdk = () => require("@rnmapbox/maps");\n'],
    ["the binding's event bus", "packages/map/src/native/useColouring.ts",
      'import { DeviceEventEmitter } from "react-native";\nexport const e = DeviceEventEmitter;\n'],
    ["the SDK named in a plain string", "packages/map/src/native/PhoneMap.tsx", 'export const sdk = "@rnmapbox/maps";\n'],
    ["a shared helper reaching into it", "packages/map/src/look.ts",
      'export { View } from "./native/mapbox/View";\n'],
    // (review) React Native's other ways to reach a native module by name
    ["NativeEventEmitter", "packages/map/src/native/probe.ts",
      'import { NativeEventEmitter } from "react-native";\nexport const e = NativeEventEmitter;\n'],
    ["NativeModules", "packages/map/src/native/PhoneMap.tsx", 'import { NativeModules } from "react-native";\nexport const m = NativeModules;\n'],
    ["requireNativeComponent", "packages/map/src/native/labelHold.tsx",
      'import { requireNativeComponent } from "react-native";\nexport const v = requireNativeComponent("X");\n'],
    // (T1433) the web's map SDK never reaches the phone's engine (layers.json bans it there)
    ["the web's SDK in the phone's engine folder", "packages/map/src/native/mapbox/View.tsx",
      'import maplibregl from "maplibre-gl";\nexport const x = maplibregl;\n'],
    // (T1433) and the web's SDK stays in the web map's folder (layers.json `packages/map/src/web`)
    ["the web's SDK in a shared file", "packages/map/src/look.ts",
      'import maplibregl from "maplibre-gl";\nexport const x = maplibregl;\n'],
    ["the web's SDK in the phone map", "packages/map/src/native/PhoneMap.tsx",
      'import maplibregl from "maplibre-gl";\nexport const x = maplibregl;\n'],
    // a folder of native/ that is not a named engine is scanned like any other
    ["a helper folder beside the engine", "packages/map/src/native/helpers/events.ts",
      'import { DeviceEventEmitter } from "react-native";\nexport const e = DeviceEventEmitter;\n'],
  ])("rejects: %s", (_name, file, src) => {
    expect(shell(file, src)).toBe(1);
  });

  it.each([
    ["the SDK and expo's native module inside the engine folder", "packages/map/src/native/mapbox/Tree.tsx",
      'import { MapView } from "@rnmapbox/maps";\nimport { requireNativeModule } from "expo";\nimport { useRef } from "react";\nexport const x = [MapView, requireNativeModule, useRef];\n'],
    ["the engine using what lives beside it", "packages/map/src/native/mapbox/tiles.ts",
      'export { areaLayer } from "../style";\n'],
    // (T1433) the phone map's own files reach its engine (the gateway kept for two engines is folded in)
    ["the phone map reaching its engine", "packages/map/src/native/PhoneMap.tsx", 'export { View } from "./mapbox/View";\n'],
    ["a phone map hook reaching its engine's types", "packages/map/src/native/usePress.ts",
      'export type { MapRefs } from "./mapbox/types";\n'],
    ["the phone's entry through the phone map", "packages/map/src/Map.native.tsx", 'export { Map } from "./native/PhoneMap";\n'],
    ["a test mocking the SDK at its boundary", "packages/map/src/_bnd.render.test.tsx",
      'import { it, vi } from "vitest";\nvi.mock("@rnmapbox/maps", () => ({}));\nit("", () => {});\n'],
    ["the SDK and the event bus named in a comment", "packages/map/src/native/useColouring.ts",
      '/** `onTileIds` on DeviceEventEmitter, from "@rnmapbox/maps" */\nexport const x = 1;\n'],
    ["the web map's own SDK", "packages/map/src/web/_bnd.ts", 'import maplibregl from "maplibre-gl";\nexport const x = maplibregl;\n'],
  ])("allows: %s", (_name, file, src) => {
    expect(shell(file, src)).toBe(0);
  });

  it("fails, by name, a tree without the engine folder it names (never a silent pass)", () => {
    const run = inScratch({ "packages/map/src/Map.native.tsx": "export const x = 1;\n" },
      (root) => runGate("check-boundaries.mjs", root), { engine: false });
    expect([run.status, run.stderr.split("\n")[0]]).toEqual([1, `✗ ${ENGINE_DIR}`]);
  });
});

describe("the release drivers (P11)", () => {
  it("may name a platform database and file system; the loader around them may not", () => {
    expect(check("packages/data/src/release/drivers/_bnd.web.ts",
      'import initSqlJs from "sql.js";\nexport const x = initSqlJs;\n')).toBe(0);
    expect(check("packages/data/src/release/drivers/_bnd.native.ts",
      'import { File } from "expo-file-system";\nexport const x = File;\n')).toBe(0);
    expect(check("packages/data/src/release/_bnd.ts",
      'import { openDatabaseAsync } from "expo-sqlite";\nexport const x = openDatabaseAsync;\n')).not.toBe(0);
  });
});

describe("comments are not code", () => {
  it("does not read an import out of a sentence", () => {
    // A doc comment explaining a decision can easily contain the shape `… from "x"`, and
    // the checker reported one as an illegal import of a fragment of English. A gate that
    // fails on prose teaches people to stop writing prose.
    expect(check("packages/core/src/_bnd.ts",
      '/** A claim that differs from "react-native" entirely. */\n' +
      '// see also: this differs from "maplibre-gl"\n' +
      'export const x = 1;\n')).toBe(0);
  });

  it("does not read an import out of a JSX string", () => {
    /*
     * The real failure: `export function DonorPanel(` began a match whose lazy fill ran to
     * the end of the file looking for ` from "`, found one in JSX —
     * `{cond ? "from" : "forecast from"}{" "}` — and reported the module as importing the
     * fragment `}{`. A gate that invents an import out of rendered English fails on the
     * files most worth checking.
     */
    expect(check("packages/ui-native/src/_bnd.tsx",
      'export function C({ ahead }: { ahead: boolean }) {\n' +
      '  return <Text>{ahead ? "forecast from" : "from"}{" "}two gauges</Text>;\n' +
      '}\n')).toBe(0);
  });

  it("still catches a real re-export across wrapped lines", () => {
    // The fix bounds the clause at `(`, `)` and `;` — NOT at a newline. A long specifier
    // list is routinely wrapped, and bounding at the newline would let one through.
    expect(check("packages/core/src/_bnd.ts",
      'export {\n  a,\n  b,\n} from "react-native";\n')).not.toBe(0);
  });

  it("still catches a real import whose specifiers wrap", () => {
    expect(check("packages/core/src/_bnd.ts",
      'import {\n  a,\n  b,\n} from "react-native";\n')).not.toBe(0);
  });

  it("still sees a real import on the line after a comment", () => {
    // The stripper must not eat code along with the comment it precedes.
    expect(check("packages/core/src/_bnd.ts",
      '/* explanation */ import "react-native";\n')).not.toBe(0);
  });

  it("does not mistake a string containing // for a comment", () => {
    expect(check("packages/core/src/_bnd.ts",
      'export const u = "https://example.com";\nimport "react-native";\n')).not.toBe(0);
  });
});

describe("(T1138) imports are parsed, never matched in the text", () => {
  // the ticket's case: a What's-new bullet that ends in "from", so the word stands before a quote. (The bullet that failed
  // the 0.10.0 chat was reworded before it was committed; these are changelog.ts's shape and the same words.)
  const CHANGELOG = "export const CHANGELOG = [\n  { version: \"0.10.0\", notes: [\n" +
    "    \"Shared links open the same part, tab and day they were sent from\",\n    \"The bell shows only news\",\n  ] },\n];\n";

  type Case = readonly [name: string, file: string, src: string];
  const ALLOWED: Case[] = [
    ["a changelog bullet that ends in \"from\"", "packages/core/src/_bnd.ts", CHANGELOG],
    ["a quoted word after \"from\" in a string", "packages/core/src/_bnd.ts",
      "export const NOTE = 'It differs from \"react-native\" entirely';\n"],
    ["import statements inside a template's text", "packages/core/src/_bnd.ts",
      'export const HELP = `\nimport "react-native";\nimport { a } from "react-dom";\nrequire("expo");\n`;\n'],
    ["import statements inside a string", "packages/core/src/_bnd.ts", "export const HELP = 'require(\"expo\") or import(\"expo\")';\n"],
    ["\"from\" before a quoted word in JSX text", "packages/ui-native/src/_bnd.tsx",
      'export const c = <Text>\n  import it from "somewhere"\n</Text>;\n'],
    ["another function's string argument", "packages/core/src/_bnd.ts", 'export const x = required("react-native");\n'],
  ];
  const REFUSED: Case[] = [
    ["after a changelog bullet that ends in \"from\"", "packages/core/src/_bnd.ts", `${CHANGELOG}export { View } from "react-native";\n`],
    ["a type-only import", "packages/core/src/_bnd.ts", 'import type { View } from "react-native";\nexport type V = View;\n'],
    ["a type's import()", "packages/core/src/_bnd.ts", 'export type V = import("react-native").View;\n'],
    ["import = require", "packages/core/src/_bnd.ts", 'import rn = require("react-native");\nexport const v = rn;\n'],
    ["export *", "packages/core/src/_bnd.ts", 'export * from "react-native";\n'],
    ["export * as", "packages/core/src/_bnd.ts", 'export * as rn from "react-native";\n'],
    ["module.require", "packages/core/src/_bnd.ts", 'export const v = module.require("react-native");\n'],
    ["two imports on one line", "packages/core/src/_bnd.ts", 'import "./a"; import "react-native";\n'],
    ["a comment inside the import", "packages/core/src/_bnd.ts", 'import { View /* ; ( ) */ } from /* the */ "react-native";\nexport const v = View;\n'],
    ["a specifier in backticks", "packages/core/src/_bnd.ts", "export const v = () => import(`react-native`);\n"],
    ["code inside a template's ${}", "packages/core/src/_bnd.ts", 'export const v = `a ${require("react-native").x} b`;\n'],
    ["after an apostrophe in JSX text", "packages/ui-native/src/_bnd.tsx",
      'export const c = <Text>don\'t</Text>;\nexport const v = require("maplibre-gl");\n'],
    ["after a pattern that holds a quote", "packages/core/src/_bnd.ts", 'export const q = /["\'`]/;\nexport const v = require("react-native");\n'],
    // (review) a module that is not one plain string: the gate reads the string it begins with
    ["a path built from a string", "packages/core/src/_bnd.ts", 'export const v = (p: string) => require("react-native/" + p);\n'],
    ["a built path in import()", "packages/core/src/_bnd.ts", 'export const v = (p: string) => import("react-native/" + p);\n'],
    ["a cast specifier", "packages/core/src/_bnd.ts", 'export const v = () => import("react-native" as string);\n'],
    ["a satisfies, a !, brackets", "packages/core/src/_bnd.ts", 'export const v = require((("react-native"!) satisfies string));\n'],
    ["a fallback", "packages/core/src/_bnd.ts", 'export const v = require("react-native" || "x");\n'],
    ["a method on the string", "packages/core/src/_bnd.ts", 'export const v = require("react-native".trim());\n'],
    ["new require", "packages/core/src/_bnd.ts", 'export const v = new require("react-native");\n'],
    ["a union in a type's import()", "packages/core/src/_bnd.ts", 'export type V = import("react-native" | "x").V;\n'],
    ["a wrapper named $require", "packages/core/src/_bnd.ts", 'export const v = $require("react-native");\n'],
    ["the engine folder by a built path", "packages/map/src/_bnd.ts", 'export const v = (p: string) => require("./native/mapbox/" + p);\n'],
    ["in a .js file", "packages/core/src/_bnd.js", 'export const v = require("react-native");\n'],
  ];

  // every case is its own file of ONE tree, read by one run of the gate (a run per case costs the parser's start each time)
  const at = (kind: string, i: number, file: string) => file.replace("_bnd", `_bnd_${kind}${i}`);
  let refused: string[];
  beforeAll(() => {
    const files = Object.fromEntries([...ALLOWED.map(([, f, src], i) => [at("ok", i, f), src]),
                                      ...REFUSED.map(([, f, src], i) => [at("bad", i, f), src])]);
    refused = inScratch(files, (root) => runGate("check-boundaries.mjs", root)).stderr.split("\n")
      .filter((l) => l.startsWith("✗ ")).map((l) => l.slice(2));
  });

  it.each(ALLOWED.map((c, i) => [c[0], at("ok", i, c[1])]))("allows: %s", (_name, file) => {
    expect(refused).not.toContain(file);
  });
  it.each(REFUSED.map((c, i) => [c[0], at("bad", i, c[1])]))("rejects, once: %s", (_name, file) => {
    expect(refused.filter((f) => f === file)).toEqual([file]);
  });

  it("fails, by name and line, a file it cannot parse (never a guess at its imports)", () => {
    const run = inScratch({ "packages/core/src/_bnd.ts": 'export const a = 1;\nimport { from "react-native";\n' },
      (root) => runGate("check-boundaries.mjs", root));
    expect([run.status, run.stderr.includes("packages/core/src/_bnd.ts:2 does not parse, so its imports cannot be read: ")])
      .toEqual([1, true]);
  });
});

/** The platform gate over a scratch tree holding `files` (see `inScratch`); its exit code. */
const checkPlatform = (files: Record<string, string>): number => gate("check-platform.mjs", files);

describe("platform parity", () => {
  it("passes on a clean tree", () => {
    expect(execFileSync("node", [`${ROOT}tools/check-platform.mjs`]).toString())
      .toContain("clean");
  });

  it("(T436) catches shared map code importing a platform folder; the platform's own files may", () => {
    expect(checkPlatform({ "packages/map/src/_shared.ts": 'import { x } from "./web/thing";\nexport const y = x;\n' })).not.toBe(0);
    expect(checkPlatform({ "packages/map/src/_shared.ts": 'import { x } from "./native/thing";\nexport const y = x;\n' })).not.toBe(0);
    expect(checkPlatform({ "packages/map/src/web/_a.ts": 'import { x } from "../native/thing";\nexport const y = x;\n' })).not.toBe(0);
    expect(checkPlatform({ "packages/map/src/web/_a.ts": 'import { x } from "./thing";\nexport const y = x;\n',
                           "packages/map/src/_b.ts": 'export const z = 1;\n' })).toBe(0);
  });

  it("(T1411 review) a platform folder in any package, by path or by an @app/* export into it", () => {
    const pkg = '{ "name": "@app/map", "exports": { "./corridors": "./src/native/corridorLines.ts" } }';
    const lines = "export const corridorLines = 1;\n";
    // a `.web` / `.native` importer comes with its other half, importing nothing (a lone half fails rule 1)
    const partner = (f: string): Record<string, string> => {
      const m = /^(.*)\.(web|native)(\.tsx?)$/.exec(f);
      return m ? { [`${m[1]}.${m[2] === "web" ? "native" : "web"}${m[3]}`]: "export const y = 1;\n" } : {};
    };
    const via = (importer: string) => checkPlatform({ "packages/map/package.json": pkg, "packages/map/src/native/corridorLines.ts": lines,
      ...partner(importer), [importer]: 'import { corridorLines } from "@app/map/corridors";\nexport const y = corridorLines;\n' });
    expect([via("packages/ui-native/src/corridors/_shared.ts"), via("packages/ui-native/src/corridors/_a.web.ts"),
            via("packages/ui-native/src/corridors/_a.native.ts"), via("packages/ui-native/src/corridors/native/_a.ts")].map((n) => n !== 0))
      .toEqual([true, true, false, false]);
    const rel = (importer: string, spec: string) => checkPlatform({ "packages/ui-native/src/corridors/native/store.ts": lines,
      ...partner(importer), [importer]: `import { corridorLines } from "${spec}";\nexport const y = corridorLines;\n` });
    expect([rel("packages/ui-native/src/corridors/_shared.ts", "./native/store"),
            rel("packages/ui-native/src/corridors/_s.web.tsx", "./native/store"),
            rel("packages/ui-native/src/shell/_s.ts", "../corridors/native/store"),
            rel("packages/ui-native/src/corridors/_s.native.tsx", "./native/store")].map((n) => n !== 0))
      .toEqual([true, true, true, false]);
    expect(checkPlatform({ "packages/ui-native/src/corridors/native/store.ts": lines,
      "packages/ui-native/src/corridors/_r.ts": 'export const s = require("./native/store");\n' })).not.toBe(0);
  });

  it("catches a banned API in shared code", () => {
    expect(checkPlatform({ "packages/ui-native/src/_plat.ts":
      'export const el = document.createElement("canvas");\n' })).not.toBe(0);
  });

  it("catches accessibilityState, which react-native-web silently ignores", () => {
    // It does not warn and it does not throw — the prop is dropped and the element renders
    // with no aria attribute at all, so a screen reader sees nothing and every test that
    // looks at the DOM the way a sighted reader looks at the screen still passes.
    expect(checkPlatform({ "packages/ui-native/src/_plat.tsx":
      'export const a = <View accessibilityState={{ selected: true }} />;\n' })).not.toBe(0);
  });

  it("does not read a banned API out of a comment", () => {
    // THE REGRESSION. `hatch.ts` explains that `document.createElement("canvas")` is a
    // browser call this package may not make, and the gate failed on the explanation.
    expect(checkPlatform({ "packages/ui-native/src/_plat.ts":
      '/**\n' +
      ' * Not a canvas: `document.createElement("canvas")` is a browser API this package\n' +
      ' * may not touch, so the pattern is built as bytes instead.\n' +
      ' */\n' +
      '// see also: accessibilityState is banned here\n' +
      'export const x = 1;\n' })).toBe(0);
  });

  it("still sees a real call on the line after a comment", () => {
    // The stripper must not eat code along with the comment it precedes.
    expect(checkPlatform({ "packages/ui-native/src/_plat.ts":
      '/* explanation */ export const el = document.body;\n' })).not.toBe(0);
  });

  it("keeps string literals, where a banned API is usually a real dynamic call", () => {
    expect(checkPlatform({ "packages/ui-native/src/_plat.ts":
      'export const k = "document.";\n' })).not.toBe(0);
  });

  it("ignores platform variant files, which may use their own platform's APIs", () => {
    // Both halves, because an incomplete variant set is its own violation — that is how a
    // feature ships on one platform only.
    expect(checkPlatform({
      "packages/ui-native/src/_plat.web.ts": 'export const el = document.createElement("div");\n',
      "packages/ui-native/src/_plat.native.ts": 'export const el = null;\n',
    })).toBe(0);
  });

  it("catches a variant that ships on one platform only", () => {
    expect(checkPlatform({
      "packages/ui-native/src/_plat.web.ts": 'export const el = 1;\n',
    })).not.toBe(0);
  });

  it("holds @app/data's platform pairs too (the release drivers, P11)", () => {
    // packages/data holds the database and file-system drivers, which are exactly the pairs that ship on one platform
    // only when one half is forgotten. It was outside the variant scan, so a lone `.web.ts` there passed.
    expect(checkPlatform({
      "packages/data/src/release/drivers/_plat.web.ts": 'export const el = 1;\n',
    })).not.toBe(0);
    expect(checkPlatform({
      "packages/data/src/release/drivers/_plat.web.ts": 'export const a = 1;\nexport const b = 2;\n',
      "packages/data/src/release/drivers/_plat.native.ts": 'export const a = 1;\n',
    })).not.toBe(0);
  });

  it("refuses an inline platform branch in shared code (T410): it goes in a .web / .native pair", () => {
    // mutation: the INLINE scan dropped, or a pattern removed from it -> each case passes and fails here
    expect(checkPlatform({ "packages/ui-native/src/_plat.ts":
      'import { Platform } from "react-native";\nexport const w = Platform.OS === "web";\n' })).not.toBe(0);
    expect(checkPlatform({ "packages/ui-native/src/_plat.ts":
      'export const w = typeof window !== "undefined";\n' })).not.toBe(0);
    expect(checkPlatform({ "packages/data/src/_plat.ts":
      'export const d = typeof document === "undefined";\n' })).not.toBe(0);
    expect(checkPlatform({ "apps/mobile/src/_plat.ts":
      'export const n = typeof navigator === "undefined";\n' })).not.toBe(0);
  });

  it("lets a variant file, a comment and Platform.select read the platform", () => {
    expect(checkPlatform({
      "packages/ui-native/src/_plat.web.ts": 'export const w = typeof window !== "undefined";\n',
      "packages/ui-native/src/_plat.native.ts": 'import { Platform } from "react-native";\nexport const w = Platform.OS === "ios";\n',
      "packages/ui-native/src/_said.ts": '// on the web (`Platform.OS`, `typeof window`) it differs\nexport const s = 1;\n',
      "packages/ui-native/src/_select.ts": 'import { Platform } from "react-native";\nexport const s = Platform.select({ web: 1, default: 2 });\n',
    })).toBe(0);
  });

  it("holds an allow-listed file to its count, both ways", () => {
    // motion.ts may read the platform once (INLINE_ALLOWED): twice is a new branch, none is a stale line
    const motion = (n: number) => ({ "packages/ui-native/src/motion.ts":
      'import { Platform } from "react-native";\n' + 'export const a = Platform.OS;\n'.repeat(n) });
    expect(checkPlatform(motion(1))).toBe(0);
    expect(checkPlatform(motion(2))).not.toBe(0);
    expect(checkPlatform(motion(0))).not.toBe(0);
  });

  it("catches variants whose export surfaces differ", () => {
    // A complete set still diverges if one side exports a helper the other does not —
    // callers compile on one platform and fail on the other.
    expect(checkPlatform({
      "packages/ui-native/src/_plat.web.ts": 'export const a = 1;\nexport const b = 2;\n',
      "packages/ui-native/src/_plat.native.ts": 'export const a = 1;\n',
    })).not.toBe(0);
  });
});
