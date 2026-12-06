/**
 * (T1411 step 2) NO SATELLITE CORRIDOR REACHES THE WEB. Owner 2026-12-05: "Make sure web only gets the features it is
 * supposed to get too. Like remove corridors from web". The corridors are kept out by FILE (AGENTS 34a): the shared screens
 * import a `.web` / `.native` pair, and only a phone's half imports the corridor code (`@app/core/corridors`, the map's
 * `native/corridor*`, ui-native's `corridors/`) and `polygon-clipping`.
 *
 * The proof is the bundle's own import graph, walked from the app's entry the way Metro resolves a web bundle (`.web.*`
 * first, then the plain file; a package by its `exports`): no corridor file, and no `polygon-clipping`, is in it. A type
 * import is erased from a bundle and is not followed. The same walk for a phone bundle (`.android.*`, then `.native.*`)
 * DOES reach them, so the walk is shown to find what it looks for. A relative or `@app/*` import that no walk can follow
 * fails the test (never skipped, so a file the walk misses cannot hide corridor code).
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const APP = join(__dirname, "..");
const ENTRY = join(APP, "apps/mobile/index.js");
const pkgJson = (name: string) => JSON.parse(readFileSync(join(APP, "packages", name, "package.json"), "utf8")) as
  { exports?: Record<string, string>; main?: string };

/** Every value import of a file: `import … from "x"`, `import "x"`, `export … from "x"`, `import("x")`, `require("x")`. */
function imports(src: string): string[] {
  const out: string[] = [];
  const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  for (const m of code.matchAll(/(?:^|[;\n])\s*(import|export)\s+(type\s+)?([^;'"]*?\bfrom\s+)?["']([^"']+)["']/g))
    if (!m[2]) out.push(m[4]!);
  for (const m of code.matchAll(/\b(?:import|require)\(\s*["']([^"']+)["']\s*\)/g)) out.push(m[1]!);
  return out;
}

function walk(platform: "web" | "android" | "ios"): { files: Set<string>; bare: Set<string>; unresolved: string[] } {
  const sides = platform === "web" ? ["web"] : [platform, "native"];
  const exts = [...sides.flatMap((p) => [`.${p}.tsx`, `.${p}.ts`, `.${p}.js`]), ".tsx", ".ts", ".js", ".jsx"];
  const asFile = (p: string): string | null => {
    for (const e of exts) if (existsSync(p + e)) return p + e;
    if (existsSync(p) && statSync(p).isFile()) return p;
    if (existsSync(p) && statSync(p).isDirectory()) return asFile(join(p, "index"));
    return null;
  };
  const resolve = (spec: string, from: string): string | null | "bare" => {
    if (spec.startsWith(".")) return asFile(join(dirname(from), spec));
    const m = /^@app\/([^/]+)(\/.*)?$/.exec(spec);
    if (!m) return "bare";
    const pj = pkgJson(m[1]!);
    const target = pj.exports?.[`.${m[2] ?? ""}`] ?? (m[2] ? `./${m[2].slice(1)}` : pj.main ?? "./src/index.ts");
    return asFile(join(APP, "packages", m[1]!, target).replace(/\.(tsx?|js)$/, ""));
  };
  const files = new Set<string>(), bare = new Set<string>(), unresolved: string[] = [];
  const todo = [ENTRY];
  while (todo.length) {
    const f = todo.pop()!;
    if (files.has(f)) continue;
    files.add(f);
    for (const spec of imports(readFileSync(f, "utf8"))) {
      const r = resolve(spec, f);
      if (r === "bare") bare.add(spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0]!);
      else if (r) todo.push(r);
      else unresolved.push(`${relative(APP, f)}: ${spec}`);
    }
  }
  return { files, bare, unresolved };
}

const rel = (s: Set<string>) => [...s].map((f) => relative(APP, f));
const isCorridorCode = (f: string) => /corridor/i.test(f) && !/\.web\.tsx?$/.test(f);

describe("(T1411) the web bundle carries no satellite corridor", () => {
  const web = walk("web");
  const phone = walk("android");
  const iphone = walk("ios");

  it("every relative and @app/* import resolves, on every walk (an import the walk cannot follow fails, never skipped)", () => {
    expect([web.unresolved, phone.unresolved, iphone.unresolved]).toEqual([[], [], []]);
  });

  it("the walk follows the app: the web bundle reaches the shell and its corridor stubs", () => {
    expect(web.files.size).toBeGreaterThan(300);
    expect(rel(web.files)).toEqual(expect.arrayContaining([
      "packages/ui-native/src/corridors/useCorridors.web.ts", "packages/ui-native/src/shell/CorridorKey.web.tsx",
      "packages/ui-native/src/corridors/useCorridorSave.web.tsx", "packages/ui-native/src/corridors/useCorridorOffline.web.ts"]));
  });

  it("no corridor code, picture or download, and no polygon-clipping in the web bundle", () => {
    expect(rel(web.files).filter(isCorridorCode)).toEqual([]);
    expect(web.bare.has("polygon-clipping")).toBe(false);
  });

  it("a phone bundle does reach them (so the walk finds what it looks for)", () => {
    expect(rel(phone.files).filter(isCorridorCode).sort()).toEqual(expect.arrayContaining([
      "packages/core/src/corridors.ts", "packages/map/src/native/corridorStyle.ts", "packages/map/src/native/corridorLines.ts",
      "packages/ui-native/src/corridors/native/store.ts",
      "packages/ui-native/src/corridors/native/bench.ts", "packages/ui-native/src/corridors/useCorridors.native.ts",
      "packages/ui-native/src/shell/CorridorKey.native.tsx", "packages/ui-native/src/corridors/useCorridorSave.native.tsx",
      // (T1411 PR 2) saving: the window, the downloads, the Offline maps rows, the engine's packs, the saved pictures
      "packages/core/src/corridorSave.ts", "packages/ui-native/src/corridors/native/saver.ts",
      "packages/ui-native/src/corridors/useCorridorOffline.native.ts", "packages/map/src/native/mapbox/corridorPacks.ts",
      // (owner 2026-12-06) the window's two pictures are the river live from Mapbox, not bundled files
      "packages/map/src/native/mapbox/CorridorPicture.tsx", "packages/ui-native/src/corridors/native/LivePicture.tsx"]));
    expect(phone.bare.has("polygon-clipping")).toBe(true);
  });
});

/**
 * (T1433 step 2 review) EACH MAP STAYS ON ITS OWN SIDE. The map's two folders are kept apart by relative imports, which
 * check-boundaries does not read: a shared file reaching into `native/` would put the phone map (and Expo's native
 * modules) in the web bundle, one reaching into `web/` maplibre-gl in a phone's. The bundles' own graphs say it.
 */
describe("(T1433) the web bundle carries no phone map file, the phone bundles no web map file", () => {
  const web = rel(walk("web").files), android = rel(walk("android").files), ios = rel(walk("ios").files);
  const NATIVE = "packages/map/src/native/", WEB = "packages/map/src/web/";

  it("the walks reach each map's own folder (so they find what they look for)", () => {
    expect([web.some((f) => f.startsWith(WEB)), android.some((f) => f.startsWith(NATIVE)), ios.some((f) => f.startsWith(NATIVE))])
      .toEqual([true, true, true]);
  });

  it("no packages/map/src/native/ file is in the web graph; no packages/map/src/web/ file in either phone graph", () => {
    expect([web.filter((f) => f.startsWith(NATIVE)), android.filter((f) => f.startsWith(WEB)), ios.filter((f) => f.startsWith(WEB))])
      .toEqual([[], [], []]);
  });
});
