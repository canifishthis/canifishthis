#!/usr/bin/env node
/**
 * Enforces layers.json. This is the rule that would have prevented the v1 client drift
 * (4 shared-logic files, 1,041 lines diverged between webapp/ and mobile/).
 *
 * The imports are read by TypeScript's own parser (`importsOf`), the one the app already has: a pattern over the text
 * cannot tell an import from a sentence that says "from" before a quote (T1138).
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import ts from "typescript";

// The app root by default. `CHECK_ROOT` points the gate at another tree: its own tests write their fixtures into a
// scratch copy OUTSIDE the app, never into packages/ where every other tree-scanning test walks (T156: a `_plat.ts`
// written here was deleted under check-colours / one-speaker mid-walk, ENOENT, in a parallel run).
const root = process.env.CHECK_ROOT ? process.env.CHECK_ROOT.replace(/\/?$/, "/") : new URL("..", import.meta.url).pathname;
const spec = JSON.parse(readFileSync(join(root, "layers.json"), "utf8"));

/** Whether `e` is called as a `require`: `require`, `module.require`, and a wrapper named for it (`$require`, `#require`). */
const isRequire = (e) => {
  while (ts.isParenthesizedExpression(e)) e = e.expression;
  return (ts.isIdentifier(e) || ts.isPropertyAccessExpression(e)) && /(^|\W)require$/.test((e.name ?? e).text);
};

/** The string `n` begins with, or null: "y" itself, and the "y" of `"y" as string`, `"y/" + name`, `("y")`, `"a" | "b"`. */
const leadingString = (n) => {
  while (n && !ts.isStringLiteralLike(n)) n = ts.forEachChild(n, (c) => c);
  return n ?? null;
};

/**
 * (T1138) EVERY MODULE A FILE NAMES IN AN IMPORT, in file order: `import x from "y"`, bare `import "y"` (how a
 * side-effecting platform import sneaks in), `import x = require("y")`, `export … from "y"`, `require("y")`, dynamic
 * `import("y")` and the type `import("y").T`. A call whose module is not one plain string is read by the string it begins
 * with (`leadingString`: `require("y/" + name)` names y); one that begins with no string (`require(name)`) names nothing
 * this gate can hold.
 *
 * Parsed, never matched in the text. The patterns this replaced were bounded and re-bounded (a doc comment, a JSX string,
 * then a What's-new sentence each read as an import), and every bound is a way for a real import to slip through. A string,
 * a template's text, a comment and JSX text are not imports here; code inside a template's `${…}` is.
 *
 * A file that does not parse FAILS the gate by name: the parser recovers by guessing, and a guess could drop an import.
 */
function importsOf(file, src) {
  const kind = file.endsWith(".ts") ? ts.ScriptKind.TS : file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.JSX;
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, false, kind);
  const [broken] = sf.parseDiagnostics;
  if (broken) {
    const { line } = sf.getLineAndCharacterOfPosition(broken.start);
    throw new Error(`${relative(root, file)}:${line + 1} does not parse, so its imports cannot be read: ` +
      ts.flattenDiagnosticMessageText(broken.messageText, " "));
  }
  const out = [];
  const take = (n) => { const s = leadingString(n); if (s) out.push(s.text); };
  const visit = (n) => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) take(n.moduleSpecifier);
    else if (ts.isExternalModuleReference(n)) take(n.expression);
    else if (ts.isImportTypeNode(n)) take(n.argument);
    else if ((ts.isCallExpression(n) || ts.isNewExpression(n)) &&
             (n.expression.kind === ts.SyntaxKind.ImportKeyword || isRequire(n.expression))) take(n.arguments?.[0]);
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

/** Block and line comments out, string literals left alone. */
function stripComments(src) {
  let out = "";
  let i = 0;
  let mode = "code";           // code | line | block | s | d | t
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (mode === "code") {
      if (c === "/" && n === "/") { mode = "line"; i += 2; continue; }
      if (c === "/" && n === "*") { mode = "block"; i += 2; continue; }
      if (c === "'") mode = "s";
      else if (c === '"') mode = "d";
      else if (c === "`") mode = "t";
      out += c; i++; continue;
    }
    if (mode === "line") {
      if (c === "\n") { mode = "code"; out += c; }
      i++; continue;
    }
    if (mode === "block") {
      if (c === "*" && n === "/") { mode = "code"; i += 2; continue; }
      if (c === "\n") out += c;          // keep line numbers honest
      i++; continue;
    }
    // inside a string: copy through, honouring escapes
    out += c;
    if (c === "\\") { out += src[i + 1] ?? ""; i += 2; continue; }
    if ((mode === "s" && c === "'") || (mode === "d" && c === '"') ||
        (mode === "t" && c === "`")) mode = "code";
    i++;
  }
  return out;
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "dist") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(p)) out.push(p);
  }
  return out;
}

/**
 * MOST SPECIFIC LAYER WINS.
 *
 * A layer may sit inside another — `packages/data/src/sql/drivers` inside
 * `packages/data` — and when it does, only the inner rules apply. Without this, checking
 * every layer against every file it contains means an inner layer can only ever be
 * STRICTER than its parent, so the one thing a nested layer is for (a driver naming a
 * platform database that the library around it must never name) is impossible to express.
 *
 * Sorted longest-path-first so the first match is the most specific.
 */
const dirFor = (layer) => {
  // A package layer is named by its package root and its code lives in `src`. A nested
  // layer is named by the directory itself — `packages/data/src/sql/drivers` has no
  // `src` of its own, and appending one pointed the walk at nothing, so the parent's
  // rules kept applying and the nested layer had no effect at all.
  const withSrc = join(root, layer, "src");
  try { return statSync(withSrc).isDirectory() ? withSrc : join(root, layer); }
  catch { return join(root, layer); }
};
const layerRoots = Object.entries(spec.layers)
  .map(([layer, rules]) => ({ layer, rules, dir: dirFor(layer) }))
  .sort((a, b) => b.dir.length - a.dir.length);

const layerFor = (file) => layerRoots.find((l) => file.startsWith(l.dir + "/"));

let failed = 0;
for (const { layer, rules, dir } of layerRoots) {
  let files;
  try { files = walk(dir); } catch { continue; }   // layer not created yet
  files = files.filter((f) => layerFor(f)?.layer === layer);
  for (const file of files) {
    const isTest = /\.(test|spec)\.[tj]sx?$/.test(file);
    const extra = isTest ? (spec.testOnlyImports ?? []) : [];
    for (const dep of importsOf(file, readFileSync(file, "utf8"))) {
      if (!dep || dep.startsWith(".")) continue;             // relative = same layer, fine
      const bare = dep.startsWith("@") ? dep.split("/").slice(0, 2).join("/") : dep.split("/")[0];
      const banned = rules.banned.some((b) => bare === b || dep === b);
      const allowed = rules.mayImport.includes(bare) || extra.includes(bare);
      if (banned || !allowed) {
        console.error(
          `✗ ${relative(root, file)}\n    imports "${dep}"\n` +
          `    ${layer} may import: ${rules.mayImport.join(", ") || "(nothing external)"}\n` +
          `    why: ${rules.why}\n`
        );
        failed++;
      }
    }
  }
}

/*
 * (T1154, T1433) THE MAP ENGINE STAYS IN ITS FOLDER. The phone's map is `packages/map/src/native/` (its entry
 * `Map.native.tsx` beside the web's), over an engine in `packages/map/src/native/<engine>/` (one, `mapbox/`): only the
 * phone map's own files (`native/`) may import from an engine folder — never a shared file or the web's (T1433: the
 * one gateway file, `native/engine.ts`, kept for two engines, is folded in). layers.json keeps the SDK's import inside
 * the engine's own layer; this keeps the rest of the engine there too, which an import rule cannot see: outside an
 * engine folder no source file of packages/map/src may name a map SDK (in any string: an import, a require, a lazy
 * load), or React Native's device event bus (the binding's events). What lives beside the engine in `native/`
 * (`style.ts`, `PhoneMap.tsx`) is read by this rule like any other file. Comments are stripped first. Test files are the
 * engine table's own harness (they mock each SDK at its boundary and fire its events) and are not read. The web map
 * (maplibre-gl) is held by layers.json (`packages/map/src/web`).
 *
 * The engine folders are NAMED (`ENGINES`), never guessed from what `native/` holds: a helper folder beside them is
 * scanned like any other file. An engine folder or the map's source that is missing FAILS the gate, by name: a rule
 * with nothing to read must never pass for clean (W46).
 */
const MAP_SRC = join(root, "packages/map/src");
const ENGINE_HOME = join(MAP_SRC, "native");
const ENGINE_SDKS = ["@rnmapbox/maps"];
/** The phone map's engines, each a folder of `native/` (T1433: Mapbox is the only one; the web's MapLibre GL is not here). */
const ENGINES = ["mapbox"];
const ENGINE_WORDS = [
  ...ENGINE_SDKS.map((sdk) => ({ re: new RegExp(`["'\`]${sdk.replace(/[/.]/g, "\\$&")}`), what: `names the map SDK "${sdk}"` })),
  { re: /\bDeviceEventEmitter\b/, what: "uses DeviceEventEmitter (the binding's events)" },
  { re: /\bNativeEventEmitter\b/, what: "uses NativeEventEmitter (a native module's events)" },
  { re: /\bNativeModules\b/, what: "uses NativeModules (a native module by name)" },
  { re: /\brequireNativeComponent\b/, what: "uses requireNativeComponent (a native view by name)" },
];
const engines = ENGINES.map((n) => join(ENGINE_HOME, n));
for (const e of engines) {
  if (existsSync(e) && statSync(e).isDirectory()) continue;
  console.error(`✗ ${relative(root, e)}\n    the engine folder check-boundaries.mjs names (ENGINES) is missing: the engine rule cannot hold it (T1154)\n`);
  failed++;
}
const inEngine = (p) => engines.some((e) => p === e || p.startsWith(e + "/"));
const engineFiles = existsSync(MAP_SRC) ? walk(MAP_SRC) : [];
if (!existsSync(MAP_SRC)) {
  console.error(`✗ ${relative(root, MAP_SRC)}\n    the map's source is missing: the engine rule has nothing to read (T1154)\n`);
  failed++;
}
const engineOf = (p) => engines.find((e) => p === e || p.startsWith(e + "/"));
for (const file of engineFiles) {
  if (/\.(test|spec)\.[tj]sx?$/.test(file)) continue;
  if (engineOf(file)) continue;   // the engine's own files may name its SDK (layers.json holds what they import)
  const text = readFileSync(file, "utf8"), src = stripComments(text);
  const bad = ENGINE_WORDS.filter((w) => w.re.test(src)).map((w) => w.what);
  for (const dep of importsOf(file, text)) {
    if (dep.startsWith(".") && !file.startsWith(ENGINE_HOME + "/") && inEngine(join(dirname(file), dep)))
      bad.push(`imports "${dep}" from an engine folder, outside the phone map`);
  }
  for (const what of bad) {
    console.error(
      `✗ ${relative(root, file)}\n    ${what}\n` +
      `    the map engine stays in packages/map/src/native/<engine>/; only the phone map (native/) reaches it (T1154, T1433)\n`
    );
    failed++;
  }
}

if (failed) { console.error(`\n${failed} boundary violation(s). See layers.json.`); process.exit(1); }
console.log("✓ layer boundaries clean");
